// Finished episodes, the story queue and the detached render queue, as shown on the phone.
import fs from 'node:fs';
import path from 'node:path';
import {execFile, execFileSync, spawnSync} from 'node:child_process';
import {DATA, ROOT} from './compile.mjs';
import {RUBRIC, scoreStory} from './story.mjs';

const LOG = path.join(DATA, 'queue.log');
const json = (f, d) => { try { return JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8')); } catch { return d; } };

// queue.sh holds this lock for as long as it runs
export const queueBusy = () => fs.existsSync(path.join(DATA, 'queue.lock')) && spawnSync('flock', ['-n', path.join(DATA, 'queue.lock'), 'true']).status !== 0;

const tail = (n = 24000) => {
  try { const {size} = fs.statSync(LOG); const fd = fs.openSync(LOG, 'r'); const b = Buffer.alloc(Math.min(n, size)); fs.readSync(fd, b, 0, b.length, Math.max(0, size - n)); fs.closeSync(fd); return b.toString('utf8'); } catch { return ''; }
};
export const queueState = () => {
  const busy = queueBusy();
  const run = tail().split('QUEUE START').at(-1) || '';
  const names = (run.split('\n')[0].split(': ')[1] || '').trim().split(' ').filter(Boolean);
  const list = names.map((name) => {
    const part = run.split(`== ${name}, try`).at(-1);
    const started = run.includes(`== ${name}, try`);
    const pct = started ? Number(part.split('\n== ')[0].match(/\] (\d+)%/g)?.at(-1)?.match(/(\d+)%/)?.[1] || 0) : 0;
    const state = run.includes(`QUEUE OK ${name}`) ? 'done' : run.includes(`QUEUE FAILED ${name}`) ? 'failed' : !busy ? 'stopped' : started ? 'running' : 'queued';
    return {name, state, progress: state === 'done' ? 1 : pct / 100, error: ['failed', 'stopped'].includes(state) ? part.match(/CHECKS FAILED: (.*)/)?.[1]?.slice(0, 300) || (state === 'stopped' ? 'It stopped before it was finished. Tap Resume to carry on where it left off.' : 'Rendering failed.') : null};
  });
  return {busy, list, log: tail(5000).split('\n').filter((l) => l.trim() && !/^\s+at /.test(l)).slice(-25).join('\n')};
};

export const startQueue = (name) => new Promise((resolve, reject) => {
  if (!/^[a-z0-9-]{3,50}$/.test(name || '') || !fs.existsSync(path.join(ROOT, 'src/episodes', `${name}.js`))) return reject(new Error('That episode does not exist.'));
  if (queueBusy()) return reject(new Error('Another episode is rendering. Try again when it is finished.'));
  return execFile('bash', [path.join(ROOT, 'server/queue.sh'), name], (e) => (e ? reject(new Error('The render could not start.')) : resolve()));
});
export const stopQueue = () => { // only ever stops the render queue that owns the lock
  if (!queueBusy()) return;
  // the queue and everything below it: a graceful signal to the renderer alone can take minutes
  const rows = execFileSync('ps', ['-eo', 'pid=,ppid=,args='], {encoding: 'utf8', maxBuffer: 1 << 26}).split('\n').map((l) => l.trim().match(/^(\d+)\s+(\d+)\s+(.*)$/)).filter(Boolean);
  const kill = new Set(rows.filter((r) => /^bash server\/queue\.sh /.test(r[3])).map((r) => r[1]));
  for (let n = -1; n !== kill.size;) { n = kill.size; rows.forEach((r) => { if (kill.has(r[2])) kill.add(r[1]); }); }
  for (const pid of kill) { try { process.kill(Number(pid), 'SIGKILL'); } catch { /* already gone */ } }
};

const cache = new Map();
const readStory = async (name) => {
  const f = path.join(ROOT, 'src/episodes', `${name}.js`);
  const m = fs.statSync(f).mtimeMs;
  if (cache.get(name)?.m !== m) cache.set(name, {m, story: (await import(`${f}?v=${m}`)).default});
  return cache.get(name).story;
};
export const studio = async () => {
  const done = json('episodes.json', []);
  const names = fs.readdirSync(path.join(ROOT, 'src/episodes')).filter((f) => f.endsWith('.js') && f !== 'cast.js').map((f) => f.slice(0, -3));
  const episodes = [];
  for (const name of names) {
    try {
      const s = await readStory(name);
      const e = done.find((x) => x.name === name);
      const st = fs.statSync(path.join(ROOT, 'out', `${name}.mp4`), {throwIfNoEntry: false});
      const score = s.format === 2 ? scoreStory(s) : null;
      episodes.push({name, title: s.title, premise: s.premise, ending: s.ending, youtube: s.youtube, date: e?.date || null, mb: st ? +(st.size / 1048576).toFixed(1) : null, wpm: e?.wpm ?? null,
        score: score && {total: score.total, parts: Object.entries(score.parts).map(([k, v]) => ({name: RUBRIC[k][1], value: Math.round(v), why: s.score?.[k]?.[1] || null}))}});
    } catch { /* a story that is being written right now */ }
  }
  const used = new Set(done.map((e) => e.from).filter(Boolean));
  const at = (n) => done.findIndex((e) => e.name === n);
  episodes.sort((a, b) => (at(b.name) < 0 ? 1e6 : at(b.name)) - (at(a.name) < 0 ? 1e6 : at(a.name)));
  return {episodes, ideas: json('story-queue.json', []).filter((q) => !used.has(q.id)), queue: queueState()};
};
