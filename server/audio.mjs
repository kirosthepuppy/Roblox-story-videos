// Original soundtrack: mood-driven music and sound effects are synthesised here, so nothing is licensed.
export const SR = 44100;
const TAU = Math.PI * 2;
const hz = (m) => 440 * 2 ** ((m - 69) / 12);

// four-chord loops (MIDI roots + triads) per mood
const MOODS = {
  wonder: {ch: [[48, 64, 67, 71], [45, 64, 67, 72], [53, 65, 69, 72], [43, 62, 67, 71]], arp: 0.5, pad: 0.55, kick: 0},
  happy: {ch: [[48, 64, 67, 72], [43, 62, 67, 71], [45, 64, 69, 72], [53, 65, 69, 72]], arp: 0.75, pad: 0.5, kick: 0.6},
  sad: {ch: [[45, 60, 64, 69], [41, 60, 65, 69], [48, 60, 64, 67], [43, 59, 62, 67]], arp: 0.32, pad: 0.6, kick: 0},
  tense: {ch: [[45, 60, 64, 69], [45, 60, 65, 69], [44, 59, 64, 68], [45, 60, 64, 71]], arp: 0.45, pad: 0.6, kick: 0.45},
  dark: {ch: [[33, 57, 60, 64], [33, 56, 60, 63], [32, 56, 59, 64], [33, 57, 60, 63]], arp: 0.15, pad: 0.85, kick: 0.35},
  epic: {ch: [[45, 60, 64, 69], [41, 60, 65, 69], [48, 64, 67, 72], [43, 62, 67, 74]], arp: 0.8, pad: 0.8, kick: 1},
};
MOODS.hush = {ch: [[45, 60, 64, 69], [41, 60, 65, 69]], arp: 0, pad: 0.22, kick: 0}; // near silence before a turning point
export const MOOD_NAMES = Object.keys(MOODS);

let seed = 1;
const noise = () => { seed = (seed * 16807) % 2147483647; return seed / 1073741823.5 - 1; };

const add = (out, t0, dur, fn, pan = 0) => {
  const a = Math.max(0, Math.floor(t0 * SR));
  const n = Math.min(out[0].length, Math.floor((t0 + dur) * SR));
  const l = Math.cos(((pan + 1) * Math.PI) / 4);
  const r = Math.sin(((pan + 1) * Math.PI) / 4);
  for (let i = a; i < n; i++) { const v = fn((i - a) / SR); out[0][i] += v * l; out[1][i] += v * r; }
};

export const FX = {
  whoosh: (out, t, g = 0.16) => { let lp = 0; add(out, t - 0.18, 0.5, (x) => { const e = Math.sin(Math.min(1, x / 0.5) * Math.PI) ** 2; lp += (noise() - lp) * (0.04 + 0.35 * e); return lp * e * g * 2; }); },
  hit: (out, t) => add(out, t, 1.1, (x) => Math.sin(TAU * (46 * x + 9 * (1 - Math.exp(-x * 16)))) * Math.exp(-x * 4.2) * 0.42 + noise() * Math.exp(-x * 40) * 0.1),
  boom: (out, t) => { let lp = 0; add(out, t, 2, (x) => { lp += (noise() - lp) * 0.03; return Math.sin(TAU * (34 * x + 12 * (1 - Math.exp(-x * 12)))) * Math.exp(-x * 2.3) * 0.5 + lp * Math.exp(-x * 2.6) * 0.8; }); },
  rise: (out, t) => { for (let i = 0; i < 14; i++) add(out, t + i * 0.075, 0.7, (x) => Math.sin(TAU * hz([72, 76, 79, 84][i % 4] + 12 * Math.floor(i / 5)) * x) * Math.exp(-x * 7) * 0.06, (i % 3) - 1); },
  // broken promise / lightning: a crack, then a long rolling rumble
  thunder: (out, t) => { let lp = 0; add(out, t, 0.16, (x) => noise() * Math.exp(-x * 26) * 0.4); add(out, t + 0.03, 1.7, (x) => { lp += (noise() - lp) * 0.045; return lp * Math.exp(-x * 2.1) * (0.8 + 0.3 * Math.sin(x * 23)) * 1.5; }); },
  sting: (out, t) => { for (const [i, m] of [45, 57, 64, 69, 76].entries()) add(out, t + i * 0.012, 1.8, (x) => (Math.sin(TAU * hz(m) * x) + 0.4 * Math.sin(TAU * hz(m) * 2.01 * x)) * Math.exp(-x * 2.2) * 0.1, (i - 2) * 0.3); FX.hit(out, t); },
  riser: (out, t) => { let lp = 0; add(out, t, 1.4, (x) => { const e = (x / 1.4) ** 2; lp += (noise() - lp) * (0.02 + 0.3 * e); return (lp * 0.5 + Math.sin(TAU * (120 * x + 170 * x * x)) * 0.09) * e; }); },
  pop: (out, t) => add(out, t, 0.12, (x) => Math.sin(TAU * (900 * x - 2600 * x * x)) * Math.exp(-x * 34) * 0.22),
  heart: (out, t) => { for (const d of [0, 0.24, 0.95, 1.19]) add(out, t + d, 0.3, (x) => Math.sin(TAU * (52 * x + 4 * (1 - Math.exp(-x * 30)))) * Math.exp(-x * 15) * 0.42); },
  chime: (out, t) => { for (const [i, m] of [76, 83, 88].entries()) add(out, t + i * 0.06, 1.2, (x) => Math.sin(TAU * hz(m) * x) * Math.exp(-x * 4) * 0.07, i - 1); },
  engine: (out, t) => { let lp = 0; add(out, t, 2.4, (x) => { lp += (noise() - lp) * 0.06; return (lp * 0.9 + Math.sin(TAU * 58 * x + Math.sin(TAU * 29 * x) * 2) * 0.16) * Math.min(1, x * 2) * Math.min(1, (2.4 - x) * 2) * 0.55; }); },
  horn: (out, t) => { for (const f of [311, 392]) add(out, t, 0.7, (x) => Math.sign(Math.sin(TAU * f * x)) * Math.min(1, x * 30) * Math.min(1, (0.7 - x) * 14) * 0.035); },
  step: (out, t) => { let lp = 0; add(out, t, 0.09, (x) => { lp += (noise() - lp) * 0.16; return lp * Math.exp(-x * 55) * 0.36; }); },
};

