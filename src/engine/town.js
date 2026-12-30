// The outdoor world: one continuous suburb containing street, house, school, town hall and park.
import * as THREE from 'three';
import {Builder, rng, signMesh} from './builder.js';

const WHITE = '#f3efe6';
const WALLS = ['#e9705c', '#5f9ee0', '#f3c64f', '#79bf6a', '#b98be0', '#f29a55', '#5cc4bd', '#ee93b4'];
const ROOFS = ['#7a3b34', '#3c4a63', '#6b4a2f', '#3f5a44', '#55406f', '#70412b', '#2f5a5a', '#6f3b52'];

export const tree = (b, x, z, s = 1, r = Math.random) => {
  const g = ['#4f9e48', '#5fb04f', '#418c44', '#74b84c'][Math.floor(r() * 4)];
  b.cyl(x, 0, z, 0.5 * s, 0.8 * s, 6 * s, '#7a5334', {seg: 7});
  b.box(x + 0.9 * s, 4 * s, z, 1.6 * s, 0.4 * s, 0.4 * s, '#7a5334', {rz: 0.6});
  b.ball(x, 9 * s, z, 3.6 * s, g, {ao: 0.62});
  b.ball(x + 2.3 * s, 7.6 * s, z + 0.8 * s, 2.3 * s, g, {ao: 0.62});
  b.ball(x - 2.2 * s, 8 * s, z - 0.7 * s, 2.5 * s, g, {ao: 0.62});
  b.ball(x + 0.3 * s, 11.6 * s, z - 0.3 * s, 2.3 * s, g, {ao: 0.75});
};

export const pine = (b, x, z, s = 1) => {
  b.cyl(x, 0, z, 0.4 * s, 0.5 * s, 3 * s, '#6b482c', {seg: 6});
  for (let i = 0; i < 4; i++) b.cyl(x, (2.4 + i * 2.5) * s, z, 0.2 * s, (3.4 - i * 0.7) * s, 3.6 * s, i % 2 ? '#3a7d4a' : '#347345', {seg: 8, ao: 0.6});
};

export const bush = (b, x, z, r, color = '#4c9447') => {
  b.ball(x, 0.6, z, 1.1, color, {ao: 0.6});
  b.ball(x + 0.9, 0.45, z + 0.1, 0.8, color, {ao: 0.6});
  for (let i = 0; i < 4; i++) b.box(x + (r() - 0.3) * 1.8, 1 + r() * 0.5, z + 0.6 + r() * 0.3, 0.24, 0.24, 0.24, ['#ff6b8b', '#ffd75e', '#ffffff'][i % 3], {ao: 1});
};

const windowUnit = (b, x, y, z, w, h, shutter) => {
  b.box(x, y - 0.2, z + 0.06, w + 0.6, h + 0.5, 0.2, WHITE, {ao: 1});
  b.box(x, y, z + 0.14, w, h, 0.14, '#fff', {mat: 'glow', ao: 1});
  b.box(x, y, z + 0.22, 0.14, h, 0.1, WHITE, {ao: 1});
  b.box(x, y + h / 2 - 0.07, z + 0.22, w, 0.14, 0.1, WHITE, {ao: 1});
  b.box(x, y - 0.45, z + 0.3, w + 0.9, 0.25, 0.6, WHITE, {ao: 1});
  if (shutter) for (const s of [-1, 1]) {
    b.box(x + s * (w / 2 + 0.8), y - 0.1, z + 0.12, 0.9, h + 0.2, 0.2, shutter, {ao: 1});
    for (let i = 1; i < 5; i++) b.box(x + s * (w / 2 + 0.8), y + (h * i) / 5, z + 0.2, 0.7, 0.1, 0.1, '#2a2a30', {ao: 1});
  }
};

