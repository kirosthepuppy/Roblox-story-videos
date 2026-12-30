// Turns a storyboard into a playable episode: narration, timing, lip-sync, captions and soundtrack.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {fileURLToPath} from 'node:url';
import {mix} from './audio.mjs';

export const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
export const DATA = path.join(ROOT, 'data');
export const FPS = 30;
const RATE = 24000;
// the voice model is large: load it only when a new line needs voicing
const speak = async (...a) => (await import('./tts.mjs')).speak(...a);
const run = promisify(execFile);

// mouth opening (0-3) for each video frame
const envelope = (x) => {
  const step = RATE / FPS;
  const e = [];
  for (let i = 0; i < x.length; i += step) {
    let s = 0;
    const b = Math.min(x.length, i + step) | 0;
    for (let j = i | 0; j < b; j++) s += x[j] * x[j];
    e.push(Math.sqrt(s / Math.max(1, b - (i | 0))));
  }
  const top = [...e].sort((a, b) => a - b)[Math.floor(e.length * 0.92)] || 1;
  return e.map((v) => { const k = v / top; return k < 0.14 ? 0 : k < 0.45 ? 1 : k < 0.8 ? 2 : 3; });
};

// Shorten dead air inside a voiced line to 0.12s and move the word timings with it.
const tighten = ({audio, words}, max = 0.15, keep = 0.12) => {
  const step = RATE / 100;
  const cuts = [];
  let from = -1;
  for (let i = 0; i + step <= audio.length; i += step) {
    let top = 0;
    for (let j = i; j < i + step; j++) top = Math.max(top, Math.abs(audio[j]));
    if (top < 0.014) { if (from < 0) from = i; } else { if (from > 0 && i - from > max * RATE) cuts.push([from + (keep / 2) * RATE, i - (keep / 2) * RATE]); from = -1; }
  }
  if (!cuts.length) return {audio, words};
  const out = [];
  let at = 0;
  for (const [a, b] of cuts) { out.push(audio.subarray(at, a)); at = b; }
  out.push(audio.subarray(at));
  const joined = new Float32Array(out.reduce((n, x) => n + x.length, 0));
  out.reduce((n, x) => { joined.set(x, n); return n + x.length; }, 0);
  const move = (t) => t - cuts.reduce((n, [a, b]) => n + Math.max(0, Math.min(t * RATE, b) - a), 0) / RATE;
  return {audio: joined, words: words.map((w) => ({...w, s: move(w.s), e: move(w.e)}))};
};

