// Reusable rooms. Actors stand around the origin and face +z, where the camera is.
import * as THREE from 'three';
import {Builder, rng, signMesh, textTexture} from './builder.js';

const W = 30;
const H = 17;
const BACK = -11;
const FRONT = 26;

const shell = (b, wall, floor, o = {}) => {
  const d = FRONT - BACK;
  const cz = (FRONT + BACK) / 2;
  const f = {mat: 'flat'};
  b.box(0, -0.5, cz, W, 0.5, d, floor, {...f, ao: 1});
  const dark = new THREE.Color(floor).multiplyScalar(0.8).getHex();
  if (o.tiles) {
    for (let x = -W / 2; x <= W / 2; x += 3) b.box(x, 0, cz, 0.08, 0.012, d, dark, {...f, ao: 1});
    for (let z = BACK; z <= FRONT; z += 3) b.box(0, 0, z, W, 0.012, 0.08, dark, {...f, ao: 1});
  } else for (let x = -W / 2; x <= W / 2; x += 1.5) b.box(x, 0, cz, 0.06, 0.012, d, dark, {...f, ao: 1});
  b.box(0, 0, BACK - 0.5, W, H, 1, wall, {...f, ao: 0.8});
  for (const s of [-1, 1]) b.box(s * (W / 2 + 0.5), 0, cz, 1, H, d, new THREE.Color(wall).multiplyScalar(0.9).getHex(), {...f, ao: 0.8});
  b.box(0, H, cz, W, 0.5, d, o.ceiling || '#e9e4da', {...f, ao: 1});
  const trim = o.trim || '#f6f2ea';
  b.box(0, 0, BACK + 0.1, W, 0.8, 0.25, trim, {...f, ao: 1});
  b.box(0, H - 0.7, BACK + 0.15, W, 0.7, 0.35, trim, {...f, ao: 1});
  for (const s of [-1, 1]) b.box(s * (W / 2 - 0.1), 0, cz, 0.25, 0.8, d, trim, {...f, ao: 1});
};

const win = (b, x, y, w, h, curtain) => {
  const z = BACK + 0.1;
  b.box(x, y - 0.3, z, w + 0.8, h + 0.6, 0.3, '#f6f2ea', {ao: 1});
  b.box(x, y, z + 0.12, w, h, 0.2, '#fff', {mat: 'sky', ao: 1});
  b.box(x, y, z + 0.25, 0.2, h, 0.15, '#f6f2ea', {ao: 1});
  b.box(x, y + h / 2, z + 0.25, w, 0.2, 0.15, '#f6f2ea', {ao: 1});
  if (curtain) {
    b.cyl(x, y + h + 0.7, z + 0.7, 0.1, 0.1, w + 4, '#8a6a3e', {rz: Math.PI / 2, seg: 8, ao: 1});
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) b.box(x + s * (w / 2 + 1.2 - i * 0.55), y - 1.4, z + 0.55 + (i % 2) * 0.2, 0.6, h + 2.2, 0.3, curtain, {ao: 0.85});
  }
};

const lampStand = (b, x, z) => {
  b.cyl(x, 0, z, 0.9, 1, 0.25, '#4a3a2c');
  b.cyl(x, 0.2, z, 0.1, 0.1, 6.6, '#4a3a2c', {seg: 8});
  b.cyl(x, 6.4, z, 0.8, 1.35, 1.7, '#ffe3a3', {mat: 'neon', seg: 14, ao: 0.8});
};

const picture = (b, x, y, w, h, c1, c2) => {
  b.box(x, y, BACK + 0.12, w, h, 0.25, '#6b4a2f', {ao: 1});
  b.box(x, y + 0.25, BACK + 0.26, w - 0.5, h - 0.5, 0.06, c1, {ao: 0.6});
  b.box(x, y + 0.25, BACK + 0.3, w - 0.5, (h - 0.5) * 0.4, 0.06, c2, {ao: 1});
};