// Two-storey house whose front faces +z. (x, z) = centre of the front wall.
const house = (b, x, z, i, r) => {
  const wall = WALLS[i % WALLS.length];
  const roof = ROOFS[i % ROOFS.length];
  const w = 19;
  const d = 17;
  const h = 15;
  const cz = z - d / 2;
  b.box(x, 0, cz, w + 0.6, 0.8, d + 0.6, '#9a958c');
  b.box(x, 0.8, cz, w, h - 0.8, d, wall, {ao: 0.78});
  const line = new THREE.Color(wall).multiplyScalar(0.84).getHex();
  for (let y = 1.7; y < h; y += 0.95) b.box(x, y, z + 0.02, w + 0.04, 0.09, 0.1, line, {ao: 1});
  for (const s of [-1, 1]) b.box(x + (s * w) / 2, 0.8, z, 0.55, h - 0.8, 0.55, WHITE, {ao: 0.85});
  b.box(x, 7.7, z + 0.05, w, 0.4, 0.2, WHITE, {ao: 1});
  // roof + front dormer
  b.gable(x, h, cz, w + 2.4, 7, d + 3, roof);
  b.box(x, h - 0.35, z + 1.4, w + 2.6, 0.5, 0.3, WHITE, {ao: 1});
  for (let k = 1; k < 7; k++) b.box(x, h + k * 0.98 - 0.12, z + 1.5 - k * 1.42, w + 2.4, 0.16, 0.2, new THREE.Color(roof).multiplyScalar(0.8).getHex(), {ao: 1});
  b.box(x + 4.5, h, z - 1.2, 5, 4.4, 5, wall);
  b.gable(x + 4.5, h + 4.4, z - 1.2, 6.4, 2.2, 6, roof, {ry: Math.PI / 2});
  windowUnit(b, x + 4.5, h + 1.1, z + 1.32, 2.4, 2.4);
  b.box(x - 5.5, h + 2, cz - 1, 2, 7.5, 2, '#a5584a');
  b.box(x - 5.5, h + 9.4, cz - 1, 2.5, 0.5, 2.5, '#d8d2c6');
  // porch
  b.box(x - 3.5, 0, z + 2.6, 11, 0.8, 5.2, '#b98f63');
  for (let k = 0; k < 8; k++) b.box(x - 8.3 + k * 1.37, 0.8, z + 2.6, 0.05, 0.03, 5.2, '#7f5c3a', {ao: 1});
  b.box(x - 3.5, 0, z + 5.8, 4, 0.4, 1.4, '#a8a39a');
  b.gable(x - 3.5, 8, z + 2.7, 12, 2, 6.4, roof);
  b.box(x - 3.5, 7.7, z + 5.3, 11.4, 0.45, 0.4, WHITE, {ao: 1});
  for (const px of [-8.6, -5.6, -1.4, 1.6]) b.box(x + px, 0.8, z + 5, 0.45, 7, 0.45, WHITE, {ao: 0.85});
  for (const s of [-1, 1]) {
    b.box(x - 3.5 + s * 3.6, 2.7, z + 5, 3, 0.2, 0.25, WHITE, {ao: 1});
    for (let k = 0; k < 5; k++) b.box(x - 3.5 + s * 3.6 - 1.2 + k * 0.6, 0.8, z + 5, 0.14, 2, 0.14, WHITE, {ao: 1});
  }
  // door, lamp, windows
  b.box(x - 3.5, 0.8, z + 0.1, 4, 6.4, 0.3, WHITE, {ao: 1});
  b.box(x - 3.5, 0.8, z + 0.25, 3.2, 5.9, 0.3, roof, {ao: 0.85});
  for (const s of [-1, 1]) for (const yy of [1.5, 4.1]) b.box(x - 3.5 + s * 0.72, yy, z + 0.42, 1, 1.9, 0.1, new THREE.Color(roof).multiplyScalar(1.5).getHex(), {ao: 1});
  b.ball(x - 2.3, 3.8, z + 0.55, 0.16, '#ffd668', {ao: 1});
  b.box(x - 0.9, 5.4, z + 0.3, 0.4, 0.8, 0.4, '#ffe9ac', {mat: 'neon', ao: 1});
  windowUnit(b, x + 5.6, 2.6, z, 3.6, 3.6, roof);
  for (const wx of [-6, -1, 5.6]) windowUnit(b, x + wx, 9.6, z, 2.4, 3.2, roof);
  for (const s of [-1, 1]) for (const wy of [3, 9.6]) b.box(x + s * (w / 2 + 0.08), wy, cz, 0.12, 3, 3, '#fff', {mat: 'glow', ao: 1});
  // garden
  b.box(x - 3.5, 0.02, z + 11, 3.4, 0.08, 10, '#cfc8ba', {ao: 1, mat: 'flat'});
  for (const bx of [3.4, 5.8, 8.2]) bush(b, x + bx, z + 1.7, r);
  const fz = z + 15.2;
  for (let k = 0; k <= 26; k++) {
    const fx = x - 15 + k * 1.15;
    if (Math.abs(fx - (x - 3.5)) < 2.2 || (fx > x + 10.2 && fx < x + 15.8)) continue;
    b.box(fx, 0, fz, 0.55, 2.3, 0.18, WHITE, {ao: 0.85});
    b.box(fx, 2.3, fz, 0.38, 0.3, 0.18, WHITE, {ao: 1});
    b.box(fx, 1.4, fz - 0.12, 1.15, 0.24, 0.12, WHITE, {ao: 1});
  }
  b.box(x + 13, 0.02, z + 6, 5, 0.08, 22, '#b9b4aa', {ao: 1, mat: 'flat'});
  b.box(x - 0.2, 0, z + 16.2, 0.3, 2.4, 0.3, '#7a5334');
  b.box(x - 0.2, 2.4, z + 16.2, 0.8, 0.8, 1.3, roof, {ao: 1});
  b.box(x + 0.28, 3, z + 16.4, 0.1, 0.7, 0.25, '#e8413c', {ao: 1});
  tree(b, x - 13, z + 6 + r() * 4, 0.9 + r() * 0.25, r);
};

