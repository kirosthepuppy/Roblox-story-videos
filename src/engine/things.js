// Small story props: hopping unfinished things, bread, tables, a countdown display and a giant home-made robot.
import * as THREE from 'three';
import {clamp, ease, lerp} from './poses.js';

const phong = (c) => new THREE.MeshPhongMaterial({color: c, shininess: 30});
const neon = (c) => new THREE.MeshBasicMaterial({color: c, toneMapped: false});
const add = (g, geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; g.add(m); return m; };
const box = (g, w, h, d, c, x, y, z, glow) => add(g, new THREE.BoxGeometry(w, h, d), glow ? neon(c) : phong(c), x, y, z);
const pivot = (g, x, y, z) => { const p = new THREE.Group(); p.position.set(x, y, z); g.add(p); return p; };

// two googly eyes and two little legs turn any object into a follower
const alive = (g, y, z, wide = 0.42, legH = 0.7) => {
  for (const s of [-1, 1]) {
    add(g, new THREE.SphereGeometry(0.3, 12, 10), phong('#ffffff'), s * wide, y, z);
    add(g, new THREE.SphereGeometry(0.15, 10, 8), neon('#17131a'), s * wide + 0.05, y - 0.02, z + 0.2);
  }
  g.userData.legs = [-1, 1].map((s) => { const p = pivot(g, s * wide, legH, 0); box(p, 0.18, legH, 0.18, '#33343c', 0, -legH / 2, 0); box(p, 0.3, 0.16, 0.5, '#33343c', 0, -legH + 0.08, 0.1); return p; });
};

