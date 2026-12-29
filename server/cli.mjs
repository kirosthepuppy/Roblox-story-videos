// npm run episode            -> compile + render episode 1 at 1080x1920
// npm run episode -- preview -> quick 540x960 version
// npm run stills             -> contact sheet of every scene (out/sheet.jpg)
import {execFileSync} from 'node:child_process';
import path from 'node:path';
import express from 'express';
import {compile, DATA, ROOT} from './compile.mjs';
import {renderEpisode, stills} from './render.mjs';
import story from '../src/episodes/color-town.js';

const [mode = 'full', id = story.id] = process.argv.slice(2);
const app = express();
app.use('/media', express.static(DATA));
const srv = app.listen(0, '127.0.0.1');
await new Promise((r) => srv.once('listening', r));
const base = `http://127.0.0.1:${srv.address().port}`;
const t = Date.now();
if (id === story.id) await compile(story);
if (mode === 'stills') {
  const dir = path.join(ROOT, 'out', 'stills');
  await stills(id, base, Number(process.argv[4]) || 56, dir, 0.3);
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-pattern_type', 'glob', '-i', path.join(dir, '*.jpeg'), '-vf', 'tile=8x4', '-frames:v', '1', path.join(ROOT, 'out', 'sheet.jpg')]);
  console.log('out/sheet.jpg');
} else {
  let last = -1;
  const file = await renderEpisode(id, base, {quality: mode, onProgress: (p) => { const k = Math.floor(p * 20); if (k !== last) console.log(`${(last = k) * 5}%  ${Math.round((Date.now() - t) / 1000)}s`); }});
  console.log('Finished', path.relative(ROOT, file));
}
console.log(`${Math.round((Date.now() - t) / 1000)}s total`);
process.exit(0);