const car = (b, x, z, color) => {
  b.box(x, 0.8, z, 9.4, 1.6, 4.3, color, {ao: 0.8});
  b.box(x - 0.3, 2.4, z, 5.4, 1.6, 3.9, '#fff', {mat: 'glow', ao: 1});
  b.box(x - 0.3, 3.95, z, 5, 0.3, 4, color, {ao: 1});
  for (const px of [-3, -0.3, 2.4]) for (const s of [-1, 1]) b.box(x + px, 2.4, z + s * 1.95, 0.35, 1.6, 0.14, color, {ao: 1});
  for (const wx of [-3, 3]) for (const s of [-1, 1]) {
    b.cyl(x + wx, 0.4, z + s * 2.1, 0.95, 0.95, 0.6, '#1f1f24', {rx: Math.PI / 2, seg: 14, ao: 1});
    b.cyl(x + wx, 0.4, z + s * 2.18, 0.5, 0.5, 0.6, '#cfd3da', {rx: Math.PI / 2, seg: 10, ao: 1});
  }
  for (const s of [-1, 1]) {
    b.box(x + 4.7, 1.4, z + s * 1.5, 0.12, 0.5, 0.8, '#fff6cf', {mat: 'neon', ao: 1});
    b.box(x - 4.7, 1.4, z + s * 1.5, 0.12, 0.5, 0.8, '#e23b3b', {ao: 1});
  }
  b.box(x, 0.65, z, 9.8, 0.4, 4.4, '#3a3c44', {ao: 1});
};