const knotGeo = () => new THREE.TorusKnotGeometry(0.62, 0.24, 72, 10, 2, 3);
const BUILD = {
  // done: true builds the finished version
  sandwich: (g) => { // a bitten sandwich
    for (const [y, h, c] of [[0.85, 0.34, '#e2ad62'], [1.14, 0.16, '#6cc24a'], [1.28, 0.14, '#e0402f'], [1.42, 0.14, '#ffd34f'], [1.64, 0.34, '#d99b4a']]) { box(g, 1.2, h, 1.2, c, -0.3, y, 0); box(g, 0.62, h, 0.6, c, 0.6, y, -0.3); }
    alive(g, 1.35, 0.66, 0.36, 0.7);
  },
  kite: (g, d) => {
    const s = pivot(g, 0, 2.2, 0); s.rotation.z = Math.PI / 4;
    const cells = [['#ff5a4f', -0.55, 0.55], ['#ffd23f', 0.55, 0.55], ['#4fb0ff', -0.55, -0.55], ['#7ed957', 0.55, -0.55]];
    cells.slice(0, d.done ? 4 : 3).forEach(([c, x, y]) => box(s, 1.06, 1.06, 0.1, c, x, y, 0));
    box(s, 2.3, 0.1, 0.16, '#8a5a36', 0, 0, 0); box(s, 0.1, 2.3, 0.16, '#8a5a36', 0, 0, 0);
    if (d.done) for (let i = 0; i < 4; i++) box(g, 0.5, 0.2, 0.08, cells[i][0], Math.sin(i * 2) * 0.25, 0.4 - i * 0.55, 0); else alive(g, 2.3, 0.1, 0.4, 0.8);
  },
  homework: (g, d) => {
    box(g, 1.7, 2.2, 0.1, '#fbf7ea', 0, 1.9, 0);
    for (let i = 0; i < (d.done ? 6 : 2); i++) box(g, 1.2, 0.09, 0.04, '#5b78c4', 0, 2.7 - i * 0.28, 0.06);
    if (!d.done) alive(g, 1.75, 0.06, 0.36, 0.8);
  },
  fence: (g) => { // half painted
    for (let i = 0; i < 6; i++) { box(g, 0.62, 2.7, 0.2, i < 3 ? '#ffffff' : '#a9713f', -2 + i * 0.8, 2, 0); box(g, 0.42, 0.3, 0.2, i < 3 ? '#ffffff' : '#a9713f', -2 + i * 0.8, 3.5, 0); }
    box(g, 4.8, 0.26, 0.16, '#8a5a36', 0, 1.4, -0.16); box(g, 4.8, 0.26, 0.16, '#8a5a36', 0, 2.8, -0.16);
    alive(g, 2.4, 0.2, 0.5, 0.75);
  },
  treehouse: (g, d) => {
    box(g, 4.4, 0.35, 3.4, '#a9713f', 0, 1.7, 0);
    for (let i = 0; i < 5; i++) box(g, 0.8, 2.8 - (d.done ? 0 : (i * 7) % 4 * 0.45), 0.25, i % 2 ? '#c98f55' : '#b87f45', -1.76 + i * 0.88, 3.2 - (d.done ? 0 : ((i * 7) % 4) * 0.22), -1.5);
    for (let i = 0; i < 3; i++) box(g, 0.25, 2.4, 0.9, '#c08848', -2.05, 3, -1.1 + i * 1);
    if (d.done) { for (let i = 0; i < 3; i++) box(g, 0.25, 2.4, 0.9, '#c08848', 2.05, 3, -1.1 + i * 1); }
    for (const s of d.done ? [-1, 1] : [-1]) { const r = box(g, 3, 0.25, 4, '#e0523f', s * 1.25, 5.2, 0); r.rotation.z = s * -0.6; }
    if (d.done) { box(g, 0.1, 1.6, 0.1, '#8a5a36', 0, 6.6, 0); box(g, 0.9, 0.55, 0.06, '#ffd23f', 0.5, 7.1, 0); }
    alive(g, 2.7, d.done ? -1.2 : -1.3, 0.7, 1.5);
  },
  knot: (g, d) => { const m = add(g, knotGeo(), d.glow ? new THREE.MeshPhongMaterial({color: d.color || '#ffd23f', emissive: d.color || '#ffd23f', emissiveIntensity: 0.25, shininess: 60}) : phong(d.color || '#d9974e'), 0, d.flat ? 0.35 : 0.8, 0); if (d.flat) m.rotation.x = -Math.PI / 2; if (!d.glow) m.scale.set(1, 1, 1.25); },
  loaf: (g) => { const m = add(g, new THREE.SphereGeometry(0.62, 14, 10), phong('#d08a45'), 0, 0.42, 0); m.scale.set(1.5, 0.72, 0.9); for (let i = -1; i < 2; i++) box(g, 0.12, 0.1, 0.8, '#f2d9a0', i * 0.45, 0.84, 0); },
  table: (g, d) => { const w = d.wide || 5.6; box(g, w, 0.3, 2.4, '#c98f55', 0, 2.05, 0); box(g, w - 0.4, 0.06, 2, '#fbf3e0', 0, 2.22, 0); for (const x of [-1, 1]) for (const z of [-1, 1]) box(g, 0.3, 1.9, 0.3, '#8a5a36', x * (w / 2 - 0.3), 0.95, z * 0.9); },
  blanket: (g, d) => { box(g, 3.5, 0.9, 2.7, d.color || '#8fd3e0', 0, 0.45, 0); box(g, 0.5, 0.96, 2.76, '#ffffff', -1.6, 0.45, 0); },
  bolt: (g) => { add(g, new THREE.CylinderGeometry(0.62, 0.62, 0.36, 6).rotateX(Math.PI / 2), phong('#ffc93a'), 0, 0.6, 0.2); add(g, new THREE.CylinderGeometry(0.26, 0.26, 0.9, 10).rotateX(Math.PI / 2), phong('#e0a020'), 0, 0.6, -0.4); },
  button: (g, d) => { // the undo button: a red dome with a white back-arrow; {press: 0.5} pushes it in
    const c = d.color || '#e8322e';
    add(g, new THREE.CylinderGeometry(1.5, 1.7, 0.7, 28).rotateX(Math.PI / 2), phong('#e9eef0'), 0, 1.7, 0);
    const p = pivot(g, 0, 1.7, 0.35);
    g.userData.press = p;
    add(p, new THREE.CylinderGeometry(1.12, 1.18, 0.6, 28).rotateX(Math.PI / 2), new THREE.MeshPhongMaterial({color: c, emissive: c, emissiveIntensity: 0.3, shininess: 80}), 0, 0, 0.2);
    add(p, new THREE.TorusGeometry(0.52, 0.12, 8, 24, Math.PI * 1.4).rotateZ(-Math.PI * 0.55), neon('#ffffff'), 0, 0, 0.52);
    const tip = add(p, new THREE.ConeGeometry(0.3, 0.5, 3), neon('#ffffff'), -0.45, 0.42, 0.52); tip.rotation.z = 0.9;
  },
  cake: (g) => {
    add(g, new THREE.CylinderGeometry(1.2, 1.2, 0.8, 24), phong('#f7c9d6'), 0, 0.4, 0); add(g, new THREE.CylinderGeometry(0.8, 0.8, 0.6, 24), phong('#ffffff'), 0, 1.1, 0);
    for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; box(g, 0.1, 0.5, 0.1, '#4fb0ff', Math.cos(a) * 0.5, 1.6, Math.sin(a) * 0.5); add(g, new THREE.SphereGeometry(0.11, 8, 6), neon('#ffd23f'), Math.cos(a) * 0.5, 1.95, Math.sin(a) * 0.5); }
  },
  phone: (g) => { box(g, 0.8, 0.12, 1.4, '#17171c', 0, 0.06, 0); box(g, 0.66, 0.04, 1.2, '#9fe0ff', 0, 0.13, 0, true); },
  // A tall mirror: a real opening with a small bright room behind it. Put the reflection (an actor) at z - 1.3.
  mirror: (g, d) => {
    const c = d.color || '#c9973a';
    box(g, 4.4, 0.4, 0.5, c, 0, 0.35, 0); box(g, 4.4, 0.5, 0.5, c, 0, 7.1, 0);
    for (const s of [-1, 1]) { box(g, 0.4, 6.9, 0.5, c, s * 2, 3.7, 0); box(g, 0.08, 6.4, 2.6, '#9fcfe6', s * 1.85, 3.7, -1.4); }
    add(g, new THREE.SphereGeometry(0.42, 14, 10), phong('#ffe08a'), 0, 7.5, 0);
    box(g, 3.8, 6.6, 0.1, '#c6ecfb', 0, 3.7, -2.7, true); box(g, 3.8, 0.1, 2.7, '#a9d6ea', 0, 0.5, -1.4); box(g, 3.8, 0.1, 2.7, '#a9d6ea', 0, 6.9, -1.4);
    const shine = new THREE.MeshBasicMaterial({color: '#ffffff', transparent: true, opacity: 0.28, depthWrite: false});
    if (d.cover) { box(g, 4.7, 7.3, 0.2, '#7f6fb5', 0, 3.9, 0.4); for (let i = -2; i <= 2; i++) box(g, 0.12, 7.1, 0.1, '#6a5a9e', i * 0.9, 3.8, 0.52); } else for (const [x, w] of [[-0.9, 0.5], [-0.1, 0.2]]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, 7), shine); m.position.set(x, 3.7, 0.05); m.rotation.z = -0.42; m.scale.y = 0.72; g.add(m); }
  },
  bike: (g, d) => { // rides along +z; the rider sits at y 1.5
    g.userData.wheels = [-1.35, 1.35].map((z) => { const w = pivot(g, 0, 0.85, z); add(w, new THREE.TorusGeometry(0.75, 0.12, 8, 24).rotateY(Math.PI / 2), phong('#22242b'), 0, 0, 0); for (let i = 0; i < 3; i++) { const b = box(w, 0.06, 1.4, 0.06, '#cfd3da', 0, 0, 0); b.rotation.x = (i * Math.PI) / 3; } return w; });
    const c = d.color || '#e0523f';
    const bar = (len, y, z, r) => { const m = box(g, 0.16, 0.16, len, c, 0, y, z); m.rotation.x = r; };
    bar(1.9, 1.75, 0.15, 0); bar(1.6, 1.3, -0.75, -0.9); bar(1.9, 1.3, 0.6, 0.85); bar(1.3, 1.4, 1.2, 1.25);
    box(g, 0.5, 0.18, 0.9, '#33343c', 0, 2.05, -0.7); box(g, 1.7, 0.14, 0.14, '#cfd3da', 0, 2.5, 0.95); box(g, 0.14, 0.9, 0.14, '#cfd3da', 0, 2.1, 1);
  },
  pool: (g) => { // water level at 0.9, rim at 1.1
    for (const s of [-1, 1]) { box(g, 9, 1.1, 0.5, '#f6f2ea', 0, 0.55, s * 3.5); box(g, 0.5, 1.1, 7.5, '#f6f2ea', s * 4.5, 0.55, 0); }
    const w = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.1, 6.8), new THREE.MeshPhongMaterial({color: '#3fb4ea', transparent: true, opacity: 0.8, shininess: 90})); w.position.y = 0.9; g.add(w);
    box(g, 8.6, 0.1, 6.8, '#2a86c0', 0, 0.06, 0);
  },
  cat: (g) => {
    const f = '#e8a33a'; box(g, 1, 0.95, 1.5, f, 0, 0.95, 0); for (const x of [-1, 1]) for (const z of [-1, 1]) box(g, 0.28, 0.6, 0.28, '#fff3dc', x * 0.33, 0.3, z * 0.5);
    box(g, 1.25, 1.05, 1, f, 0, 1.85, 0.7); box(g, 0.6, 0.36, 0.2, '#fff3dc', 0, 1.62, 1.25); box(g, 0.18, 0.12, 0.1, '#ff7d8a', 0, 1.76, 1.37);
    for (const s of [-1, 1]) { const e = add(g, new THREE.ConeGeometry(0.3, 0.5, 4), phong(f), s * 0.4, 2.55, 0.7); e.rotation.y = Math.PI / 4; box(g, 0.2, 0.28, 0.06, '#17131a', s * 0.3, 2, 1.22, true); box(g, 0.5, 0.04, 0.04, '#ffffff', s * 0.55, 1.62, 1.34); }
    const t = pivot(g, 0, 1.2, -0.7); box(t, 0.22, 1.4, 0.22, '#c77f20', 0, 0.6, -0.2); g.userData.tail = t;
  },
  parrot: (g) => {
    box(g, 0.9, 1.3, 0.8, '#3fbf5f', 0, 1, 0); box(g, 0.95, 0.8, 0.9, '#e0402f', 0, 1.95, 0.05); box(g, 0.34, 0.3, 0.5, '#ffc93a', 0, 1.9, 0.65); box(g, 0.24, 0.16, 0.3, '#33343c', 0, 1.7, 0.6);
    for (const s of [-1, 1]) { box(g, 0.14, 0.24, 0.24, '#ffffff', s * 0.46, 2.1, 0.25); box(g, 0.16, 0.14, 0.14, '#17131a', s * 0.47, 2.1, 0.28); box(g, 0.2, 1, 0.6, '#3f7fd9', s * 0.52, 1, -0.05); box(g, 0.16, 0.3, 0.3, '#ffc93a', s * 0.22, 0.2, 0.1); }
    box(g, 0.5, 0.16, 1, '#3f7fd9', 0, 0.5, -0.7);
  },
  crumbs: (g) => { for (let i = 0; i < 26; i++) { const a = i * 2.4; const r = 0.3 + (i % 7) * 0.32; box(g, 0.16 + (i % 3) * 0.07, 0.12, 0.16, ['#f7c9d6', '#ffffff', '#d9974e'][i % 3], Math.cos(a) * r, 0.06, Math.sin(a) * r); } },
  bowl: (g, d) => { add(g, new THREE.CylinderGeometry(0.8, 0.45, 0.6, 20), phong('#4fb0ff'), 0, 0.3, 0); add(g, new THREE.CylinderGeometry(0.68, 0.68, 0.06, 20), phong(d.color || '#e8743a'), 0, 0.6, 0); },
  bunting: (g, d) => { // party flags on two poles
    const w = d.wide || 14; const c = ['#ff5a4f', '#ffd23f', '#4fb0ff', '#7ed957', '#b58cff'];
    for (const s of [-1, 1]) { box(g, 0.3, 10, 0.3, '#e9eef0', (s * w) / 2, 5, 0); add(g, new THREE.SphereGeometry(0.4, 12, 8), phong('#ffd23f'), (s * w) / 2, 10.2, 0); }
    for (let i = 0; i < 11; i++) { const k = (i + 0.5) / 11; const f = add(g, new THREE.ConeGeometry(0.62, 1.2, 3), phong(c[i % 5]), (k - 0.5) * w, 9.2 - Math.sin(k * Math.PI) * 1.4, 0); f.rotation.x = Math.PI; f.scale.z = 0.12; }
  },
  balloons: (g) => { ['#ff5a4f', '#ffd23f', '#4fb0ff', '#7ed957'].forEach((c, i) => { const x = (i - 1.5) * 0.9; const y = 5 + (i % 2) * 1.1; const b = add(g, new THREE.SphereGeometry(0.75, 16, 12), phong(c), x, y, (i % 2) * 0.5); b.scale.y = 1.2; const s = box(g, 0.05, y, 0.05, '#ffffff', x / 2, y / 2 - 0.3, 0); s.rotation.z = -x / y; }); },
  robot: (g) => {
    const u = g.userData;
    u.body = pivot(g, 0, 0, 0);
    const b = u.body;
    u.hips = [-1, 1].map((s) => { const p = pivot(b, s * 1.35, 3.1, 0); box(p, 1.2, 2.6, 1.3, s < 0 ? '#5f7f95' : '#c98f55', 0, -1.3, 0); box(p, 1.7, 0.7, 2.3, '#3f4a58', 0, -2.75, 0.35); return p; });
    const teal = '#3fa7a0';
    box(b, 5, 4.9, 0.3, teal, 0, 5.5, -1.45);
    for (const s of [-1, 1]) box(b, 0.3, 4.9, 3, '#358f89', s * 2.35, 5.5, 0);
    box(b, 5, 0.3, 3, teal, 0, 7.9, 0); box(b, 5, 1.5, 3, '#e8a33a', 0, 3.8, 0);
    box(b, 4.4, 3.2, 0.1, '#ffe9a8', 0, 6.2, -1.2, true);
    // finished things kept inside
    const k = new THREE.Group(); BUILD.kite(k, {done: true}); k.scale.setScalar(0.62); k.position.set(-1.25, 5.1, 0.2); b.add(k);
    const h = new THREE.Group(); BUILD.treehouse(h, {done: true}); h.scale.setScalar(0.4); h.position.set(0.95, 4.35, 0.2); b.add(h);
    u.inside = [k, h];
    u.door = pivot(b, -2.4, 6.15, 1.5);
    box(u.door, 4.8, 3.2, 0.25, '#4fbdb5', 2.4, 0, 0); box(u.door, 0.25, 1.1, 0.3, '#e9eef0', 4.3, 0, 0.2);
    box(u.door, 1.5, 1, 0.06, '#f6f2ea', 1.7, 0.6, 0.15); box(u.door, 1, 0.5, 0.07, '#e0523f', 1.7, 0.6, 0.17); // a drawing stuck to the fridge door
    add(b, new THREE.CylinderGeometry(0.62, 0.62, 0.1, 6).rotateX(Math.PI / 2), phong('#22242b'), 0, 3.8, 1.52);
    u.ring = add(b, new THREE.TorusGeometry(0.72, 0.1, 8, 24), neon('#ff6a3a'), 0, 3.8, 1.55);
    u.bolt = pivot(b, 0, 3.8, 1.75); add(u.bolt, new THREE.CylinderGeometry(0.58, 0.58, 0.34, 6).rotateX(Math.PI / 2), phong('#ffc93a'), 0, 0, 0); box(u.bolt, 0.8, 0.12, 0.06, '#a06a10', 0, 0, 0.19);
    u.head = pivot(b, 0, 8.2, 0);
    const hd = u.head;
    box(hd, 1.2, 0.5, 1.2, '#3f4a58', 0, 0.1, 0); box(hd, 3.5, 2.4, 2.7, '#c9d1da', 0, 1.5, 0); box(hd, 3.7, 0.3, 2.9, '#e8a33a', 0, 2.8, 0);
    box(hd, 2.9, 1.1, 0.1, '#22242b', 0, 1.85, 1.36);
    u.eyes = [-1, 1].map((s) => add(hd, new THREE.CylinderGeometry(s < 0 ? 0.46 : 0.38, s < 0 ? 0.46 : 0.38, 0.14, 16).rotateX(Math.PI / 2), neon('#ff6a3a'), s * 0.75, 1.85, 1.42));
    u.mouth = [0, 1, 2, 3, 4].map((i) => box(hd, 0.26, 0.34, 0.1, '#5b6675', -0.8 + i * 0.4, 0.75, 1.38));
    const an = box(hd, 0.14, 1.3, 0.14, '#5b6675', 0.7, 3.5, 0); an.rotation.z = -0.35; u.bulb = add(hd, new THREE.SphereGeometry(0.28, 12, 10), neon('#ff6a3a'), 0.95, 4.2, 0);
    u.arms = [-1, 1].map((s) => {
      const p = pivot(b, s * 3.15, 7.3, 0);
      add(p, new THREE.SphereGeometry(0.75, 14, 10), phong('#3f4a58'), 0, 0, 0);
      box(p, 0.95, 3.2, 0.95, s < 0 ? '#c98f55' : '#e0523f', 0, -1.9, 0); box(p, 1.4, 0.9, 1.4, '#3f4a58', 0, -3.8, 0);
      for (const q of [-1, 0, 1]) box(p, 0.34, 0.9, 0.4, '#5b6675', q * 0.48, -4.6, 0.35);
      box(p, 0.34, 0.8, 0.4, '#5b6675', -s * 0.5, -4.4, -0.5);
      return p;
    });
  },
};

