// The phone app: npm start, then open port 3000.
import fs from 'node:fs';
import path from 'node:path';
import {fork} from 'node:child_process';
import esbuild from 'esbuild';
import express from 'express';
import {DATA, ROOT} from './compile.mjs';
import {direct, OPTIONS, revise} from './director.mjs';
import {queueBusy, startQueue, stopQueue, studio} from './studio.mjs';
import * as results from './analytics.mjs';
import colorTown from '../src/episodes/color-town.js';

const PORT = Number(process.env.PORT) || 3000;
const OUT = path.join(ROOT, 'out');
const WEB = path.join(ROOT, 'dist', 'web');
const NARRATORS = {af_heart: 'Heart, warm', am_michael: 'Michael, storyteller', am_fenrir: 'Fenrir, dramatic', af_bella: 'Bella, lively', bm_george: 'George, British', bf_emma: 'Emma, British'};
for (const d of [DATA, OUT, WEB]) fs.mkdirSync(d, {recursive: true});

await esbuild.build({
  entryPoints: [path.join(ROOT, 'web/app.jsx')], bundle: true, minify: true, outdir: WEB, target: 'safari16', jsx: 'automatic',
  loader: {'.woff2': 'file', '.woff': 'file'}, define: {'process.env.NODE_ENV': '"production"'}, logLevel: 'warning',
});

// ---- job queue: one heavy job at a time, because the machine is small
const jobs = new Map();
const queue = [];
let active = null;
let nextJob = 1;
const pump = () => {
  if (active || !queue.length) return;
  if (queueBusy()) { setTimeout(pump, 15000); return; } // memory is tight: let the episode queue finish first
  const job = (active = queue.shift());
  job.state = 'running';
  job.started = Date.now();
  const child = (job.child = fork(path.join(ROOT, 'server/worker.mjs'), {stdio: 'inherit'}));
  const finish = (state, error) => {
    if (!['running', 'cancelling'].includes(job.state)) return;
    job.state = job.state === 'cancelling' ? 'cancelled' : state;
    job.error = error;
    job.child = null;
  };
  child.on('message', (m) => {
    if (m.progress !== undefined) job.progress = m.progress;
    if (m.done) finish('done');
    if (m.error) finish('failed', m.error);
  });
  child.on('exit', () => { finish('failed', 'The job stopped unexpectedly. Please try again.'); active = null; pump(); });
  child.send(job.payload);
};
const enqueue = (kind, episode, payload) => {
  const dup = [...jobs.values()].find((j) => j.kind === kind && j.episode === episode && ['queued', 'running'].includes(j.state) && j.quality === payload.quality);
  if (dup && kind === 'render') return dup;
  const job = {id: String(nextJob++), kind, episode, quality: payload.quality, state: 'queued', progress: 0, payload};
  jobs.set(job.id, job);
  queue.push(job);
  pump();
  return job;
};
const view = (j) => ({id: j.id, kind: j.kind, episode: j.episode, quality: j.quality, state: j.state, progress: j.progress, error: j.error,
  eta: j.state === 'running' && j.progress > 0.03 ? Math.round(((Date.now() - j.started) / 1000) * (1 / j.progress - 1)) : null});

const read = (id, f) => { try { return JSON.parse(fs.readFileSync(path.join(DATA, id, f), 'utf8')); } catch { return null; } };
const videos = (id, ep) => ['full', 'preview'].flatMap((q) => {
  const f = `${id}${q === 'full' ? '' : '-preview'}.mp4`;
  const s = fs.statSync(path.join(OUT, f), {throwIfNoEntry: false});
  return s ? [{quality: q, file: f, mb: +(s.size / 1048576).toFixed(1), stale: s.mtimeMs < ep.version}] : [];
});

