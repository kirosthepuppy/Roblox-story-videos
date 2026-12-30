// Stand-alone outdoor sets. Like the town they use sky, sun and weather, but each has its own ground.
// Actors stand on y = 0 and face +z, where the camera usually is.
import * as THREE from 'three';
import {Builder, rng} from './builder.js';
import {bush, pine, tree} from './town.js';

const flat = {ao: 1, mat: 'flat'};
const clouds = (r, materials) => {
  const b = new Builder();
  for (let k = 0; k < 12; k++) {
    const [x, y, z] = [(r() - 0.5) * 520, 95 + r() * 50, -160 - r() * 160];
    for (let j = 0; j < 4; j++) b.box(x + (j - 1.5) * 11, y + r() * 4, z + r() * 6, 15 + r() * 10, 6 + r() * 7, 12, '#ffffff', {mat: 'neon', ao: 0.86});
  }
  return b.build(materials);
};
const hills = (b, r) => { for (let k = 0; k < 14; k++) b.ball(-420 + k * 65, -30, -230 - r() * 60, 60 + r() * 34, k % 2 ? '#7fae86' : '#8dbb8f', {detail: 2, sy: 0.75, mat: 'flat', ao: 0.8}); };

// A rope bridge running towards the camera from the far bank (z < -4) across a river gorge.
// fx 'collapse' drops the outer planks one by one.
const bridge = (b, g, r) => {
  b.box(0, -12, -64, 500, 11.98, 120, '#7a5c43', flat);
  b.box(0, -0.6, -64, 500, 0.62, 120.6, '#6fb653', flat);
  for (let i = 0; i < 90; i++) b.box((r() - 0.5) * 150, 0.02, -7 - r() * 50, 3 + r() * 6, 0.03, 3 + r() * 5, r() > 0.5 ? '#76bf59' : '#67ad4d', flat);
  for (let i = 0; i < 70; i++) b.box((r() - 0.5) * 120, -11 + r() * 9.5, -3.9, 2 + r() * 5, 0.7 + r() * 1.3, 0.8 + r(), ['#8a6a4e', '#6b4f39', '#94755a'][i % 3], {ao: 0.8});
  b.box(0, 0.02, -26, 5.4, 0.05, 44, '#d9c79a', flat);
  b.box(0, -11, 30, 500, 0.4, 70, '#3f97cf', flat);
  for (let i = 0; i < 90; i++) b.box((r() - 0.5) * 130, -10.58, -2 + r() * 60, 2 + r() * 6, 0.05, 0.3, r() > 0.4 ? '#8fd0f2' : '#d8f1ff', flat);
  for (let i = 0; i < 12; i++) b.ball((r() - 0.5) * 90, -10.8, r() * 20, 1 + r() * 1.6, '#8b8f96', {ao: 0.7});
  for (let i = 0; i < 46; i++) { const x = (r() - 0.5) * 170; const z = -16 - r() * 80; if (Math.abs(x) > 8) (i % 3 ? pine : tree)(b, x, z, 0.9 + r() * 0.6, r); }
  for (const x of [-12, -8, 7.5, 11, 17, -18]) bush(b, x, -7.5 - r() * 3, r);
  for (const s of [-1, 1]) {
    b.box(s * 3.1, -1, -5, 0.8, 6.6, 0.8, '#6b482c');
    b.box(s * 3.1, 5.6, -5, 1.1, 0.35, 1.1, '#52361f', {ao: 1});
    for (let k = 0; k < 7; k++) { // sagging hand ropes
      const y = (q) => 4.6 - Math.sin((q / 7) * Math.PI) * 1.2;
      const a = y(k); const c = y(k + 1);
      b.cyl(s * 3.1, (a + c) / 2 - 2.3, -5 + (k + 0.5) * 4.6, 0.1, 0.1, 4.75, '#d9b77e', {rx: Math.PI / 2 + Math.atan2(a - c, 4.6), seg: 6, ao: 1});
      b.cyl(s * 3.1, 0, -5 + (k + 1) * 4.6, 0.06, 0.06, c, '#c9a56b', {seg: 5, ao: 1});
    }
  }
  hills(b, r);
  const planks = [];
  for (let i = 0; i < 26; i++) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(5.9 + r() * 0.5, 0.3, 1.02), new THREE.MeshLambertMaterial({color: ['#a9713f', '#b98350', '#976238'][i % 3]}));
    m.castShadow = m.receiveShadow = true;
    m.position.set(0, -0.15, -4 + i * 1.18);
    g.add(m);
    planks.push(m);
  }
  g.userData.animate = (t, shot) => {
    const falling = shot.fx?.includes('collapse');
    const gone = shot.fx?.includes('broken');
    planks.forEach((m, i) => {
      const keep = shot.keep || [3, 9]; // planks that hold, so nobody floats
      const loose = i < keep[0] || i > keep[1];
      const wait = 0.15 + ((i * 7) % 11) * 0.17;
      const k = loose && falling ? Math.max(0, t - wait) : 0;
      m.visible = !(gone && loose && i % 3) && k < 1.6;
      m.position.y = -0.15 - k * k * 15 + (falling || gone ? Math.sin(t * 21 + i) * 0.04 : 0);
      m.rotation.set(k * (1 + (i % 3)), 0, (i % 2 ? 1 : -1) * k * 1.6 + (gone && i % 3 === 0 && loose ? 0.12 : 0));
    });
  };
};

export const SETS = {bridge};
export const buildSet = (name, materials) => {
  const b = new Builder();
  const g = new THREE.Group();
  const r = rng(name.length * 131);
  SETS[name](b, g, r);
  g.add(b.build(materials));
  g.userData.clouds = clouds(r, materials);
  g.add(g.userData.clouds);
  return g;
};
