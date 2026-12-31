// The "new episode" pipeline.
//   npm run produce -- <name> check   voices + contact sheet, to review staging before the long render
//   npm run produce -- <name> rules   story rules and score only (instant)
//   npm run produce -- <name>         full render, scans, repairs, out/<name>.mp4 and out/<name>.json
// Story: src/episodes/<name>.js. Ledger of finished stories: episodes.json.
import fs from 'node:fs';
import path from 'node:path';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import express from 'express';
import {compile, DATA, ROOT} from './compile.mjs';
import {blankFrames, probeVideo, renderEpisode, stills} from './render.mjs';
import {OPTIONS} from './director.mjs';
import {LEGACY, RUBRIC, scoreStory, storyProblems, timingReport} from './story.mjs';
import {FX, MOOD_NAMES} from './audio.mjs';
import {ACTIONS} from '../src/engine/poses.js';
import {MOVES} from '../src/engine/camera.js';
import {THINGS} from '../src/engine/things.js';

const run = promisify(execFile);
const LEDGER = path.join(ROOT, 'episodes.json');
const ledger = () => JSON.parse(fs.readFileSync(LEDGER, 'utf8'));

export const validate = (s, name, done = ledger()) => {
  const bad = [];
  const need = (ok, msg) => { if (!ok) bad.push(msg); };
  need(s.id === name, `id must be "${name}"`);
  need(s.targetSeconds === 60, 'targetSeconds must be 60');
  need(s.premise?.length > 20 && s.twist?.length > 20, 'premise and twist are required (they go in the ledger)');
  const {title = '', hashtags = []} = s.youtube || {};
  need(title && title.length < 90, 'youtube.title must be under 90 characters');
  need(hashtags.length >= 5 && hashtags.length <= 8 && hashtags[0] === '#shorts' && hashtags.every((h) => /^#[a-z0-9]+$/i.test(h)), 'youtube.hashtags needs 5-8 tags starting with #shorts');
  need(!done.some((e) => e.name !== name && (e.title === s.title || e.youtubeTitle === title)), 'title was already used');
  // Every episode is a complete story. The first three were made before this rule and got a Part 2 instead.
  if (!['color-town', 'three-am-call', 'empty-box'].includes(name)) {
    const shown = s.shots.map((q) => `${q.overlay || ''} ${q.lines.map((l) => l.text).join(' ')}`).join(' ');
    need(!/part\s*(2|3|two|three)\b|to be continued|next (time|episode)|follow for|stay tuned/i.test(shown), 'no teasers: the story must end inside the video');
    need(s.shots.at(-1).overlay === 'THE END', 'last shot needs overlay "THE END"');
    need(s.ending?.length > 20, 'ending is required: one sentence on how the story is fully resolved');
  }
  if (name.endsWith('-part2')) {
    need(/part 2/i.test(title), 'youtube.title must say Part 2');
    need(done.some((e) => e.name === name.replace(/-part2$/, '')), 'part 1 is not in episodes.json');
  }
  if (!LEGACY.includes(name)) { // rules added Dec 30, 2026; the first six episodes came before them
    need(s.format === 2, 'new stories need format: 2');
    bad.push(...storyProblems(s, name, done));
  }
  s.shots.forEach((q, i) => {
    need(OPTIONS.places.includes(q.place) && OPTIONS.times.includes(q.time), `shot ${i + 1}: unknown place or time`);
    need(MOVES[q.camera?.move], `shot ${i + 1}: unknown camera ${q.camera?.move}`);
    need(!q.mood || MOOD_NAMES.includes(q.mood), `shot ${i + 1}: unknown mood ${q.mood}`);
    for (const x of [].concat(typeof q.sfx === 'string' ? [q.sfx] : q.sfx || [])) need(FX[[].concat(x)[0]], `shot ${i + 1}: unknown sfx ${x}`);
    for (const d of q.things || []) need(THINGS.includes(d.kind), `shot ${i + 1}: unknown thing ${d.kind}`);
    for (const a of q.actors) {
      need(!a.id || s.cast[a.id], `shot ${i + 1}: ${a.id} is not in the cast`);
      for (const d of [a.do, ...(a.acts || []).map((x) => x.do)]) need(!d || ACTIONS[d], `shot ${i + 1}: unknown action ${d}`);
    }
    for (const l of q.lines) need(l.by === 'narrator' || s.cast[l.by], `shot ${i + 1}: speaker ${l.by} is not in the cast`);
  });
  return bad;
};

const verify = async (file, ep) => {
  const [p, scan, frozen, loud] = await Promise.all([
    probeVideo(file), blankFrames(file),
    run('ffmpeg', ['-hide_banner', '-i', file, '-an', '-vf', 'scale=216:-2,freezedetect=n=0.0003:d=1.2', '-f', 'null', '-'], {maxBuffer: 1 << 26}).then((r) => (r.stderr.match(/freeze_start/g) || []).length),
    run('ffmpeg', ['-hide_banner', '-i', file, '-vn', '-af', 'silencedetect=n=-45dB:d=1.5,volumedetect', '-f', 'null', '-'], {maxBuffer: 1 << 26}).then((r) => r.stderr),
  ]);
  const bad = [];
  if (p.video.width !== 1080 || p.video.height !== 1920 || p.video.r_frame_rate !== '30/1') bad.push('wrong size or frame rate');
  if (scan.count !== ep.durationInFrames) bad.push(`${scan.count} frames instead of ${ep.durationInFrames}`);
  if (scan.bad.length) bad.push(`blank frames: ${scan.bad.slice(0, 10).join(', ')}`);
  if (p.seconds < 57 || p.seconds > 63) bad.push(`length is ${p.seconds.toFixed(1)}s`);
  if (frozen) bad.push(`${frozen} frozen moments`);
  if (!p.audio) bad.push('no sound');
  if (/silence_start/.test(loud)) bad.push('silent gap in the sound');
  const mean = Number(loud.match(/mean_volume: (-?[\d.]+)/)?.[1]);
  if (!(mean > -26)) bad.push(`too quiet (${mean} dB)`);
  return {bad, summary: `${scan.count} frames, ${p.seconds.toFixed(1)}s, ${mean} dB`};
};

const main = async () => {
  const [name, mode = 'full'] = process.argv.slice(2);
  if (!/^[a-z0-9-]{3,50}$/.test(name || '')) throw new Error('Give an episode name, for example: npm run produce -- color-town');
  const {default: story} = await import(`../src/episodes/${name}.js`);
  const problems = validate(story, name);
  if (problems.length) throw new Error(problems.join('; '));
  if (story.format === 2) {
    const {total, parts} = scoreStory(story);
    console.log(`Editorial score ${total}/100 (an opinion, not a promise of views): ${Object.entries(parts).map(([k, v]) => `${RUBRIC[k][1]} ${v.toFixed(0)}`).join(', ')}`);
  }
  if (mode === 'rules') return;
  const app = express();
  app.use('/media', express.static(DATA));
  const srv = app.listen(0, '127.0.0.1');
  await new Promise((r) => srv.once('listening', r));
  const base = `http://127.0.0.1:${srv.address().port}`;
  const t0 = Date.now();
  const clock = () => `${Math.round((Date.now() - t0) / 60000)} min`;

  // reuse the compiled episode when the story has not changed, so an interrupted render resumes
  const dir = path.join(DATA, name);
  const same = fs.existsSync(path.join(dir, 'story.json')) && fs.readFileSync(path.join(dir, 'story.json'), 'utf8') === JSON.stringify(story);
  const ep = same ? JSON.parse(fs.readFileSync(path.join(dir, 'episode.json'), 'utf8')) : await compile(story);
  console.log(`Voices ready: ${(ep.durationInFrames / 30).toFixed(1)}s, ${ep.shots.length} scenes`);
  const timing = story.format === 2 ? timingReport(ep, story) : null;
  if (timing) {
    console.log(timing.text);
    if (timing.bad.length) {
      console.log(`TIMING: ${timing.bad.join('; ')}`);
      if (mode !== 'check') throw new Error(`timing: ${timing.bad.join('; ')}`);
    }
  }
  const review = path.join(DATA, 'review');
  fs.mkdirSync(review, {recursive: true});

  if (mode === 'check') {
    const out = path.join(review, `${name}-stills`);
    if (story.format === 2) {
      const {listen} = await import('./listen.mjs');
      const h = await listen(name, ep).catch((e) => ({error: e.message}));
      console.log(h.error ? `Listening check could not run: ${h.error}` : `Listening check: ${h.accuracy}% of words understood.${h.missed.map((m) => ` Shot ${m.shot}: ${m.words.join(' ')}.`).join('')}`);
    }
    await stills(name, base, 56, out, 0.3);
    await run('ffmpeg', ['-y', '-loglevel', 'error', '-pattern_type', 'glob', '-i', path.join(out, '*.jpeg'), '-vf', 'tile=8x4', '-frames:v', '1', path.join(review, `${name}-check.jpg`)]);
    console.log(`Look at data/review/${name}-check.jpg (one frame every 1.9s), fix staging, then run without "check".`);
    return;
  }
  let last = -1;
  const file = await renderEpisode(name, base, {log: (m) => console.log(`[${clock()}] ${m}`), onProgress: (p) => { const k = Math.floor(p * 10); if (k > last) console.log(`[${clock()}] ${(last = k) * 10}%`); }});
  const {bad, summary} = await verify(file, ep);
  await run('ffmpeg', ['-y', '-loglevel', 'error', '-i', file, '-vf', 'fps=1/2,scale=200:-1,tile=10x3', '-frames:v', '1', path.join(review, `${name}-final.jpg`)]);
  if (bad.length) throw new Error(`final scan: ${bad.join('; ')}`);
  fs.writeFileSync(path.join(ROOT, 'out', `${name}.json`), `${JSON.stringify({title: story.youtube.title, hashtags: story.youtube.hashtags}, null, 2)}\n`);
  const list = ledger().filter((e) => e.name !== name);
  list.push({name, title: story.title, date: new Date().toISOString().slice(0, 10), premise: story.premise, twist: story.twist, ending: story.ending, youtubeTitle: story.youtube.title,
    ...(timing ? {hook: story.hook, theme: story.theme, score: scoreStory(story).total, wpm: timing.wpm, ...(story.from ? {from: story.from} : {})} : {})});
  fs.writeFileSync(LEDGER, `${JSON.stringify(list, null, 2)}\n`);
  console.log(`CHECKS PASSED in ${clock()}: out/${name}.mp4 (${summary}). Now look at data/review/${name}-final.jpg.`);
};

if (process.argv[1]?.endsWith('produce.mjs')) main().then(() => process.exit(0), (e) => { console.error(`CHECKS FAILED: ${e.message}`); process.exit(1); });
