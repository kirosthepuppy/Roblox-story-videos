// Offline AI narration (Kokoro-82M). Free, no API key. Returns audio plus exact word timings.
import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {KokoroTTS} from 'kokoro-js';
import {env, Tensor} from '@huggingface/transformers';
import {phonemize} from 'phonemizer';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
env.cacheDir = path.join(ROOT, '.models');
export const RATE = 24000;

const VOICE_DIR = path.join(path.dirname(createRequire(import.meta.url).resolve('kokoro-js')), '..', 'voices');
export const NARRATORS = {af_heart: 'Heart (warm)', am_michael: 'Michael (storyteller)', am_fenrir: 'Fenrir (dramatic)', af_bella: 'Bella (lively)', bm_george: 'George (British)', bf_emma: 'Emma (British)'};
// pitch > 1 = higher and younger
const ROLES = {
  kid: {voice: 'am_puck', pitch: 1.24}, girl: {voice: 'af_sky', pitch: 1.12}, woman: {voice: 'af_bella', pitch: 1},
  man: {voice: 'am_fenrir', pitch: 1}, villain: {voice: 'bm_george', pitch: 0.88},
};
const resolve = (v) => ROLES[v] || {voice: NARRATORS[v] ? v : 'af_heart', pitch: 1};

let loading;
export const load = () => (loading ??= KokoroTTS.from_pretrained('onnx-community/Kokoro-82M-v1.0-ONNX-timestamped', {dtype: 'fp32', device: 'cpu'}));

const voices = {};
const styleFor = (voice, n) => {
  voices[voice] ??= (() => { const b = fs.readFileSync(path.join(VOICE_DIR, `${voice}.bin`)); return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)); })();
  const o = 256 * Math.min(Math.max(n - 2, 0), 509);
  return voices[voice].slice(o, o + 256);
};

const FIX = {AM: 'ˌeɪˈɛm', PM: 'pˌiːˈɛm', leo: 'lˈiːoʊ', roblox: 'ɹˈoʊblɑks'};
const clean = (p) => p.replace(/ʲ/g, 'j').replace(/r/g, 'ɹ').replace(/x/g, 'k').replace(/ɬ/g, 'l').trim();

// Split "Hello, big world!" into phoneme groups that map one-to-one to the written words.
const toPhonemes = async (text) => {
  const words = text.trim().split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w));
  const out = [];
  let run = [];
  const flush = async () => {
    if (!run.length) return;
    const bare = run.map((w) => w.replace(/[^\p{L}\p{N}'’.\-]/gu, '').replace(/[.]+$/, ''));
    let groups = (await phonemize(bare.join(' '), 'en-us')).join(' ').split(/\s+/).map(clean).filter(Boolean);
    if (groups.length !== run.length) { // espeak merged or split words: fall back to one word at a time
      groups = [];
      for (const w of bare) groups.push(clean((await phonemize(w, 'en-us')).join(' ')) || 'ə');
    }
    bare.forEach((w, i) => {
      const f = FIX[w] ?? FIX[w.toLowerCase()];
      if (f) groups[i] = f;
      const tail = run[i].match(/[.,!?;:…]/)?.[0] ?? '';
      out.push({w: run[i], p: groups[i] + (/[.,!?;:…]["'”’)]*$/.test(run[i]) ? tail : '')});
    });
    run = [];
  };
  for (const w of words) {
    run.push(w);
    if (/[.,!?;:…]["'”’)]*$/.test(w)) await flush();
  }
  await flush();
  return out;
};

const resample = (x, k) => {
  if (k === 1) return x;
  const y = new Float32Array(Math.floor(x.length / k));
  for (let i = 0; i < y.length; i++) { const p = i * k; const j = p | 0; y[i] = x[j] + ((x[j + 1] ?? 0) - x[j]) * (p - j); }
  return y;
};

export const speak = async (text, voiceName, speed = 1) => {
  const tts = await load();
  const {voice, pitch} = resolve(voiceName);
  const groups = await toPhonemes(text);
  if (!groups.length) return {audio: new Float32Array(RATE / 2), words: []};
  const {input_ids} = tts.tokenizer(groups.map((g) => g.p).join(' '), {truncation: true});
  const ids = [...input_ids.data].map(Number);
  const o = await tts.model({
    input_ids, style: new Tensor('float32', styleFor(voice, ids.length), [1, 256]),
    speed: new Tensor('float32', [speed / pitch], [1]), // pitch shifting speeds audio up, so compensate
  });
  const raw = o.waveform.data;
  const dur = [...o.durations.data].map(Number);
  const unit = raw.length / dur.reduce((a, b) => a + b, 0) / RATE;
  const space = Number([...tts.tokenizer('a b').input_ids.data][2]);
  const spans = [];
  let t = 0;
  let cur = null;
  ids.forEach((id, i) => {
    const d = dur[i] * unit;
    const edge = i === 0 || i === ids.length - 1;
    if (edge || id === space) cur = null;
    else { if (!cur) spans.push((cur = {s: t, e: t})); cur.e = t + d; }
    t += d;
  });
  // The tokenizer drops unknown symbols but never spaces, so spans line up with words.
  if (spans.length !== groups.length) throw new Error(`Word timing mismatch in: ${text}`);
  // trim the silence Kokoro adds on both ends
  let a = 0;
  let z = raw.length - 1;
  while (a < z && Math.abs(raw[a]) < 0.012) a++;
  while (z > a && Math.abs(raw[z]) < 0.012) z--;
  a = Math.max(0, a - 700);
  z = Math.min(raw.length, z + 1800);
  const audio = resample(raw.slice(a, z), pitch);
  const max = audio.length / RATE;
  const words = groups.map((g, i) => ({w: g.w, s: Math.max(0, (spans[i].s - a / RATE) / pitch), e: Math.min(max, (spans[i].e - a / RATE) / pitch)}));
  return {audio, words};
};