const app = express();
app.use(express.json({limit: '3mb'}));
app.param('id', (req, res, next, id) => (/^[a-z0-9-]{1,60}$/.test(id) ? next() : res.status(400).json({error: 'Bad id'})));
app.get('/api/options', (_, res) => res.json({...OPTIONS, places: OPTIONS.places.filter((p) => p !== 'bridge'), narrators: NARRATORS}));
app.get('/api/episodes', (_, res) => {
  const list = fs.readdirSync(DATA, {withFileTypes: true}).filter((d) => d.isDirectory() && !d.name.startsWith('.')).map((d) => read(d.name, 'episode.json')).filter(Boolean)
    .sort((a, b) => b.version - a.version).map((e) => ({id: e.id, title: e.title, seconds: Math.round(e.durationInFrames / 30), videos: videos(e.id, e)}));
  res.json({episodes: list, jobs: [...jobs.values()].filter((j) => ['queued', 'running'].includes(j.state)).map(view)});
});
app.get('/api/episodes/:id', (req, res) => {
  const ep = read(req.params.id, 'episode.json');
  return ep ? res.json({...ep, videos: videos(ep.id, ep)}) : res.status(404).json({error: 'That video does not exist'});
});
app.post('/api/episodes', (req, res) => {
  const text = String(req.body?.text || '').trim();
  if (text.split(/\s+/).length < 4) return res.status(400).json({error: 'Write at least one full sentence.'});
  if (text.length > 3500) return res.status(400).json({error: 'Keep the story under 3,500 characters (about 4 minutes).'});
  const title = String(req.body.title || '').trim().slice(0, 80) || `${text.split(/\s+/).slice(0, 6).join(' ')}…`;
  const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 36).replace(/-$/, '') || 'story';
  const id = `${slug}-${Date.now().toString(36)}`;
  const story = direct({id, title, text, narrator: NARRATORS[req.body.narrator] ? req.body.narrator : 'af_heart'});
  const seconds = Number(req.body.seconds);
  const speed = Number(req.body.speed);
  if (seconds >= 45 && seconds <= 65) story.targetSeconds = Math.round(seconds);
  else if (speed >= 0.9 && speed <= 1.5) story.speed = speed;
  story.pace = 'fast';
  if (['gold', 'cyan', 'plain'].includes(req.body.captions)) story.captions = req.body.captions;
  if (!story.shots.length) return res.status(400).json({error: 'No sentences found in that story.'});
  return res.json(view(enqueue('compile', id, {type: 'compile', story})));
});
app.put('/api/episodes/:id', (req, res) => {
  const story = read(req.params.id, 'story.json');
  if (!story?.auto || !Array.isArray(req.body?.shots)) return res.status(400).json({error: 'This video cannot be edited here.'});
  return res.json(view(enqueue('compile', story.id, {type: 'compile', story: revise(story, req.body.shots)})));
});
app.post('/api/episodes/:id/render', (req, res) => {
  if (!read(req.params.id, 'episode.json')) return res.status(404).json({error: 'That video does not exist'});
  const quality = req.body?.quality === 'preview' ? 'preview' : 'full';
  return res.json(view(enqueue('render', req.params.id, {type: 'render', id: req.params.id, quality, base: `http://127.0.0.1:${PORT}`})));
});
app.get('/api/jobs/:id', (req, res) => { const j = jobs.get(req.params.id); return j ? res.json(view(j)) : res.status(404).json({error: 'Job not found. The server may have restarted.'}); });
app.delete('/api/jobs/:id', (req, res) => {
  const j = jobs.get(req.params.id);
  if (j?.state === 'queued') { queue.splice(queue.indexOf(j), 1); j.state = 'cancelled'; }
  else if (j?.state === 'running') { j.state = 'cancelling'; if (j.kind === 'render') j.child?.send({type: 'cancel'}); else j.child?.kill(); }
  res.json(j ? view(j) : {});
});
const say = (fn) => async (req, res) => { try { res.json((await fn(req)) ?? {ok: true}); } catch (e) { res.status(400).json({error: e.message?.slice(0, 200) || 'That did not work.'}); } };
app.get('/api/studio', say(studio));
app.post('/api/queue', say((req) => { if (active) throw new Error('A video is being made. Try again when it is finished.'); return startQueue(req.body?.name); }));
app.delete('/api/queue', say(() => { stopQueue(); }));
app.get('/api/results', say(() => results.summary(results.load())));
app.post('/api/results/video', say((req) => {
  const {id, title, published, at, snapshot, curve} = req.body || {};
  if (!/^[\w-]{11}$/.test(id || '')) throw new Error('The video ID is the 11 letters after /shorts/ in the link.');
  const db = results.load();
  results.upsert(db, {id, title: String(title || '').slice(0, 120), published, at, snapshot, curve});
  results.save(db);
  return results.summary(db);
}));
app.post('/api/results/channel', say((req) => { const db = results.load(); if (!results.addChannel(db, req.body)) throw new Error('Enter at least one number.'); results.save(db); return results.summary(db); }));
app.post('/api/results/import', say((req) => {
  const db = results.load();
  let n = 0;
  try { n = results.importText(db, String(req.body?.text || '')); } catch { throw new Error('That file could not be read. Use the CSV from YouTube Studio, or a JSON file exported here.'); }
  if (!n) throw new Error('No Shorts found in that file. In Studio choose Advanced mode, Content, then Export, CSV and use "Table data".');
  results.save(db);
  return {imported: n, ...results.summary(db)};
}));
app.get('/api/results/export', (_, res) => { res.setHeader('content-disposition', 'attachment; filename="channel-results.json"'); res.json(results.load()); });
app.get('/download/:file', (req, res) => {
  if (!/^[a-z0-9-]+\.mp4$/.test(req.params.file)) return res.status(400).end();
  return res.download(path.join(OUT, req.params.file), (e) => { if (e && !res.headersSent) res.status(404).send('Not rendered yet'); });
});
app.get('/media/:id/:file', (req, res) => (/^audio\.(wav|m4a)$/.test(req.params.file) ? res.sendFile(path.join(DATA, req.params.id, req.params.file)) : res.status(404).end()));
app.use(express.static(path.join(ROOT, 'web'), {extensions: ['html'], index: 'index.html'}));
app.use('/build', express.static(WEB));
app.use((err, _req, res, _next) => { console.error(err.message); if (!res.headersSent) res.status(err.status || 500).json({error: 'Request failed'}); });

app.listen(PORT, '127.0.0.1', (err) => {
  if (err) {
    console.error(err.code === 'EADDRINUSE' ? `Port ${PORT} is already in use. The studio may already be running.` : err);
    process.exit(1);
  }
  const {CODESPACE_NAME: c, GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN: d} = process.env;
  console.log(`\n  In This Town Studio is ready:\n  ${c ? `https://${c}-${PORT}.${d}` : `http://localhost:${PORT}`}\n`);
  if (!read('color-town', 'episode.json')) enqueue('compile', 'color-town', {type: 'compile', story: colorTown});
});
