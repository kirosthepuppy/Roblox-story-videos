// Renders a compiled episode to MP4 (or single frames) with Remotion.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {bundle} from '@remotion/bundler';
import {ensureBrowser, renderFrames, renderMedia, selectComposition} from '@remotion/renderer';
import {DATA, ROOT} from './compile.mjs';

const chromiumOptions = {gl: 'swangle'}; // software WebGL: Codespaces have no graphics card

const port = 3200 + (process.pid % 700); // keep Remotion's file server away from the app's port 3000

const newest = (dir) => fs.readdirSync(dir, {withFileTypes: true}).reduce((m, f) => Math.max(m, f.isDirectory() ? newest(path.join(dir, f.name)) : fs.statSync(path.join(dir, f.name)).mtimeMs), 0);

let bundling;
export const getBundle = () => (bundling ??= (async () => {
  // one folder per source version, so a running render never loses its files
  const dist = path.join(ROOT, 'dist');
  const outDir = path.join(dist, `bundle-${Math.round(newest(path.join(ROOT, 'src')))}`);
  if (!fs.existsSync(path.join(outDir, '.done'))) {
    fs.rmSync(outDir, {recursive: true, force: true});
    await bundle({entryPoint: path.join(ROOT, 'src/index.jsx'), outDir});
    fs.writeFileSync(path.join(outDir, '.done'), '');
    for (const d of fs.readdirSync(dist)) if (d.startsWith('bundle-') && Date.now() - fs.statSync(path.join(dist, d)).mtimeMs > 864e5) fs.rmSync(path.join(dist, d), {recursive: true, force: true});
  }
  return outDir;
})().catch((e) => { bundling = null; throw e; }));

export const loadEpisode = (id) => JSON.parse(fs.readFileSync(path.join(DATA, id, 'episode.json'), 'utf8'));

// Every nth frame through one page, so the 3D world is only built once.
export const stills = async (id, base, every, out, scale = 0.35, {frameRange = null} = {}) => {
  const [serveUrl] = await Promise.all([getBundle(), ensureBrowser()]);
  const inputProps = {episode: loadEpisode(id), base, quality: Math.max(0.5, scale)};
  const composition = await selectComposition({serveUrl, id: 'Story', inputProps, chromiumOptions, port, timeoutInMilliseconds: 90000});
  fs.rmSync(out, {recursive: true, force: true});
  fs.mkdirSync(out, {recursive: true});
  await renderFrames({
    serveUrl, composition, inputProps, chromiumOptions, port, scale, concurrency: 1, everyNthFrame: every, frameRange, muted: true,
    imageFormat: 'jpeg', outputDir: out, timeoutInMilliseconds: 90000, onStart: () => {},
    onFrameUpdate: (n, f, ms) => console.log(`frame ${f}: ${Math.round(ms)}ms`),
    onBrowserLog: (l) => { if (l.type === 'error') console.log(l.text); },
  });
};

const DETAIL = {full: 0.8, preview: 0.5}; // size of the 3D layer; captions and output are always sharp 1080x1920
const run = promisify(execFile);

// Frames whose picture has almost no contrast (blank, black or white). Captions are cropped out.
export const blankFrames = async (file) => {
  const probe = (key) => run('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-i', file, '-an', '-vf', `crop=iw:ih*0.57:0:ih*0.05,scale=108:-2,signalstats,metadata=print:key=lavfi.signalstats.${key}:file=-`, '-f', 'null', '-'], {maxBuffer: 1 << 28})
    .then(({stdout}) => [...stdout.matchAll(/signalstats\.\w+=(\d+)/g)].map((m) => Number(m[1])));
  const [lo, hi] = await Promise.all([probe('YLOW'), probe('YHIGH')]);
  return {count: lo.length, bad: lo.flatMap((v, i) => (hi[i] - v < 25 ? [i] : []))};
};

export const probeVideo = async (file) => {
  const {stdout} = await run('ffprobe', ['-v', 'error', '-count_packets', '-show_entries', 'stream=codec_type,codec_name,width,height,r_frame_rate,nb_read_packets,pix_fmt:format=duration', '-of', 'json', file]);
  const j = JSON.parse(stdout);
  return {video: j.streams.find((x) => x.codec_type === 'video'), audio: j.streams.find((x) => x.codec_type === 'audio'), seconds: Number(j.format.duration)};
};