// robot poses: body height, hips, arms [swing, out], head nod
const POSE = {
  stand: {y: 0, hip: [0, 0], arm: [[-0.05, 0.12], [-0.05, 0.12]], head: 0},
  sit: {y: -2.35, hip: [-1.5, -1.5], arm: [[-0.35, 0.3], [-0.35, 0.3]], head: 0.12},
  slump: {y: -2.35, hip: [-1.5, -1.5], arm: [[0.05, 0.1], [0.05, 0.1]], head: 0.55},
  grab: {y: 0, hip: [0, 0], arm: [[-1.35, 0.25], [-1.35, 0.25]], head: 0.2},
  offer: {y: -2.35, hip: [-1.5, -1.5], arm: [[-0.2, 0.3], [-1.15, 0.05]], head: 0.3},
  loom: {y: 0, hip: [0, 0], arm: [[-2.5, 0.45], [-2.5, 0.45]], head: 0.4},
  cheer: {y: 0, hip: [0, 0], arm: [[-2.9, 0.3], [-2.9, 0.3]], head: -0.15},
  shoulder: {y: 0, hip: [0, 0], arm: [[-0.2, 0.15], [-0.35, 0.1]], head: 0},
};
const mix = (a, b, k) => ({y: lerp(a.y, b.y, k), hip: a.hip.map((v, i) => lerp(v, b.hip[i], k)), arm: a.arm.map((v, i) => v.map((q, j) => lerp(q, b.arm[i][j], k))), head: lerp(a.head, b.head, k)});

