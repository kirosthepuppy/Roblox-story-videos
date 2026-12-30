// Procedural R6 animation. A pose is joint angles in radians; everything is a pure
// function of time so preview and final render match frame for frame.
const {sin, cos, abs, PI, max, min, floor} = Math;
export const clamp = (v, a = 0, b = 1) => max(a, min(b, v));
export const ease = (p) => { p = clamp(p); return p * p * (3 - 2 * p); };
export const lerp = (a, b, k) => a + (b - a) * k;

const base = () => ({y: 0, z: 0, tilt: [0, 0, 0], armL: [0, 0, 0], armR: [0, 0, 0], legL: [0, 0, 0], legR: [0, 0, 0], head: [0, 0, 0]});

const idle = (t, s) => {
  const p = base();
  const b = sin(t * 2.1 + s);
  p.y = b * 0.025;
  p.armL = [b * 0.04, 0, 0.05 + b * 0.02];
  p.armR = [-b * 0.04, 0, -0.05 - b * 0.02];
  p.head = [sin(t * 0.9 + s) * 0.05, sin(t * 0.6 + s * 2) * 0.16, 0];
  return p;
};

// `ph` = gait phase from distance travelled, so feet never slide.
const gait = (ph, swing, lean, bounce) => {
  const p = base();
  const a = sin(ph) * swing;
  p.legL = [a, 0, 0];
  p.legR = [-a, 0, 0];
  p.armL = [-a * 1.05, 0, 0.06];
  p.armR = [a * 1.05, 0, -0.06];
  p.y = abs(cos(ph)) * bounce - bounce * 0.6;
  p.tilt = [lean, sin(ph) * 0.06, cos(ph) * 0.03];
  p.head = [-lean * 0.7, -sin(ph) * 0.05, 0];
  return p;
};