// Whole scenes grouped into pieces of about 12 seconds.
export const segments = (ep, max = 360) => {
  const out = [];
  for (const s of ep.shots) {
    const a = Math.round(s.start * 30);
    const b = Math.round(s.end * 30) - 1;
    const cur = out.at(-1);
    if (cur && b - cur[0] < max) cur[1] = b;
    else out.push([a, b]);
  }
  return out;
};

// Renders in segments, each in a fresh browser so memory never builds up. A segment is scanned as soon as it is
// done and redone if anything went wrong; finished segments are kept, so an interrupted render resumes.
// quality: 'preview' = 540x960, 'full' = 1080x1920
export const renderEpisode = async (id, base, {quality = 'full', onProgress = () => {}, cancelSignal, isCancelled = () => false, log = () => {}} = {}) => {
  const [serveUrl] = await Promise.all([getBundle(), ensureBrowser()]);
  const episode = loadEpisode(id);
  const inputProps = {episode, base, quality: DETAIL[quality]};
  const composition = await selectComposition({serveUrl, id: 'Story', inputProps, chromiumOptions, port, timeoutInMilliseconds: 90000});
  const parts = path.join(DATA, id, `parts-${quality}`);
  const stamp = `${path.basename(serveUrl)}|${episode.version}`;
  if (!fs.existsSync(path.join(parts, 'stamp')) || fs.readFileSync(path.join(parts, 'stamp'), 'utf8') !== stamp) {
    fs.rmSync(parts, {recursive: true, force: true});
    fs.mkdirSync(parts, {recursive: true});
    fs.writeFileSync(path.join(parts, 'stamp'), stamp);
  }
  const list = segments(episode);
  const total = episode.durationInFrames;
  const files = [];
  for (const [i, [a, b]] of list.entries()) {
    const file = path.join(parts, `${String(i).padStart(2, '0')}.mp4`);
    files.push(file);
    if (fs.existsSync(file)) { onProgress(((b + 1) / total) * 0.97); continue; }
    for (let attempt = 1; ; attempt++) {
      let fault = '';
      const tmp = file.replace(/\.mp4$/, '.part.mp4');
      try {
        await renderMedia({
          serveUrl, composition, inputProps, chromiumOptions, port, cancelSignal, frameRange: [a, b], muted: true,
          codec: 'h264', pixelFormat: 'yuv420p', colorSpace: 'bt709', crf: quality === 'full' ? 19 : 23, x264Preset: 'veryfast',
          scale: quality === 'full' ? 1 : 0.5, imageFormat: 'jpeg', jpegQuality: quality === 'full' ? 92 : 80,
          concurrency: attempt === 1 && os.freemem() > 3e9 ? os.cpus().length : 1, // a second page needs memory to spare
          timeoutInMilliseconds: 180000, outputLocation: tmp, overwrite: true, logLevel: 'error',
          onBrowserLog: (l) => { if (/Context Lost/.test(l.text)) fault = 'the 3D graphics restarted'; },
          onProgress: ({progress}) => onProgress(((a + progress * (b - a + 1)) / total) * 0.97),
        });
        const {count, bad} = await blankFrames(tmp);
        if (count !== b - a + 1) fault = `${count} frames instead of ${b - a + 1}`;
        else if (bad.length) fault = `blank frames ${bad.map((f) => f + a).slice(0, 8).join(', ')}`;
      } catch (e) {
        if (isCancelled()) throw e;
        fault = e.message.split('\n')[0];
      }
      if (!fault) { fs.renameSync(tmp, file); break; }
      log(`Segment ${i + 1}/${list.length}, attempt ${attempt}: ${fault}. Redoing it.`);
      if (attempt >= 4) throw new Error(`Segment ${i + 1} kept failing: ${fault}`);
    }
    log(`Segment ${i + 1}/${list.length} clean (frames ${a}-${b})`);
  }
  const out = path.join(ROOT, 'out', `${id}${quality === 'full' ? '' : '-preview'}.mp4`);
  fs.mkdirSync(path.dirname(out), {recursive: true});
  const listFile = path.join(parts, 'list.txt');
  fs.writeFileSync(listFile, files.map((f) => `file '${f}'`).join('\n'));
  const tmp = out.replace(/\.mp4$/, '.part.mp4');
  await run('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', listFile, '-i', path.join(DATA, id, 'audio.wav'), '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', tmp]);
  const p = await probeVideo(tmp);
  if (Number(p.video.nb_read_packets) !== total) throw new Error(`Joined video has ${p.video.nb_read_packets} frames instead of ${total}`);
  fs.renameSync(tmp, out);
  fs.rmSync(parts, {recursive: true, force: true});
  onProgress(1);
  return out;
};