const moveRobot = (d, g, t, p, going, far) => {
  const u = g.userData;
  let q = POSE[d.pose || 'stand'];
  if (d.to) q = mix(q, POSE[d.to], ease((p - (d.when ?? 0.3)) / (d.slow || 0.25)));
  const st = going ? Math.sin(far / (1.7 * g.scale.x)) : 0;
  u.body.position.y = q.y + (going ? Math.abs(st) * 0.25 : Math.sin(t * 1.8) * 0.04);
  u.body.rotation.z = going ? st * 0.05 : 0;
  u.hips.forEach((h, i) => h.rotation.set(q.hip[i] + (i ? -1 : 1) * st * 0.6, (i ? 1 : -1) * (q.y < -1 ? 0.3 : 0), 0));
  u.arms.forEach((a, i) => { const s = i ? 1 : -1; a.rotation.set(q.arm[i][0] + s * st * 0.45 + Math.sin(t * 1.7 + i) * 0.03, 0, s * q.arm[i][1]); });
  u.head.rotation.set(q.head, Math.sin(t * 1.2) * 0.12 + ((d.look || 0) * Math.PI) / 180, Math.sin(t * 0.9) * 0.04);
  const open = d.door === undefined ? 0 : Array.isArray(d.door) ? ease((p - d.door[0]) / (d.door[1] - d.door[0])) : d.door;
  u.door.rotation.y = -open * 2.1;
  u.inside.forEach((x) => { x.visible = d.full !== false && open > 0.02; });
  const fixed = d.bolt === true || (typeof d.bolt === 'number' && p > d.bolt);
  u.bolt.visible = fixed;
  u.bolt.rotation.z = typeof d.bolt === 'number' ? -Math.max(0, 1 - (p - d.bolt) / 0.3) * 9 : 0;
  const on = d.wake === undefined ? true : p > d.wake && (p > d.wake + 0.12 || Math.sin(t * 60) > 0);
  const c = !on ? '#30343c' : d.eyes || (typeof d.bolt === 'number' ? (p > d.bolt + 0.2 ? '#5dff8a' : '#ff6a3a') : d.bolt ? '#5dff8a' : '#ff6a3a');
  for (const e of [...u.eyes, u.ring, u.bulb]) e.material.color.set(c);
  const blink = (t % 3.1) < 0.12 ? 0.1 : 1;
  u.eyes.forEach((e) => { e.scale.y = blink; });
};