const shelf = (b, x, z, w, h, r) => {
  b.box(x, 0, z, w, h, 0.3, '#7d5a3a');
  for (const s of [-1, 1]) b.box(x + (s * w) / 2, 0, z + 0.8, 0.3, h, 1.8, '#8a6442');
  for (let y = 0; y <= h; y += 2.6) {
    b.box(x, y, z + 0.8, w, 0.25, 1.8, '#8a6442', {ao: 1});
    if (y + 2 < h) for (let q = -w / 2 + 0.5; q < w / 2 - 0.4; q += 0.48) if (r() > 0.16) b.box(x + q, y + 0.25, z + 0.8, 0.38, 1.3 + r() * 0.7, 1.2, ['#c4473f', '#3f78c4', '#e0b13c', '#4f9e5b', '#8a56b8', '#e8e0cf'][Math.floor(r() * 6)], {ao: 1});
  }
};

const livingroom = (b, g, r) => {
  shell(b, '#e2b98a', '#a9713f');
  win(b, -6.5, 5, 6, 6, '#b5483f');
  picture(b, 3.4, 7, 4.4, 3.2, '#7cc4e8', '#6fae5a');
  picture(b, 7.8, 8, 2.6, 3, '#f2c98a', '#c45f4a');
  b.box(0, 0.01, 1, 17, 0.08, 11, '#8f3f4d', {ao: 1, mat: 'flat'});
  b.box(0, 0.05, 1, 15.6, 0.08, 9.6, '#dcb98c', {ao: 1, mat: 'flat'});
  // sofa
  b.box(0, 0.3, -6.6, 11, 1.4, 3.6, '#4a7fb0');
  b.box(0, 0.3, -8.3, 11, 4.4, 1.2, '#4376a5');
  for (const s of [-1, 1]) {
    b.box(s * 5.7, 0.3, -6.7, 1.2, 2.8, 4, '#4376a5');
    b.box(s * 2.6, 1.7, -6.5, 4.9, 0.6, 3.2, '#5a90c2');
    b.box(s * 3.9, 2.3, -7.3, 1.9, 1.8, 0.7, '#f0bb4a', {rx: -0.25, ao: 1});
  }
  lampStand(b, 9, -8);
  shelf(b, 11.8, -10.6, 5, 10.6, r);
  b.box(-11.8, 0, -8.8, 5, 3, 3, '#7d5a3a');
  b.box(-11.8, 3.2, -9, 4.6, 3, 0.4, '#17181d', {ao: 1});
  b.cyl(-8, 0, -9.2, 0.9, 0.7, 1.6, '#d9d3c5');
  for (let i = 0; i < 7; i++) b.box(-8 + Math.cos(i) * 0.6, 1.5, -9.2 + Math.sin(i) * 0.5, 0.35, 3 + r() * 1.5, 0.12, '#4d9b4f', {rz: Math.cos(i) * 0.4, ry: i});
  b.box(-14.6, 0, 4, 0.4, 9, 5, '#f6f2ea');
  b.box(-14.4, 0, 4, 0.4, 8.4, 4, '#8a4f32');
};