const lamp = (b, x, z, dir) => {
  b.cyl(x, 0, z, 0.3, 0.45, 1, '#3a3f48');
  b.cyl(x, 0.8, z, 0.16, 0.2, 11, '#3a3f48', {seg: 8});
  b.box(x, 11.6, z + dir * 1.3, 0.25, 0.25, 3, '#3a3f48', {ao: 1});
  b.box(x, 11.2, z + dir * 2.6, 0.9, 0.4, 1.4, '#3a3f48', {ao: 1});
  b.box(x, 11.05, z + dir * 2.6, 0.7, 0.16, 1.1, '#ffeeb8', {mat: 'neon', ao: 1});
};

const bench = (b, x, z) => {
  for (let i = 0; i < 3; i++) b.box(x, 1.4, z - 0.5 + i * 0.5, 5, 0.18, 0.42, '#b3763f', {ao: 1});
  for (let i = 0; i < 3; i++) b.box(x, 1.8 + i * 0.6, z - 0.9 - i * 0.07, 5, 0.45, 0.16, '#b3763f', {ao: 1});
  for (const s of [-1, 1]) b.box(x + s * 2, 0, z, 0.3, 1.4, 1.5, '#34373f');
};

const townHall = (b, z, group) => {
  const c = '#eee6d3';
  b.box(0, 0, z - 13, 56, 1.8, 30, '#c9c2b2');
  for (let i = 0; i < 4; i++) b.box(0, 0, z + 3 + i * 1.3, 26, 1.8 - i * 0.45, 1.4, '#d8d1c1', {ao: 1});
  b.box(0, 1.8, z - 14, 50, 19, 24, c, {ao: 0.75});
  b.box(0, 20.8, z - 14, 53, 1.4, 27, WHITE, {ao: 1});
  for (let i = 0; i < 6; i++) {
    const x = -11 + i * 4.4;
    b.cyl(x, 1.8, z + 0.6, 0.85, 1, 16, WHITE, {seg: 14, ao: 0.75});
    b.box(x, 1.8, z + 0.6, 2.4, 0.7, 2.4, WHITE, {ao: 1});
    b.box(x, 17.4, z + 0.6, 2.4, 0.7, 2.4, WHITE, {ao: 1});
  }
  b.box(0, 18.1, z - 0.2, 27, 2.8, 5, c, {ao: 1});
  b.gable(0, 20.9, z - 1.4, 7, 6, 29, '#d9cfb8', {ry: Math.PI / 2});
  b.box(0, 22, z - 14, 12, 9, 12, c);
  b.box(0, 31, z - 14, 13.4, 0.9, 13.4, WHITE, {ao: 1});
  b.cyl(0, 31.9, z - 14, 4.4, 4.8, 5, WHITE, {seg: 16});
  b.ball(0, 37, z - 14, 4.9, '#c9973a', {detail: 2, sy: 0.9});
  b.cyl(0, 41, z - 14, 0.1, 0.2, 7, '#c9973a', {seg: 6});
  b.cyl(0, 24, z - 8.1, 2.9, 2.9, 0.5, WHITE, {rx: Math.PI / 2, seg: 24, ao: 1});
  b.box(0, 26.4, z - 7.7, 0.25, 1.9, 0.12, '#22222a', {ao: 1});
  b.box(0.7, 26.3, z - 7.7, 1.6, 0.25, 0.12, '#22222a', {ao: 1});
  b.box(0, 1.8, z - 1.8, 6, 9.4, 0.4, '#5d3a26', {ao: 0.8});
  b.box(0, 1.8, z - 1.55, 0.15, 9.2, 0.1, '#2f1c11', {ao: 1});
  for (const s of [-1, 1]) {
    b.ball(s * 0.6, 6, z - 1.4, 0.22, '#ffd668', {ao: 1});
    for (const x of [16, 21]) for (const y of [4, 12.6]) windowUnit(b, s * x, y, z - 2, 2.6, 5);
    tree(b, s * 33, z + 8, 1.1, () => 0.3);
    b.cyl(s * 16, 0, z + 12, 1.8, 1.4, 1.8, '#c9c2b2', {seg: 10});
    bush(b, s * 16, z + 12, () => 0.5);
    b.cyl(s * 21, 0, z + 9, 0.15, 0.2, 18, '#d8dde4', {seg: 6});
    b.box(s * 21 + 2.4, 13.6, z + 9, 4.6, 3.2, 0.1, s < 0 ? '#7a49c9' : '#e6b23c', {ao: 1});
  }
  const sign = signMesh('TOWN HALL', 14, 2, '#eee6d3', '#5a4526');
  sign.position.set(0, 19.5, z + 2.36);
  group.add(sign);
  // plaza + fountain
  b.box(0, 0.02, z + 22, 62, 0.1, 34, '#cbbfa8', {ao: 1, mat: 'flat'});
  for (let i = -5; i <= 5; i++) b.box(i * 5.5, 0.12, z + 22, 0.14, 0.02, 34, '#a99c84', {ao: 1, mat: 'flat'});
  for (let i = -2; i <= 3; i++) b.box(0, 0.12, z + 20 + i * 5.5, 62, 0.02, 0.14, '#a99c84', {ao: 1, mat: 'flat'});
};