// things: [{kind, at: [x, z], path: [x, z], move: [0, 1], y, y2, size, size2, face, hop: false, spin, done, glow, color}]
export const thingKey = (d, i) => `${d.kind}:${i}:${d.cover ? 1 : 0}:${d.done ? 1 : 0}:${d.color || ''}:${d.glow ? 1 : 0}:${d.flat ? 1 : 0}:${d.wide || ''}`;
export const makeThing = (d) => { const g = new THREE.Group(); BUILD[d.kind](g, d); return g; };
export const THINGS = Object.keys(BUILD);
export const moveThing = (d, g, t, dur, [ox, oy, oz], floor, i) => {
  const p = t / dur;
  const [m0, m1] = d.move || [0, 1];
  const k = d.path || d.y2 !== undefined || d.size2 !== undefined ? clamp((p - m0) / (m1 - m0)) : 0;
  const end = d.path || d.at;
  const far = Math.hypot(end[0] - d.at[0], end[1] - d.at[1]);
  const going = far > 0 && k > 0 && k < 1;
  const legs = g.userData.legs;
  g.scale.setScalar(Math.max(0.001, lerp(d.size ?? 1, d.size2 ?? d.size ?? 1, k)));
  const hop = legs && d.hop !== false ? Math.abs(Math.sin(t * (going ? 10 : 4) + i * 1.3)) * (going ? 0.55 : 0.12) * g.scale.x : 0;
  g.position.set(ox + lerp(d.at[0], end[0], k), oy + floor + lerp(d.y || 0, d.y2 ?? d.y ?? 0, k) + hop, oz + lerp(d.at[1], end[1], k));
  const face = ((d.face || 0) * Math.PI) / 180;
  if (d.shake && t % 0.9 < 0.5) g.position.x += Math.sin(t * 70) * 0.07;
  g.rotation.set(0, (going && !d.fly && d.face === undefined ? Math.atan2(end[0] - d.at[0], end[1] - d.at[1]) : face) + (d.spin ? t * d.spin : 0), d.fly ? k * 5 : legs ? Math.sin(t * 7 + i) * 0.06 : 0);
  legs?.forEach((l, q) => { l.rotation.x = Math.sin(t * 14 + q * Math.PI + i) * (going ? 0.9 : 0.1); });
  if (g.userData.tail) { g.userData.tail.rotation.z = Math.sin(t * 3) * 0.4; g.position.y += d.talk && p > d.talk ? Math.abs(Math.sin(t * 15)) * 0.12 : 0; }
  g.userData.wheels?.forEach((w) => { w.rotation.x = (far * k) / 0.85 + (d.roll ? t * d.roll : 0); });
  if (g.userData.press) g.userData.press.position.z = 0.35 - (d.press !== undefined ? Math.sin(clamp((p - d.press) / 0.25) * Math.PI) * 0.4 : 0);
  if (d.kind === 'robot') moveRobot(d, g, t, p, going, far * k);
};