const bedroom = (b, g, r) => {
  shell(b, '#8fa9d6', '#b98554');
  win(b, 5.6, 5, 5.4, 6, '#f0d27a');
  b.box(0, 0.01, 2, 13, 0.08, 9, '#5b6fb8', {ao: 1, mat: 'flat'});
  b.box(0, 0.05, 2, 11.8, 0.08, 7.8, '#7f93d8', {ao: 1, mat: 'flat'});
  b.box(-7.5, 0, -6, 7, 1.6, 10, '#8a6442');
  b.box(-7.5, 0, -10.6, 7.4, 5, 0.6, '#7d5a3a');
  b.box(-7.5, 1.6, -5.8, 6.6, 1, 9.4, '#f4f1ea', {ao: 1});
  b.box(-7.5, 2.4, -4, 6.9, 0.5, 6.6, '#d9594c', {ao: 1});
  b.box(-7.5, 2.6, -9, 4.4, 0.8, 2, '#ffffff', {ao: 1});
  b.box(-2.6, 0, -9.4, 2.4, 2.6, 2.4, '#8a6442');
  b.cyl(-2.6, 2.6, -9.4, 0.5, 0.7, 1, '#e0a63c');
  b.cyl(-2.6, 3.6, -9.4, 0.55, 1, 1.2, '#ffe3a3', {mat: 'neon', ao: 0.8});
  b.box(6, 3, -8.8, 7, 0.4, 3.6, '#8a6442', {ao: 1});
  for (const sx of [-1, 1]) b.box(6 + sx * 3.2, 0, -8.8, 0.4, 3, 3.2, '#7d5a3a');
  shelf(b, 12, -10.6, 4.4, 10.6, r);
  picture(b, -7.5, 8, 3.4, 4, '#22264a', '#e0523f');
  picture(b, -2.6, 8.6, 2.6, 3, '#f0bb4a', '#e0823f');
  for (let i = 0; i < 9; i++) b.ball(-12 + i * 3, H - 1.6 - Math.sin((i / 8) * Math.PI) * 1.1, BACK + 0.8, 0.2, ['#ffd75e', '#ff8b7a', '#8be0ff'][i % 3], {mat: 'neon', ao: 1});
  b.ball(4, 1, 3.4, 1, '#e0523f', {detail: 2});
};

const desk = (b, x, z, top = '#c98f55') => {
  b.box(x, 2.6, z, 4, 0.3, 2.4, top, {ao: 1});
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.box(x + sx * 1.8, 0, z + sz * 1, 0.2, 2.6, 0.2, '#6c7480', {ao: 1});
  b.box(x + 0.6, 2.9, z, 1.1, 0.12, 0.8, '#f6f2ea', {ao: 1});
};
const chair = (b, x, z, c = '#3f78c4') => {
  b.box(x, 1.4, z, 1.9, 0.25, 1.8, c, {ao: 1});
  b.box(x, 2, z - 0.9, 1.9, 1.9, 0.22, c, {ao: 1});
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.box(x + sx * 0.8, 0, z + sz * 0.75, 0.16, 1.4, 0.16, '#6c7480', {ao: 1});
};

const classroom = (b, g, r) => {
  shell(b, '#f1e3ba', '#c5a06c', {tiles: true});
  b.box(0, 4, BACK + 0.15, 15.6, 7.4, 0.3, '#8a5f39', {ao: 1});
  const board = new THREE.Mesh(new THREE.PlaneGeometry(15, 6.8), new THREE.MeshLambertMaterial({map: textTexture(1024, 464, (c) => {
    c.fillStyle = '#2f6048';
    c.fillRect(0, 0, 1024, 464);
    c.fillStyle = 'rgba(255,255,255,.05)';
    for (let i = 0; i < 30; i++) c.fillRect(r() * 1000, r() * 440, 200, 14);
    c.fillStyle = '#f2f5ec';
    c.font = '76px "Lilita One", sans-serif';
    c.fillText('BE KIND TODAY', 240, 120);
    ['#ff6257', '#ffd34f', '#68d673', '#5fb0ff', '#c98bff'].forEach((k, i) => {
      c.fillStyle = k;
      c.beginPath();
      c.arc(180 + i * 166, 270, 56, 0, 7);
      c.fill();
    });
  })}));
  board.position.set(0, 7.7, BACK + 0.34);
  g.add(board);
  win(b, -12, 5, 3.4, 6);
  win(b, 12, 5, 3.4, 6);
  for (const x of [-9.5, 9.5]) for (const z of [-5, 0.5, 6]) {
    desk(b, x, z + 1.9);
    chair(b, x, z, z ? '#3f78c4' : '#d9594c');
  }
  b.box(0, 13, BACK + 0.4, 2, 2, 0.2, '#ffffff', {ao: 1});
  b.box(0, 14, BACK + 0.55, 0.12, 0.8, 0.1, '#222', {ao: 1});
  for (let i = 0; i < 8; i++) b.box(-7 + i * 2, 12.1, BACK + 0.3, 1.5, 0.9, 0.1, ['#ff6257', '#ffd34f', '#68d673', '#5fb0ff'][i % 4], {ao: 1});
  for (const x of [-6, 6]) b.box(x, H - 0.4, 4, 2, 0.3, 9, '#fffbe8', {mat: 'neon', ao: 1});
};