const school = (b, x, z, group) => {
  const brick = '#c4614a';
  b.box(x, 0, z - 11, 54, 15, 22, brick, {ao: 0.75});
  for (let y = 1; y < 15; y += 1) b.box(x, y, z + 0.02, 54, 0.07, 0.06, '#a34c39', {ao: 1});
  b.box(x, 15, z - 11, 55.4, 1, 23.4, WHITE, {ao: 1});
  b.box(x, 0, z - 1, 13, 20, 6, '#d9765c', {ao: 0.8});
  b.box(x, 20, z - 1, 14, 0.9, 7, WHITE, {ao: 1});
  b.box(x, 0, z + 2.1, 7, 8.2, 0.3, WHITE, {ao: 1});
  for (const s of [-1, 1]) {
    b.box(x + s * 1.6, 0.4, z + 2.3, 3, 7.4, 0.2, '#fff', {mat: 'glow', ao: 1});
    b.box(x + s * 1.6, 3.2, z + 2.44, 3, 0.4, 0.14, '#d9a93c', {ao: 1});
    for (const wx of [10, 15.4, 20.8, 25]) for (const wy of [2.4, 9]) windowUnit(b, x + s * wx, wy, z, 3.4, 3.8);
    tree(b, x + s * 31, z + 8, 1.05, () => 0.6);
  }
  b.box(x, 8.7, z + 3, 10, 0.5, 3.4, WHITE, {ao: 1});
  const sign = signMesh('TOWN SCHOOL', 11, 2, '#2f4e86', '#ffffff');
  sign.position.set(x, 11.3, z + 2.06);
  group.add(sign);
  b.box(x, 0.02, z + 14, 12, 0.08, 24, '#cfc8ba', {ao: 1, mat: 'flat'});
  b.cyl(x + 12, 0, z + 12, 0.16, 0.22, 19, '#d8dde4', {seg: 6});
  b.box(x + 14.4, 15, z + 12, 4.6, 3, 0.1, '#3f7fd9', {ao: 1});
  b.box(x - 17, 1.3, z + 15, 11, 3.6, 4, '#f2b632');
  b.box(x - 17, 4.9, z + 15, 11, 1.7, 3.9, '#fff', {mat: 'glow', ao: 1});
  b.box(x - 17, 6.6, z + 15, 11.2, 0.5, 4.1, '#f2b632', {ao: 1});
  for (const wx of [-3.4, 3.4]) b.cyl(x - 17 + wx, 0.4, z + 16.9, 1.1, 1.1, 0.6, '#1f1f24', {rx: Math.PI / 2, seg: 14, ao: 1});
};

