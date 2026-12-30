// A second pair of ears: transcribes the finished soundtrack (voice + music) and compares it with the script,
// so words that are too fast, buried or mispronounced are caught without anyone listening.
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import path from 'node:path';
import {env, pipeline} from '@huggingface/transformers';
import {DATA, ROOT} from './compile.mjs';

env.cacheDir = path.join(ROOT, '.models');
const NUM = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
const norm = (t) => t.toLowerCase().replace(/[’']/g, '').replace(/\b(10|\d)\b/g, (n) => NUM[n]).replace(/[^a-z0-9 ]+/g, ' ').split(/\s+/).filter(Boolean);

export const listen = async (id, ep) => {
  const {stdout} = await promisify(execFile)('ffmpeg', ['-loglevel', 'error', '-i', path.join(DATA, id, 'audio.wav'), '-ac', '1', '-ar', '16000', '-f', 'f32le', '-'], {encoding: 'buffer', maxBuffer: 1 << 28});
  const pcm = new Float32Array(stdout.buffer.slice(stdout.byteOffset, stdout.byteOffset + stdout.byteLength));
  const asr = await pipeline('automatic-speech-recognition', 'onnx-community/whisper-base.en', {dtype: 'q8', device: 'cpu'});
  // whole shots, grouped into pieces under 28 seconds
  const parts = [];
  for (const s of ep.shots) { const p = parts.at(-1); if (p && s.end - p.a < 27) { p.b = s.end; p.shots.push(s); } else parts.push({a: s.start, b: s.end, shots: [s]}); }
  const missed = [];
  let total = 0;
  for (const p of parts) {
    const {text} = await asr(pcm.slice(Math.floor(p.a * 16000), Math.floor(p.b * 16000)));
    const heard = norm(text);
    for (const s of p.shots) {
      const want = s.lines.flatMap((l) => norm(l.text));
      const miss = want.filter((w) => !heard.some((h) => h === w || (w.length > 4 && h.slice(0, 4) === w.slice(0, 4))));
      total += want.length;
      if (miss.length) missed.push({shot: ep.shots.indexOf(s) + 1, words: miss});
    }
  }
  const lost = missed.reduce((n, m) => n + m.words.length, 0);
  return {accuracy: Math.round((1 - lost / total) * 100), missed};
};