const lab = (b, g, r) => {
  shell(b, '#4c5568', '#3b424f', {tiles: true, ceiling: '#2b303b', trim: '#2f3541'});
  for (let x = -13; x <= 13; x += 6.5) b.box(x, 0, BACK + 0.3, 0.7, H, 0.5, '#39404e');
  // the machine: a glass tank of glowing colour
  b.cyl(0, 0, -7, 4.6, 5, 1.6, '#2b303b', {seg: 24});
  b.cyl(0, 1.5, -7, 4.2, 4.2, 0.5, '#d9a93c', {seg: 24, ao: 1});
  b.cyl(0, 12.6, -7, 4.6, 4.2, 1.8, '#2b303b', {seg: 24});
  b.cyl(0, 14.3, -7, 1.2, 1.2, 3, '#6c7480');
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2 + 0.52; b.cyl(Math.cos(a) * 4.1, 2, -7 + Math.sin(a) * 4.1, 0.2, 0.2, 10.8, '#d9a93c', {seg: 8, ao: 1}); }
  for (const s of [-1, 1]) {
    for (const y of [3.4, 5.6, 11]) b.cyl(s * 9.4, y - 5.5, -8.8, 0.45, 0.45, 11, ['#8a93a3', '#b5653f', '#8a93a3'][Math.round(y) % 3], {rz: Math.PI / 2, seg: 10, ao: 1});
    b.box(s * 10.5, 0, -7.6, 5.6, 4.4, 3, '#5b667a');
    b.box(s * 10.5, 4.4, -8.2, 5.2, 3.6, 0.5, '#1a1e28', {ao: 1});
    b.box(s * 10.5, 4.8, -7.9, 4.6, 2.8, 0.1, s < 0 ? '#1f8a70' : '#274d9c', {mat: 'neon', ao: 0.5});
    for (let i = 0; i < 6; i++) {
      b.box(s * 10.5 - 1.8 + i * 0.7, 5 + r() * 0.3, -7.82, 0.4, 0.4 + r() * 1.7, 0.06, '#a6ffe4', {mat: 'neon', ao: 1});
      b.box(s * 10.5 - 1.8 + i * 0.7, 3.5, -6.05, 0.35, 0.35, 0.1, ['#ff6257', '#ffd34f', '#68d673'][i % 3], {mat: 'neon', ao: 1});
    }
    // tall filing cabinets
    for (let k = 0; k < 3; k++) {
      b.box(s * 13.4, 0, -2 + k * 3.4, 2.8, 8.4, 3, '#6a7487');
      for (let q = 0; q < 4; q++) {
        b.box(s * 11.96, 0.5 + q * 2, -2 + k * 3.4, 0.1, 1.7, 2.7, '#7c879b', {ao: 1});
        b.box(s * 11.86, 1.4 + q * 2, -2 + k * 3.4, 0.14, 0.2, 0.9, '#d8dde4', {ao: 1});
      }
    }
    b.box(s * 7, H - 0.4, 5, 0.7, 0.3, 12, '#cfe9ff', {mat: 'neon', ao: 1});
  }
  const glass = new THREE.Mesh(new THREE.CylinderGeometry(3.9, 3.9, 10.7, 28, 14), new THREE.MeshBasicMaterial({vertexColors: true}));
  const n = glass.geometry.attributes.position.count;
  glass.geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  glass.position.set(0, 7.3, -7);
  g.add(glass);
  const lever = new THREE.Group();
  lever.position.set(4.6, 3.1, -1.6);
  b.box(4.6, 0, -1.6, 1.8, 3.2, 1.8, '#d9a93c');
  for (let i = 0; i < 4; i++) b.box(4.6 - 0.66 + i * 0.44, 2.4, -0.68, 0.2, 0.7, 0.06, '#22242b', {rz: 0.5, ao: 1});
  const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 2.6, 8).translate(0, 1.3, 0), new THREE.MeshPhongMaterial({color: '#cfd3da'}));
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.42, 14, 10).translate(0, 2.7, 0), new THREE.MeshPhongMaterial({color: '#e8322e', emissive: '#5a0806'}));
  lever.add(stick, knob);
  g.add(lever);
  const c = new THREE.Color();
  g.userData.animate = (t, shot) => {
    const on = shot.fx?.includes('machine');
    const pos = glass.geometry.attributes.position;
    const col = glass.geometry.attributes.color;
    const speed = on ? 1.6 : 0.16;
    for (let i = 0; i < n; i++) {
      const a = Math.atan2(pos.getZ(i), pos.getX(i));
      const w = pos.getY(i) * 0.09 + t * speed + Math.sin(a * 2 + t * 1.4 + pos.getY(i) * 0.5) * 0.07;
      c.setHSL(((w % 1) + 1) % 1, 0.9, 0.5 + 0.12 * Math.sin(a * 3 - t * 2 + pos.getY(i)));
      col.setXYZ(i, c.r, c.g, c.b);
    }
    col.needsUpdate = true;
    const k = on ? Math.min(1, Math.max(0, (t - 0.55) / 0.35)) : 0;
    lever.rotation.x = -0.5 + k * k * (3 - 2 * k) * 1.5;
  };
};