export const compile = async (story, onProgress = () => {}) => {
  const dir = path.join(DATA, story.id);
  fs.mkdirSync(dir, {recursive: true});
  const total = story.shots.reduce((n, s) => n + s.lines.length, 0);
  let done = 0;
  const fast = story.format === 2 || story.pace === 'fast'; // ~230 words a minute, no dead air (see server/story.mjs)
  // voiced lines are cached on disk, so editing a scene never re-voices the whole story
  const clipDir = path.join(DATA, '.voices');
  fs.mkdirSync(clipDir, {recursive: true});
  const say = async (text, voice, speed) => {
    const f = path.join(clipDir, crypto.createHash('sha1').update(`${voice}|${speed}|${text}`).digest('hex'));
    if (fs.existsSync(`${f}.json`)) {
      const b = fs.readFileSync(`${f}.f32`);
      return {audio: new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)), words: JSON.parse(fs.readFileSync(`${f}.json`, 'utf8'))};
    }
    const c = await speak(text, voice, speed);
    fs.writeFileSync(`${f}.f32`, Buffer.from(c.audio.buffer, c.audio.byteOffset, c.audio.byteLength));
    fs.writeFileSync(`${f}.json`, JSON.stringify(c.words));
    return c;
  };
  const synth = async (speed) => {
    done = 0;
    const clips = [];
    for (const s of story.shots) {
      const row = [];
      for (const l of s.lines) {
        const voice = l.by === 'narrator' ? story.narrator : story.cast[l.by]?.voice || 'man';
        const c = await say(l.text, voice, speed);
        row.push(fast ? tighten(c) : c);
        onProgress(++done / total);
      }
      clips.push(row);
    }
    return clips;
  };
  const LEAD = fast ? 0.02 : 0.1;
  const GAP = fast ? 0.05 : 0.14;
  const TAIL = fast ? 0.03 : 0.22;
  const speech = (clips) => clips.flat().reduce((n, c) => n + c.audio.length / RATE, 0);
  const pads = story.shots.reduce((n, s) => n + LEAD + TAIL + GAP * Math.max(0, s.lines.length - 1) + (s.hold || 0) + s.lines.reduce((m, l) => m + (l.pause || 0), 0) + (s.lines.length ? 0 : 2), 0);
  // predict the reading speed from the text length so most stories are voiced only once
  const chars = story.shots.reduce((n, s) => n + s.lines.reduce((m, l) => m + l.text.length + 4, 0), 0);
  const log = (m) => { if (fast) console.log(m); };
  const pick = (v) => Math.round(Math.max(0.88, Math.min(fast ? 1.5 : 1.22, v)) * 50) / 50;
  let speed = story.targetSeconds ? pick(chars / 15.5 / (story.targetSeconds - pads)) : story.speed || (fast ? 1.15 : 1.05);
  if (fast && story.targetSeconds) { // find the reading speed on a quarter of the lines, then voice everything once
    const all = story.shots.flatMap((q) => q.lines);
    const some = all.filter((_, i) => i % 4 === 1);
    const size = (l) => l.text.length + 4;
    const share = some.reduce((n, l) => n + size(l), 0) / all.reduce((n, l) => n + size(l), 0);
    for (let i = 0; i < 3; i++) {
      let d = 0;
      for (const l of some) d += tighten(await say(l.text, l.by === 'narrator' ? story.narrator : story.cast[l.by]?.voice || 'man', speed)).audio.length / RATE;
      const next = pick((speed * (d / share)) / (story.targetSeconds - pads - 0.3));
      if (Math.abs(next - speed) < 0.03) break;
      speed = next;
    }
  }
  log(`Reading speed ${speed}x`);
  let clips = await synth(speed);
  let slack = 0;
  if (story.targetSeconds) {
    // hit the requested length: first adjust reading speed, then spread what is left between shots
    const need = pick((speed * speech(clips)) / (story.targetSeconds - pads));
    if (!fast && speech(clips) > story.targetSeconds - pads + 1.5 && need > speed) clips = await synth(need);
    // fast stories: one or two small corrections, so no silence has to be added
    for (let i = 0, now = speed; fast && i < 2; i++) {
      const left = story.targetSeconds - pads - speech(clips);
      if (left > -0.2 && left < 0.8) break;
      const next = pick((now * speech(clips)) / (story.targetSeconds - pads - 0.2));
      if (next === now) break;
      log(`Voicing again at ${next}x`);
      clips = await synth((now = next));
    }
    slack = Math.max(0, (story.targetSeconds - pads - speech(clips)) / story.shots.length);
  }
  let t = 0;
  const voices = [];
  const shots = story.shots.map((s, i) => {
    const start = t;
    t += i ? LEAD : 0.05;
    const lines = s.lines.map((l, j) => {
      t += l.pause || 0;
      const c = clips[i][j];
      const d = c.audio.length / RATE;
      const line = {...l, start: t - start, end: t - start + d, env: envelope(c.audio), words: c.words.map((w) => ({w: w.w, s: +(t + w.s).toFixed(3), e: +(t + w.e).toFixed(3)}))};
      voices.push({at: t, audio: c.audio, rate: RATE});
      t += d + (j < s.lines.length - 1 ? GAP : TAIL);
      return line;
    });
    t += (s.lines.length ? 0 : 2) + (s.hold || 0) + (fast ? (i === story.shots.length - 1 ? slack * story.shots.length : 0) : slack);
    t = Math.round(t * FPS) / FPS; // cut exactly on a frame
    return {...s, lines, start, end: t};
  });
  const frames = Math.round(t * FPS);
  fs.writeFileSync(path.join(dir, 'audio.wav'), mix(shots, voices, t));
  // same loudness as other short-form videos
  const norm = ['-af', 'loudnorm=I=-15:TP=-1.5:LRA=11', '-ar', '44100'];
  await run('ffmpeg', ['-y', '-loglevel', 'error', '-i', path.join(dir, 'audio.wav'), ...norm, '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', path.join(dir, 'audio.m4a')]);
  await run('ffmpeg', ['-y', '-loglevel', 'error', '-i', path.join(dir, 'audio.wav'), ...norm, path.join(dir, 'final.wav')]);
  fs.renameSync(path.join(dir, 'final.wav'), path.join(dir, 'audio.wav'));
  const episode = {id: story.id, title: story.title, narrator: story.narrator, cast: story.cast, shots, captions: story.captions, durationInFrames: frames, version: Date.now()};
  fs.writeFileSync(path.join(dir, 'story.json'), JSON.stringify(story));
  fs.writeFileSync(path.join(dir, 'episode.json'), JSON.stringify(episode));
  return episode;
};