export const mix = (shots, speech, total) => {
  const n = Math.ceil(total * SR);
  const out = [new Float32Array(n), new Float32Array(n)];
  seed = 12345;
  const beat = 60 / 96;
  const moodAt = (t) => MOODS[(shots.find((s) => t < s.end) || shots.at(-1)).mood] || MOODS.wonder;
  const M = 0.085;
  for (let k = 0; k * beat < total; k++) {
    const t = k * beat;
    const m = moodAt(t + 0.05);
    const ch = m.ch[Math.floor(k / 4) % m.ch.length];
    if (k % 4 === 0) for (let j = 0; j < 4; j++) {
      const f = hz(ch[j]);
      const len = beat * 4 + 0.7;
      add(out, t, len, (x) => {
        const e = Math.min(1, x / 0.45) * Math.min(1, (len - x) / 0.7);
        return (Math.sin(TAU * f * x) + 0.35 * Math.sin(TAU * f * 2.003 * x) + 0.18 * Math.sin(TAU * f * 3 * x + Math.sin(x * 4))) * e * m.pad * M * (j ? 0.55 : 1.1);
      }, j ? (j - 2) * 0.55 : 0);
    }
    for (let h = 0; h < 2; h++) {
      const f = hz(ch[1 + ((k * 2 + h) % 3)] + 12);
      add(out, t + (h * beat) / 2, 0.8, (x) => (Math.sin(TAU * f * x) + 0.3 * Math.sin(TAU * f * 4 * x) * Math.exp(-x * 14)) * Math.exp(-x * 5.5) * m.arp * M * 1.2, h ? 0.45 : -0.45);
    }
    if (m.kick && k % 2 === 0) add(out, t, 0.35, (x) => Math.sin(TAU * (48 * x + 5 * (1 - Math.exp(-x * 28)))) * Math.exp(-x * 11) * m.kick * 0.26);
    if (m.kick >= 0.6) add(out, t + beat / 2, 0.06, (x) => noise() * Math.exp(-x * 70) * m.kick * 0.045);
  }
  shots.forEach((s, i) => {
    if (i && s.place !== shots[i - 1].place) FX.whoosh(out, s.start);
    // 'boom', or several with a moment in the shot: ['whoosh', ['thunder', 0.5]]
    for (const x of [].concat(typeof s.sfx === 'string' ? [s.sfx] : s.sfx || [])) { const [f, k] = [].concat(x); if (FX[f]) FX[f](out, s.start + 0.02 + (k || 0) * (s.end - s.start)); }
    const mover = s.actors.find((a) => a.id && a.path);
    if (mover) {
      const [m0, m1] = mover.move || [0, 1];
      const pts = [mover.at, ...mover.path].filter(Boolean);
      const len = pts.slice(1).reduce((q, p, j) => q + Math.hypot(p[0] - pts[j][0], p[1] - pts[j][1]), 0);
      const d = s.end - s.start;
      const speed = len / ((m1 - m0) * d);
      const gap = Math.max(0.16, ((speed > 11 ? 1.7 : 1.15) * Math.PI * 0.8) / speed);
      for (let t = s.start + m0 * d; t < s.start + m1 * d; t += gap) FX.step(out, t);
    }
  });
  // narration on top, music gently ducked underneath
  for (const {at, audio, rate} of speech) {
    const len = Math.floor((audio.length / rate) * SR);
    let peak = 0.05;
    for (const v of audio) peak = Math.max(peak, Math.abs(v));
    const a = Math.floor(at * SR);

    const gain = 0.82 / peak;
    for (let i = 0; i < len && a + i < n; i++) {
      const p = (i * rate) / SR; const j = p | 0;
      const v = (audio[j] + ((audio[j + 1] ?? 0) - audio[j]) * (p - j)) * gain;
      out[0][a + i] = out[0][a + i] * 0.72 + v * 0.85;
      out[1][a + i] = out[1][a + i] * 0.72 + v * 0.85;
    }
  }
  const wav = Buffer.alloc(44 + n * 4);
  wav.write('RIFF', 0); wav.writeUInt32LE(36 + n * 4, 4); wav.write('WAVEfmt ', 8); wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20); wav.writeUInt16LE(2, 22); wav.writeUInt32LE(SR, 24); wav.writeUInt32LE(SR * 4, 28);
  wav.writeUInt16LE(4, 32); wav.writeUInt16LE(16, 34); wav.write('data', 36); wav.writeUInt32LE(n * 4, 40);
  for (let i = 0; i < n; i++) {
    const fade = Math.min(1, (n - i) / (SR * 0.5));
    for (let c = 0; c < 2; c++) wav.writeInt16LE(Math.round(Math.tanh(out[c][i] * fade) * 32000), 44 + i * 4 + c * 2);
  }
  return wav;
};