const hospital = (b, g) => {
  shell(b, '#cfe6ea', '#dfe5e6', {tiles: true});
  b.box(0, 5.4, BACK + 0.1, W, 0.7, 0.2, '#4fb3bf', {ao: 1, mat: 'flat'});
  win(b, 0, 7, 7, 5);
  for (const x of [-9.5, 9.5]) {
    b.box(x, 1.4, -6, 5, 0.7, 8.4, '#aab4bd', {ao: 1});
    b.box(x, 2.1, -6, 4.8, 0.8, 8.2, '#ffffff', {ao: 1});
    b.box(x, 2.6, -4.36, 5.06, 0.4, 5, '#7cc4d6', {ao: 1});
    b.box(x, 2.8, -9, 3.4, 0.6, 1.6, '#f4f7f8', {ao: 1});
    b.box(x, 1, -10.4, 5.2, 4, 0.4, '#8c98a3');
    for (const sx of [-1, 1]) for (const z of [-9.4, -2.6]) b.cyl(x + sx * 2.1, 0, z, 0.2, 0.2, 1.4, '#6c7480', {ao: 1});
    b.cyl(x + 3.4, 0, -8.6, 0.1, 0.1, 9, '#aab4bd', {seg: 6});
    b.box(x + 3.4, 7, -8.4, 1, 1.5, 0.3, '#bfe8f2', {ao: 1});
  }
  // birth scanner
  b.box(0, 0, -6, 6, 2.6, 3.4, '#e9eef0');
  b.box(0, 2.6, -6, 5.4, 0.5, 3, '#f7c9d6', {ao: 1});
  for (const s of [-1, 1]) b.box(s * 2.9, 2.6, -6, 0.35, 1, 3.2, '#a6d9e6', {ao: 1});
  b.box(0, 9.6, -6, 2.4, 0.8, 2.4, '#8c98a3', {ao: 1});
  b.box(0, 9.4, -6, 1.8, 0.25, 1.8, '#c9fff4', {mat: 'neon', ao: 1});
  b.cyl(0, 10.3, -6, 0.3, 0.3, 7, '#8c98a3', {ao: 1});
  const cross = signMesh('+', 2.4, 2.4, '#ffffff', '#e0402f');
  cross.position.set(8, 11, BACK + 0.3);
  g.add(cross);
  for (const x of [-7, 7]) b.box(x, H - 0.4, 4, 2, 0.3, 9, '#ffffff', {mat: 'neon', ao: 1});
};

