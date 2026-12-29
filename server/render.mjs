// Renders a compiled episode to MP4 (or single frames) with Remotion.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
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

// quality: 'preview' = 540x960, 'full' = 1080x1920
export const renderEpisode = async (id, base, {quality = 'full', onProgress = () => {}, cancelSignal, frameRange, output} = {}) => {
  const [serveUrl] = await Promise.all([getBundle(), ensureBrowser()]);
  const inputProps = {episode: loadEpisode(id), base, quality: quality === 'full' ? 1 : 0.5};
  const composition = await selectComposition({serveUrl, id: 'Story', inputProps, chromiumOptions, port, timeoutInMilliseconds: 90000});
  const file = output || path.join(ROOT, 'out', `${id}${quality === 'full' ? '' : '-preview'}.mp4`);
  fs.mkdirSync(path.dirname(file), {recursive: true});
  const tmp = file.replace(/\.mp4$/, '.part.mp4');
  await renderMedia({
    serveUrl, composition, inputProps, chromiumOptions, port, cancelSignal, frameRange,
    codec: 'h264', pixelFormat: 'yuv420p', colorSpace: 'bt709', crf: quality === 'full' ? 19 : 23, x264Preset: 'veryfast',
    scale: quality === 'full' ? 1 : 0.5, imageFormat: 'jpeg', jpegQuality: quality === 'full' ? 92 : 80,
    audioCodec: 'aac', audioBitrate: '192k', concurrency: os.freemem() > 3e9 ? os.cpus().length : 1, // a second page needs memory to spare
    timeoutInMilliseconds: 180000, outputLocation: tmp, overwrite: true,
    onProgress: ({progress, renderedFrames}) => onProgress(progress, renderedFrames),
  });
  fs.renameSync(tmp, file);
  return file;
};
