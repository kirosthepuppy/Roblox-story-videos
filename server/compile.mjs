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

export const compile = async (story, onProgress = () => {}) => {
  const dir = path.join(DATA, story.id);
  fs.mkdirSync(dir, {recursive: true});
  const total = story.shots.reduce((n, s) => n + s.lines.length, 0);
  let done = 0;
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
        row.push(await say(l.text, voice, speed));
        onProgress(++done / total);
      }
      clips.push(row);
    }
    return clips;
  };
  const LEAD = 0.1;
  const GAP = 0.14;
  const TAIL = 0.22;
  const speech = (clips) => clips.flat().reduce((n, c) => n + c.audio.length / RATE, 0);
  const pads = story.shots.reduce((n, s) => n + LEAD + TAIL + GAP * Math.max(0, s.lines.length - 1) + (s.hold || 0) + (s.lines.length ? 0 : 2), 0);
  // predict the reading speed from the text length so most stories are voiced only once
  const chars = story.shots.reduce((n, s) => n + s.lines.reduce((m, l) => m + l.text.length + 4, 0), 0);
  const pick = (v) => Math.round(Math.max(0.88, Math.min(1.22, v)) * 50) / 50;
  let speed = story.targetSeconds ? pick(chars / 15.5 / (story.targetSeconds - pads)) : 1.05;
  let clips = await synth(speed);
  let slack = 0;
  if (story.targetSeconds) {
    // hit the requested length: first adjust reading speed, then spread what is left between shots
    const need = pick((speed * speech(clips)) / (story.targetSeconds - pads));
    if (speech(clips) > story.targetSeconds - pads + 1.5 && need > speed) clips = await synth(need);
    slack = Math.max(0, (story.targetSeconds - pads - speech(clips)) / story.shots.length);
  }
  let t = 0;
  const voices = [];
  const shots = story.shots.map((s, i) => {
    const start = t;
    t += i ? LEAD : 0.05;
    const lines = s.lines.map((l, j) => {
      const c = clips[i][j];
      const d = c.audio.length / RATE;
      const line = {...l, start: t - start, end: t - start + d, env: envelope(c.audio), words: c.words.map((w) => ({w: w.w, s: +(t + w.s).toFixed(3), e: +(t + w.e).toFixed(3)}))};
      voices.push({at: t, audio: c.audio, rate: RATE});
      t += d + (j < s.lines.length - 1 ? GAP : TAIL);
      return line;
    });
    t += (s.lines.length ? 0 : 2) + (s.hold || 0) + slack;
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
  const episode = {id: story.id, title: story.title, narrator: story.narrator, cast: story.cast, shots, durationInFrames: frames, version: Date.now()};
  fs.writeFileSync(path.join(dir, 'story.json'), JSON.stringify(story));
  fs.writeFileSync(path.join(dir, 'episode.json'), JSON.stringify(episode));
  return episode;
};