const office = (b, g, r) => {
  shell(b, '#6d4a37', '#7d4f30', {trim: '#4c3123', ceiling: '#c9b698'});
  for (let x = -13.5; x <= 13.5; x += 4.5) b.box(x, 0.8, BACK + 0.15, 3.6, 5, 0.2, '#5a3b2b', {ao: 1, mat: 'flat'});
  win(b, 0, 6.6, 7, 7, '#4d2a63');
  shelf(b, -10.6, -10.6, 6, 13, r);
  shelf(b, 10.6, -10.6, 6, 13, r);
  b.box(0, 0.01, 1, 18, 0.08, 13, '#5d2540', {ao: 1, mat: 'flat'});
  b.box(0, 0.05, 1, 16.6, 0.08, 11.6, '#8a3a5c', {ao: 1, mat: 'flat'});
  b.box(0, 0, -5.4, 11, 3.2, 3.6, '#4a2c1c');
  b.box(0, 3.2, -5.4, 11.8, 0.4, 4.2, '#5d3825', {ao: 1});
  b.box(-3.6, 3.6, -5.4, 1.6, 0.3, 2, '#f6f2ea', {ao: 1});
  b.cyl(4, 3.6, -5.6, 0.2, 0.6, 1.6, '#d9a93c');
  b.cyl(4, 5, -5.6, 0.6, 1.2, 0.9, '#6fd08c', {mat: 'neon', ao: 0.8});
  b.box(0, 1.4, -8.4, 3.4, 6.6, 0.8, '#6e2233');
  lampStand(b, -7.4, -7);
};

const parcel = (b, x, y, z, s, r, ry = 0) => {
  const card = ['#c89455', '#b98347', '#d3a468'][Math.floor(r() * 3)];
  const tape = ['#e8d29a', '#d9594c', '#4f9ed0', '#5fb36a', '#e8d29a'][Math.floor(r() * 5)];
  b.box(x, y, z, s, s * 0.8, s, card, {ry, ao: 0.82});
  b.box(x, y, z, s * 0.24, s * 0.81, s * 1.02, tape, {ry, ao: 1});
};

const storeroom = (b, g, r) => {
  shell(b, '#6b5a78', '#8a6a4c', {ceiling: '#3b3346', trim: '#4a3d57'});
  const rack = (x, z, w, deep, along) => {
    for (let y = 0; y < 14; y += 3.3) {
      b.box(x, y + 0.2, z, along ? w : deep, 0.3, along ? deep : w, '#5d4030', {ao: 1});
      for (let q = -w / 2 + 1.1; q < w / 2 - 0.6; q += 2.1) {
        const s = 1.4 + r() * 0.5;
        if (r() > 0.1) parcel(b, x + (along ? q : 0), y + 0.5, z + (along ? 0 : q), s, r, (r() - 0.5) * 0.3);
      }
    }
    for (const e of [-1, 1]) b.box(x + (along ? (e * w) / 2 : 0), 0, z + (along ? 0 : (e * w) / 2), along ? 0.35 : deep, 14, along ? deep : 0.35, '#4c3325');
  };
  rack(-8.6, -9.4, 11, 2.2, true);
  rack(8.6, -9.4, 11, 2.2, true);
  rack(-13.6, 2, 18, 2.2, false);
  rack(13.6, 2, 18, 2.2, false);
  // glowing doorway at the back, packing table and hanging lamps
  b.box(0, 0, BACK + 0.2, 5, 9.4, 0.4, '#4c3325', {ao: 1});
  b.box(0, 0, BACK + 0.45, 4, 8.8, 0.2, '#ffe2a0', {mat: 'neon', ao: 0.7});
  b.box(0, 2.6, -6.4, 9, 0.4, 2.6, '#a9713f', {ao: 1});
  for (const x of [-4, 4]) b.box(x, 0, -6.4, 0.5, 2.6, 2.2, '#7d5a3a');
  parcel(b, -2.8, 3, -6.4, 1.5, r, 0.2);
  parcel(b, 2.7, 3, -6.4, 1.7, r, -0.2);
  for (const [x, z] of [[-6, 3], [6, 3], [0, -4]]) {
    b.cyl(x, 13, z, 0.06, 0.06, 4, '#2a2430', {seg: 6});
    b.cyl(x, 12.2, z, 0.3, 1.3, 0.9, '#c9973a', {seg: 14, ao: 1});
    b.ball(x, 12.2, z, 0.42, '#fff0c0', {mat: 'neon', ao: 1});
  }
};