// Countdown display: {at: [x, y, z], from, to, size, color}. Counts seconds as MM:SS (or minutes as HH:MM).
const LIT = ['1110111', '0010010', '1011101', '1011011', '0111010', '1101011', '1101111', '1010010', '1111111', '1111011'];
const SEGS = [[0, 1, 1], [-0.5, 0.5, 0], [0.5, 0.5, 0], [0, 0, 1], [-0.5, -0.5, 0], [0.5, -0.5, 0], [0, -1, 1]];
export class Counter {
  constructor(scene) {
    this.g = new THREE.Group();
    const back = new THREE.Mesh(new THREE.BoxGeometry(7.6, 3.2, 0.3), new THREE.MeshBasicMaterial({color: '#14161d'}));
    this.edge = new THREE.Mesh(new THREE.BoxGeometry(8, 3.6, 0.2), new THREE.MeshBasicMaterial({toneMapped: false}));
    this.edge.position.z = -0.06;
    this.mat = new THREE.MeshBasicMaterial({toneMapped: false});
    this.segs = [];
    [-2.7, -1.1, 1.1, 2.7].forEach((x) => { this.segs.push(SEGS.map(([sx, sy, flat]) => { const m = new THREE.Mesh(new THREE.BoxGeometry(flat ? 0.8 : 0.22, flat ? 0.22 : 0.8, 0.1), this.mat); m.position.set(x + sx, sy, 0.2); this.g.add(m); return m; })); });
    this.dots = [-0.45, 0.45].map((y) => { const m = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.26, 0.1), this.mat); m.position.set(0, y, 0.2); this.g.add(m); return m; });
    this.g.add(back, this.edge);
    this.g.visible = false;
    scene.add(this.g);
  }

  draw(d, t, dur, [ox, oy, oz], camera) {
    this.g.visible = Boolean(d);
    if (!d) return;
    const v = Math.max(0, Math.round(lerp(d.from, d.to ?? d.from, clamp(t / dur))));
    const digits = [Math.floor(v / 600) % 10, Math.floor(v / 60) % 10, Math.floor((v % 60) / 10), v % 10];
    this.segs.forEach((s, i) => s.forEach((m, k) => { m.visible = LIT[digits[i]][k] === '1'; }));
    const out = d.off && t / dur > d.off;
    this.mat.color.set(out ? '#ff4a3a' : d.color || '#7dff9a');
    this.edge.material.color.copy(this.mat.color);
    const beat = out && Math.sin(t * 16) < 0 ? 0 : 1;
    this.dots.forEach((m) => { m.visible = Boolean(beat); });
    this.g.scale.setScalar(d.size || 0.6);
    this.g.position.set(ox + d.at[0], oy + d.at[1], oz + d.at[2]);
    this.g.quaternion.copy(camera.quaternion);
  }
}
