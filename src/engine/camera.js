// Named cinematic camera moves. Each returns {pos, look, fov} relative to a focus point.
import {ease, lerp} from './poses.js';

const {sin, cos, PI} = Math;

// a = azimuth (0 = in front of the actors), d = distance, h = camera height above focus
const polar = (f, a, d, h) => [f[0] + sin(a) * d, f[1] + h, f[2] + cos(a) * d];

export const MOVES = {
  static: (f, p, o) => ({pos: polar(f, o.a ?? 0.2, o.d ?? 13, o.h ?? 0.8)}),
  push: (f, p, o) => ({pos: polar(f, lerp(o.a ?? 0.35, (o.a ?? 0.35) * 0.4, p), lerp(o.d ?? 17, o.d2 ?? (o.d ?? 17) * 0.52, p), lerp(o.h ?? 2.2, 0.3, p))}),
  pull: (f, p, o) => ({pos: polar(f, lerp(0.05, o.a ?? -0.35, p), lerp(o.d ?? 6.5, o.d2 ?? 19, p), lerp(0.3, o.h ?? 3.4, p))}),
  orbit: (f, p, o) => ({pos: polar(f, lerp(o.a ?? -0.75, o.a2 ?? 0.65, p), o.d ?? 12, o.h ?? 1)}),
  close: (f, p, o) => ({pos: polar(f, lerp(o.a ?? 0.3, (o.a ?? 0.3) * 0.4, p), lerp(o.d ?? 6.6, o.d2 ?? 5, p), o.h ?? 0.15)}),
  low: (f, p, o) => ({pos: polar(f, lerp(o.a ?? -0.35, -0.1, p), lerp(o.d ?? 10, o.d2 ?? 7.6, p), -(f[1] - 0.7))}),
  track: (f, p, o) => ({pos: polar(f, lerp(o.a ?? 0.55, o.a2 ?? 0.25, p), o.d ?? 12, o.h ?? 0.9)}),
  chase: (f, p, o) => ({pos: polar(f, (o.a ?? 0.35) + sin(p * 5) * 0.08, lerp(o.d ?? 11, 8.5, p), 0.2 + sin(p * 4) * 0.5)}),
  high: (f, p, o) => ({pos: polar(f, lerp(o.a ?? 0.5, 0.2, p), lerp(o.d ?? 18, 14, p), o.h ?? 10)}),
  crane: (f, p, o) => ({pos: polar(f, lerp(o.a ?? 0.7, o.a2 ?? 0.1, p), lerp(o.d ?? 70, o.d2 ?? 20, p), lerp(o.h ?? 42, o.h2 ?? 2.5, p))}),
  // quick punch-in that then holds, for reactions
  snap: (f, p, o) => { const k = Math.min(1, p / 0.16); return {pos: polar(f, o.a ?? 0.15, lerp(o.d ?? 13, o.d2 ?? 8, 1 - (1 - k) ** 3) - p * 0.4, o.h ?? 0.4)}; },
  // slides sideways past the subject
  pan: (f, p, o) => { const q = polar(f, o.a ?? 0, o.d ?? 18, o.h ?? 1.6); q[0] += lerp(-(o.w ?? 4), o.w ?? 4, p); return {pos: q}; },
  // from behind a shoulder: put the near actor beside the line of sight
  shoulder: (f, p, o) => ({pos: polar(f, lerp(o.a ?? 0.5, (o.a ?? 0.5) * 0.85, p), lerp(o.d ?? 12, o.d2 ?? 10.5, p), o.h ?? 1.4)}),
  rise: (f, p, o) => ({pos: polar(f, lerp(0, o.a ?? 0.4, p), lerp(o.d ?? 12, o.d2 ?? 60, p), lerp(1, o.h ?? 34, p))}),
};

// The names used in the production plan, for writers who prefer them.
Object.assign(MOVES, {establishing_push: MOVES.crane, wide_pan: MOVES.pan, medium_follow: MOVES.track, closeup_dolly: MOVES.close, over_shoulder: MOVES.shoulder, dramatic_orbit: MOVES.orbit, reaction_snap: MOVES.snap, pov_tilt: MOVES.low});

export const cameraAt = (cam, focus, p, t, shake) => {
  const move = MOVES[cam.move] || MOVES.push;
  const e = cam.linear ? p : ease(p);
  const {pos} = move(focus, e, cam);
  const d = Math.hypot(pos[0] - focus[0], pos[1] - focus[1], pos[2] - focus[2]);
  // Put the subject a little above centre so captions never cover a face.
  const look = [focus[0], focus[1] - d * (cam.drop ?? 0.07), focus[2]];
  const n = (k, s) => sin(t * k + s) * 0.6 + sin(t * k * 2.3 + s * 3) * 0.4;
  const hand = d * 0.0035;
  pos[0] += n(0.9, 1) * hand + n(47, 2) * shake;
  pos[1] += n(1.1, 4) * hand + n(53, 5) * shake;
  look[0] += n(41, 7) * shake * 0.7;
  if (cam.limit) {
    pos[0] = Math.max(-13.2, Math.min(13.2, pos[0]));
    pos[1] = Math.max(0.8, Math.min(15, pos[1]));
    pos[2] = Math.min(24, pos[2]);
  } else pos[1] = Math.max(0.7, pos[1]);
  return {pos, look, fov: cam.fov ?? 42, roll: cam.roll ? (cam.roll * PI) / 180 : 0};
};