const park = (b, x, z, r) => {
  b.cyl(x + 15, 0.03, z - 18, 13, 13, 0.1, '#d9c79a', {seg: 28, ao: 1, mat: 'flat'});
  b.cyl(x + 15, 0.1, z - 18, 11.5, 11.5, 0.1, '#54aee0', {seg: 28, ao: 1, mat: 'flat'});
  b.box(x, 0.03, z, 60, 0.08, 5, '#d9c79a', {ao: 1, mat: 'flat'});
  bench(b, x - 6, z - 5);
  bench(b, x + 9, z - 5);
  // playground
  const px = x - 16;
  const pz = z - 16;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.box(px + sx * 2.5, 0, pz + sz * 2.5, 0.5, 11, 0.5, '#3f7fd9');
  b.box(px, 5, pz, 5.6, 0.5, 5.6, '#f2b632', {ao: 1});
  b.gable(px, 11, pz, 6.6, 3, 6.6, '#e0523f');
  b.box(px + 6, 2.3, pz, 9, 0.4, 2.6, '#e0523f', {rz: -0.58, ao: 1});
  for (const s of [-1, 1]) b.box(px + 6, 2.7, pz + s * 1.3, 9, 0.8, 0.2, '#f2b632', {rz: -0.58, ao: 1});
  for (let i = 0; i < 6; i++) b.box(px, 0.5 + i * 0.8, pz + 2.9, 2, 0.2, 0.2, '#79bf6a', {ao: 1});
  for (let i = 0; i < 16; i++) {
    const a = r() * 6.28;
    const d = 26 + r() * 14;
    const tx = x + Math.cos(a) * d;
    const tz = z - 16 + Math.sin(a) * d * 0.75;
    if (tz > z - 4 && tz < z + 22) continue;
    (i % 3 ? tree : pine)(b, tx, tz, 0.9 + r() * 0.5, r);
  }
};

export const LOCATIONS = {
  street: {origin: [-52, 0, -16.5], outdoor: true},
  house: {origin: [-73.5, 0, -18.5], outdoor: true},
  townhall: {origin: [0, 0, -88], outdoor: true},
  school: {origin: [155, 0, -32], outdoor: true},
  park: {origin: [-190, 0, -24], outdoor: true},
  crosswalk: {origin: [17, 0, -14.6], outdoor: true}, // pavement in front of the stripes; the road starts at z = 2.6
};