// A bakery / corner shop: counter and shelves behind the actors, window on the side.
const shop = (b, g, r) => {
  shell(b, '#f0d6a8', '#b9764a', {tiles: true, trim: '#8a4f32'});
  b.box(0, 0, -6.2, 16, 3.3, 2.6, '#a9623a');
  b.box(0, 3.3, -6.2, 16.6, 0.35, 3.1, '#f6ead2', {ao: 1});
  for (let i = 0; i < 7; i++) b.box(-6.6 + i * 2.2, 0.6, -4.86, 1.7, 2.1, 0.1, i % 2 ? '#c98a5a' : '#d9a06c', {ao: 1});
  for (const y of [5.4, 8, 10.6]) {
    b.box(0, y, -10, 15, 0.3, 1.9, '#8a5a36', {ao: 1});
    for (let q = -6.8; q < 7; q += 1.35) { const k = r(); if (k > 0.12) { if (k > 0.55) b.ball(q, y + 0.62, -9.9, 0.55, ['#d9974e', '#c57f3a', '#e6b36a'][Math.floor(r() * 3)], {sy: 0.7, detail: 2, ao: 0.8}); else b.box(q, y + 0.3, -9.9, 0.95, 0.75, 1.2, ['#e8b56e', '#d08a45', '#f2d9a0'][Math.floor(r() * 3)], {ao: 0.8}); } }
  }
  b.box(5.2, 3.65, -6, 2.1, 1.3, 1.5, '#33404d', {ao: 1});
  b.box(5.2, 4.95, -6.1, 1.3, 0.8, 0.2, '#9fe0ff', {mat: 'neon', ao: 1});
  for (let i = 0; i < 3; i++) b.cyl(-5.4 + i * 1.5, 3.65, -6, 0.6, 0.5, 0.35, '#ffffff', {ao: 1});
  for (let i = 0; i < 3; i++) b.ball(-5.4 + i * 1.5, 4.3, -6, 0.5, ['#ff9ec0', '#8a5a36', '#ffe08a'][i], {sy: 0.6, detail: 2, ao: 0.9});
  const sign = signMesh('FRESH BREAD', 7, 1.7, '#8a3f2a', '#ffe9b8');
  sign.position.set(0, 13.6, BACK + 0.4);
  g.add(sign);
  win(b, -12, 5, 3.6, 6, '#c4473f');
  win(b, 12, 5, 3.6, 6, '#c4473f');
  for (const x of [-7, 7]) { b.cyl(x, 12.6, 1, 0.06, 0.06, 4.4, '#4a3a2c', {seg: 6}); b.cyl(x, 11.6, 1, 0.3, 1.4, 1, '#c4473f', {seg: 14, ao: 1}); b.ball(x, 11.6, 1, 0.45, '#fff0c0', {mat: 'neon', ao: 1}); }
};