export const ACTIONS = {
  idle: (t, s) => idle(t, s),
  walk: (t, s, ph) => gait(ph, 0.75, 0.05, 0.12),
  run: (t, s, ph) => gait(ph, 1.25, 0.24, 0.34),
  sneak: (t, s, ph) => { const p = gait(ph, 0.5, 0.3, 0.05); p.armL[0] -= 0.7; p.armR[0] -= 0.7; p.head[1] = sin(t * 2.4) * 0.5; return p; },
  sadwalk: (t, s, ph) => { const p = gait(ph, 0.42, 0.1, 0.05); p.head = [0.42, 0, 0]; return p; },
  talk: (t, s) => {
    const p = idle(t, s);
    p.armR = [-0.75 - sin(t * 4.3 + s) * 0.35, 0, -0.15 + sin(t * 2.7) * 0.15];
    p.armL = [-0.3 - max(0, sin(t * 2.2 + s)) * 0.7, 0, 0.15];
    p.head = [sin(t * 5.1) * 0.07, sin(t * 1.7) * 0.14, sin(t * 2.3) * 0.05];
    return p;
  },
  point: (t, s) => { const p = idle(t, s); const k = ease(t / 0.25); p.armR = [-1.55 * k + sin(t * 9) * 0.05, 0, 0]; p.tilt = [0.1 * k, 0, 0]; return p; },
  laugh: (t, s) => {
    const p = idle(t, s); const h = abs(sin(t * 8 + s));
    p.y = h * 0.12; p.tilt = [-0.1 + h * 0.14, 0, 0]; p.head = [-0.22 + h * 0.15, 0, sin(t * 4) * 0.08];
    p.armL = [-0.7, 0, -0.35]; p.armR = [-0.7, 0, 0.35]; return p;
  },
  mock: (t, s) => { const p = ACTIONS.laugh(t, s); p.armR = [-1.5 + sin(t * 8) * 0.1, 0, 0]; return p; },
  cry: (t, s) => { const p = idle(t, s); const h = sin(t * 9) * 0.03; p.head = [0.5 + h, 0, 0]; p.armL = [-2.1, 0, -0.42]; p.armR = [-2.1, 0, 0.42]; p.tilt = [0.12 + h, 0, 0]; return p; },
  sad: (t, s) => { const p = idle(t, s); p.head = [0.4, sin(t * 0.8) * 0.08, 0]; p.tilt = [0.08, 0, 0]; return p; },
  shock: (t, s) => {
    const p = idle(t, s); const k = ease(t / 0.16); const j = sin(t * 34) * 0.02 * max(0, 1 - t);
    p.y = max(0, sin(min(t / 0.3, 1) * PI)) * 0.45; p.tilt = [-0.16 * k + j, 0, 0];
    p.armL = [-0.9 * k, 0, 0.75 * k]; p.armR = [-0.9 * k, 0, -0.75 * k]; p.head = [-0.1 * k, 0, j]; return p;
  },
  scared: (t, s) => { const p = idle(t, s); const j = sin(t * 38) * 0.025; p.armL = [-1.9, 0, -0.35 + j]; p.armR = [-1.9, 0, 0.35 - j]; p.tilt = [0.14, 0, j]; p.head = [0.1, j * 3, 0]; return p; },
  cheer: (t, s) => {
    const p = idle(t, s); const h = abs(sin(t * 5.2 + s));
    p.y = h * 0.95; p.armL = [-2.9 + sin(t * 10) * 0.2, 0, 0.35]; p.armR = [-2.9 - sin(t * 10) * 0.2, 0, -0.35];
    p.legL = [h * 0.35, 0, 0]; p.legR = [-h * 0.35, 0, 0]; p.head = [-0.2, 0, 0]; return p;
  },
  dance: (t, s) => {
    const p = idle(t, s); const b = t * 6.4 + s;
    p.y = abs(sin(b)) * 0.25; p.tilt = [0, sin(b) * 0.4, sin(b) * 0.12];
    p.armL = [-1.6 + sin(b) * 1.1, 0, 0.3]; p.armR = [-1.6 - sin(b) * 1.1, 0, -0.3];
    p.legL = [max(0, sin(b)) * -0.6, 0, 0]; p.legR = [max(0, -sin(b)) * -0.6, 0, 0]; return p;
  },
  wave: (t, s) => { const p = idle(t, s); p.armR = [-2.8, 0, -0.25 + sin(t * 9) * 0.35]; p.head[2] = 0.08; return p; },
  think: (t, s) => { const p = idle(t, s); p.armR = [-2.05, 0, 0.45]; p.armL = [-0.85, 0, -0.5]; p.head = [-0.12, 0.25, 0.12]; return p; },
  look: (t, s) => { const p = idle(t, s); p.head = [0, sin(t * 1.9 + s) * 0.75, 0]; p.tilt = [0, sin(t * 1.9 + s) * 0.12, 0]; return p; },
  lookup: (t, s) => { const p = idle(t, s); p.head = [-0.42, sin(t * 0.8) * 0.1, 0]; return p; },
  hold: (t, s) => { const p = idle(t, s); p.armL = [-1.25, 0, -0.28]; p.armR = [-1.25, 0, 0.28]; p.head = [0.3, 0, 0]; return p; },
  shoo: (t, s) => { const p = idle(t, s); p.armR = [-1.2 + sin(t * 7) * 0.4, 0, -0.2]; p.tilt = [-0.1, 0, 0]; p.head = [0, 0.3, 0]; return p; },
  proud: (t, s) => { const p = idle(t, s); p.armL = [-0.25, 0, 0.55]; p.armR = [-0.25, 0, -0.55]; p.head = [-0.14, sin(t) * 0.1, 0]; return p; },
  power: (t, s) => {
    const p = idle(t, s); const k = ease(t / 0.8);
    p.y = k * 1.5 + sin(t * 2.2) * 0.2 * k; p.armL = [-0.35 * k, 0, 1.25 * k]; p.armR = [-0.35 * k, 0, -1.25 * k];
    p.legL = [0.2 * k, 0, 0.06]; p.legR = [-0.1 * k, 0, -0.06]; p.head = [-0.35 * k, 0, 0]; return p;
  },
  pull: (t, s) => { const p = idle(t, s); const k = ease((t - 0.55) / 0.35); p.armR = [lerp(-2.4, -0.7, k), 0, 0]; p.armL = [lerp(-2.4, -0.7, k), 0, 0]; p.tilt = [lerp(-0.05, 0.28, k), 0, 0]; return p; },
  sit: (t, s) => { const p = idle(t, s); p.y = -1.0; p.legL = [-PI / 2, 0, 0.04]; p.legR = [-PI / 2, 0, -0.04]; p.armL = [-0.55, 0, 0]; p.armR = [-0.55, 0, 0]; return p; },
  sitmock: (t, s) => { const p = ACTIONS.sit(t, s); const q = ACTIONS.mock(t, s); p.armR = q.armR; p.head = q.head; return p; },
  sleep: (t, s) => { const p = base(); p.tilt = [-PI / 2, 0, 0]; p.y = -0.35 + sin(t * 1.6) * 0.03; p.z = 2.4; return p; },
  // arms spread wide to block or protect
  shield: (t, s) => { const p = idle(t, s); const k = ease(t / 0.3); p.armL = [-0.25 * k, 0, 1.5 * k + sin(t * 3) * 0.04]; p.armR = [-0.25 * k, 0, -1.5 * k - sin(t * 3) * 0.04]; p.legL = [0, 0, 0.16 * k]; p.legR = [0, 0, -0.16 * k]; p.tilt = [0.06 * k, 0, 0]; return p; },
  // leaning back against a pull
  brace: (t, s) => { const p = idle(t, s); const j = sin(t * 23) * 0.03; p.tilt = [-0.3 + j, 0, 0]; p.armL = [-1.35 + j, 0, -0.2]; p.armR = [-1.35 - j, 0, 0.2]; p.legL = [-0.5, 0, 0.1]; p.legR = [0.3, 0, -0.1]; p.head = [0.2, 0, j]; return p; },
  reach: (t, s) => { const p = idle(t, s); const k = ease(t / 0.35); p.armL = [-1.5 * k + sin(t * 6) * 0.06, 0, -0.12]; p.armR = [-1.5 * k - sin(t * 6) * 0.06, 0, 0.12]; p.tilt = [0.22 * k, 0, 0]; p.head = [-0.2 * k, 0, 0]; return p; },
  hug: (t, s) => { const p = idle(t, s); p.armL = [-1.3, 0, -0.5]; p.armR = [-1.3, 0, 0.5]; p.tilt = [0.08, sin(t * 2) * 0.05, 0]; p.head = [0.12, 0, 0.12]; return p; },
  shrug: (t, s) => { const p = idle(t, s); const k = abs(sin(min(t * 2.4, PI))); p.armL = [-0.8, 0, 0.35 + k * 0.4]; p.armR = [-0.8, 0, -0.35 - k * 0.4]; p.head = [0, 0, 0.14]; return p; },
  nod: (t, s) => { const p = idle(t, s); p.head = [0.12 + sin(t * 6) * 0.2, 0, 0]; return p; },
  kneel: (t, s) => { const p = idle(t, s); p.y = -0.85; p.legL = [-1.5, 0, 0]; p.legR = [0.75, 0, 0]; p.head = [0.15, 0, 0]; p.armL[0] = -0.6; return p; },
  duck: (t, s) => { const p = idle(t, s); const k = ease(t / 0.18); p.y = -0.9 * k; p.tilt = [0.55 * k, 0, 0]; p.legL = [-1.1 * k, 0, 0.1]; p.legR = [-0.9 * k, 0, -0.1]; p.armL = [-2.6 * k, 0, -0.35]; p.armR = [-2.6 * k, 0, 0.35]; return p; },
  slip: (t, s) => { const p = idle(t, s); const k = ease(t / 0.45); p.tilt = [-1.2 * k, 0, sin(t * 9) * 0.05]; p.y = sin(min(t / 0.45, 1) * PI) * 0.9 - 1.2 * k; p.armL = [-1.8 * k, 0, 1 * k]; p.armR = [-1.8 * k, 0, -1 * k]; p.legL = [-0.9 * k, 0, 0.1]; p.legR = [-0.4 * k, 0, -0.1]; return p; },
  jump: (t, s) => { const p = idle(t, s); const h = abs(sin(t * 4.4)); p.y = h * 1.5; p.armL = [-2.6 * h, 0, 0.3]; p.armR = [-2.6 * h, 0, -0.3]; p.legL = [-0.5 * h, 0, 0]; p.legR = [0.3 * h, 0, 0]; return p; },
  fall: (t, s) => { const p = idle(t, s); const k = ease(t / 0.5); p.tilt = [-1.45 * k, 0, 0]; p.y = -1.5 * k; p.armL = [-2.4 * k, 0, 0.6 * k]; p.armR = [-2.4 * k, 0, -0.6 * k]; p.legL = [-0.5 * k, 0, 0]; return p; },
};

export const blend = (a, b, k) => {
  if (k >= 1) return b;
  const o = {y: lerp(a.y, b.y, k), z: lerp(a.z, b.z, k)};
  for (const j of ['tilt', 'armL', 'armR', 'legL', 'legR', 'head']) o[j] = a[j].map((v, i) => lerp(v, b[j][i], k));
  return o;
};

export const blinkAt = (t, s) => { const c = (t + s * 1.37) % 3.4; return c < 0.12 || (floor(s) % 2 === 0 && c > 0.26 && c < 0.36); };