export const buildTown = (materials) => {
  const b = new Builder();
  const group = new THREE.Group();
  const r = rng(42);
  const flat = {ao: 1, mat: 'flat'};
  // ground: a gentle patchwork reads better than a single green
  b.box(0, -1, 0, 900, 0.98, 700, '#6fb653', flat);
  for (let i = 0; i < 420; i++) b.box((r() - 0.5) * 520, -0.02, (r() - 0.5) * 330 - 40, 4 + r() * 10, 0.03, 4 + r() * 10, r() > 0.5 ? '#76bf59' : '#67ad4d', flat);
  for (let i = 0; i < 700; i++) {
    const x = (r() - 0.5) * 420;
    const z = -21 - r() * 40;
    if (Math.abs(x) < 34 || Math.abs(x - 155) < 30 || x < -150) continue;
    b.box(x, 0, z, 0.12, 0.5 + r() * 0.4, 0.12, '#8ccf64', {rz: (r() - 0.5) * 0.7, mat: 'flat'});
  }
  // main street (along x) and avenue to the town hall (along -z)
  b.box(0, 0, 0, 560, 0.05, 24, '#4b4e57', flat);
  b.box(0, 0, -40, 22, 0.052, 60, '#4b4e57', flat);
  for (let x = -276; x < 276; x += 9) if (Math.abs(x) > 14) b.box(x, 0.05, 0, 4.6, 0.02, 0.5, '#f4c84c', flat);
  for (let z = -64; z < -18; z += 9) b.box(0, 0.06, z, 0.5, 0.02, 4.6, '#f4c84c', flat);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 7; i++) b.box(s * 17, 0.055, -9 + i * 3, 5, 0.02, 1.5, '#f0efe9', flat);
    for (const side of [-1, 1]) {
      if (side < 0) b.box(s * 146, 0, side * 16, 268, 0.4, 8, '#c9c5bb', flat);
      else if (s > 0) b.box(0, 0, 16, 560, 0.4, 8, '#c9c5bb', flat);
    }
    b.box(s * 14, 0, -46, 6, 0.4, 52, '#c9c5bb', flat);
  }
  for (let x = -276; x < 276; x += 4) for (const z of [-16, 16]) if (z > 0 || Math.abs(x) > 14) b.box(x, 0.4, z, 0.12, 0.015, 8, '#a29d91', flat);
  for (const z of [-12.1, 12.1]) for (const s of [-1, 1]) b.box(s * 146, 0, z, 268, 0.46, 0.5, '#e2dfd6', flat);

  let i = 0;
  for (const s of [-1, 1]) for (let k = 0; k < 3; k++) house(b, s * (34 + k * 36), -36.5, i++, r);
  // south side: mirrored row, seen in reverse shots and from the air
  const south = new Builder();
  for (let k = 0; k < 8; k++) house(south, -140 + k * 40, -36.5, i++ + 1, r);
  const sg = south.build(materials);
  sg.rotation.y = Math.PI;
  group.add(sg);
  // back rows fill the skyline
  const back = new Builder();
  for (let k = 0; k < 9; k++) if (Math.abs(-168 + k * 42) > 40) house(back, -168 + k * 42, -96, i++ + 2, r);
  group.add(back.build(materials));

  townHall(b, -110, group);
  school(b, 155, -52, group);
  park(b, -190, -24, r);

  for (let x = -260; x <= 260; x += 40) {
    if (Math.abs(x) > 14) lamp(b, x + 0.5, -13.4, 1);
    lamp(b, x + 20, 13.4, -1);
  }
  car(b, -20, -9.4, '#d94a45');
  car(b, -92, -9.4, '#4a86d9');
  car(b, 60, 9.4, '#f0c23e');
  car(b, 112, -9.4, '#58b368');
  car(b, -130, 9.4, '#9b62d6');
  for (const x of [-38, 42]) {
    b.cyl(x, 0.4, -13.6, 0.45, 0.5, 1.7, '#e0402f', {seg: 10});
    b.ball(x, 2.1, -13.6, 0.5, '#e0402f', {ao: 1});
    b.cyl(x, 1.2, -13.6, 0.22, 0.22, 1.5, '#f2c14a', {rz: Math.PI / 2, seg: 8, ao: 1});
  }
  bench(b, -60, -19.2);
  for (let k = 0; k < 90; k++) {
    const x = (r() - 0.5) * 540;
    const z = -128 - r() * 90;
    if (Math.abs(x) < 44 && z > -150) continue;
    (r() > 0.45 ? pine : tree)(b, x, z, 1 + r() * 0.8, r);
  }
  for (let k = 0; k < 14; k++) b.ball(-420 + k * 65, -20, -270 - r() * 60, 60 + r() * 34, k % 2 ? '#7fae86' : '#8dbb8f', {detail: 2, sy: 0.75, mat: 'flat', ao: 0.8});
  group.add(b.build(materials));

  // fountain water and lamp glow need no extra work, but the clouds drift
  const cb = new Builder();
  for (let k = 0; k < 16; k++) {
    const x = (r() - 0.5) * 620;
    const y = 95 + r() * 50;
    const z = -150 - r() * 190;
    for (let j = 0; j < 4; j++) cb.box(x + (j - 1.5) * 11, y + r() * 4, z + r() * 6, 15 + r() * 10, 6 + r() * 7, 12, '#ffffff', {mat: 'neon', ao: 0.86});
  }
  const clouds = cb.build(materials);
  group.add(clouds);
  group.userData.clouds = clouds;
  return group;
};