const cafeteria = (b, g, r) => {
  shell(b, '#bfe0d2', '#d9d3c5', {tiles: true, trim: '#3f8f7a'});
  b.box(0, 0, -8.6, 18, 3.4, 2.6, '#e9eef0');
  b.box(0, 3.4, -8.6, 18.4, 0.3, 3, '#aab4bd', {ao: 1});
  b.box(0, 5.6, -7.6, 18, 0.14, 1.4, '#cfe9f5', {ao: 1});
  for (const x of [-8.6, 0, 8.6]) b.cyl(x, 3.6, -7.6, 0.1, 0.1, 2.1, '#8c98a3', {seg: 6});
  for (let i = 0; i < 8; i++) b.box(-7.6 + i * 2.15, 3.7, -8.6, 1.7, 0.4, 1.7, ['#e0823f', '#5fb36a', '#f2c94c', '#d9594c'][i % 4], {ao: 1});
  const sign = signMesh('TODAY: PIZZA', 9, 2.2, '#2f6048', '#ffffff');
  sign.position.set(0, 10.4, BACK + 0.35);
  g.add(sign);
  for (const x of [-9.6, 9.6]) for (const z of [-2, 5]) {
    b.box(x, 2.5, z, 7, 0.35, 2.8, '#f2b632', {ao: 1});
    b.box(x, 0, z, 0.8, 2.5, 1.4, '#6c7480');
    for (const s of [-1, 1]) { b.box(x, 1.4, z + s * 2.3, 6.4, 0.3, 1.1, '#3f78c4', {ao: 1}); for (const e of [-2.4, 2.4]) b.box(x + e, 0, z + s * 2.3, 0.3, 1.4, 0.8, '#6c7480', {ao: 1}); }
    for (const e of [-1.8, 1.4]) { b.box(x + e, 2.85, z, 1.7, 0.14, 1.2, '#d9594c', {ao: 1}); b.box(x + e - 0.3, 3, z, 0.6, 0.3 + r() * 0.3, 0.6, '#ffe08a', {ao: 1}); }
  }
  for (const x of [-6, 6]) b.box(x, H - 0.4, 4, 2, 0.3, 9, '#fffbe8', {mat: 'neon', ao: 1});
};

const kitchen = (b, g, r) => {
  shell(b, '#f3e2c0', '#c99a66', {tiles: true});
  win(b, 0, 6, 5.4, 5, '#4f9ed0');
  for (const s of [-1, 1]) {
    b.box(s * 7.6, 0, -9.4, 8.6, 3.3, 3, '#5a90a8');
    b.box(s * 7.6, 3.3, -9.3, 8.9, 0.3, 3.3, '#f6f2ea', {ao: 1});
    b.box(s * 7.8, 8.4, -10, 7.6, 3.8, 1.8, '#5a90a8', {ao: 0.9});
    for (const q of [-2.8, 0, 2.8]) { b.box(s * 7.6 + q, 0.5, -7.86, 2.4, 2.4, 0.1, '#6aa3bc', {ao: 1}); b.box(s * 7.8 + q * 0.85, 8.7, -9.06, 2, 3.1, 0.1, '#6aa3bc', {ao: 1}); }
  }
  b.box(0, 0, -9.4, 5, 3.4, 3, '#e9eef0');
  b.box(0, 0.7, -7.86, 3.6, 1.8, 0.1, '#33404d', {ao: 1});
  for (const x of [-1.1, 1.1]) b.cyl(x, 3.4, -9.3, 0.8, 0.8, 0.1, '#33404d', {ao: 1});
  b.cyl(-1.1, 3.5, -9.3, 0.8, 0.75, 1, '#d9594c');
  b.box(12.6, 0, -9, 4, 9.6, 3.4, '#e9eef0');
  b.box(10.95, 5.4, -7.24, 0.2, 2.6, 0.2, '#8c98a3', {ao: 1});
  for (let i = 0; i < 4; i++) b.box(-10 + i * 1.3, 3.6, -9.6, 0.8, 1 + r(), 0.8, ['#d9594c', '#f2c94c', '#5fb36a', '#ffffff'][i], {ao: 1});
  b.box(-10.5, 2.7, 3, 6, 0.35, 5, '#a9713f', {ao: 1});
  b.box(-10.5, 0, 3, 1, 2.7, 1, '#8a5a36');
  b.cyl(-10.5, 3.05, 3, 1, 0.7, 0.7, '#7cc4d6');
  for (let i = 0; i < 4; i++) b.ball(-10.8 + (i % 2) * 0.7, 3.8, 2.7 + (i >> 1) * 0.6, 0.36, ['#e0402f', '#7ec850', '#ffb432', '#e0402f'][i], {detail: 2, ao: 1});
};

export const ROOMS = {shop, cafeteria, kitchen, storeroom, livingroom, bedroom, classroom, lab, hospital, office};

export const buildRoom = (name, materials) => {
  const b = new Builder();
  const g = new THREE.Group();
  ROOMS[name](b, g, rng(name.length * 97));
  g.add(b.build(materials));
  return g;
};
