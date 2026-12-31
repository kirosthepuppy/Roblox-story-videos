// Story props that move by themselves: glowing threads between people, and vehicles.
import * as THREE from 'three';
import {clamp, ease, lerp} from './poses.js';

// threads: [{from, to, color, sag, grow: [0, 0.3], snap: 0.6, wide, plain (no glow)}] ; from/to = actor id (chest height) or [x, y, z]
const SEG = 14;
const MAX = 130;
export class Threads {
  constructor(scene) {
    const geo = new THREE.CylinderGeometry(1, 1, 1, 6, 1, true);
    this.core = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({toneMapped: false, fog: false}), MAX * SEG);
    this.halo = new THREE.InstancedMesh(geo, // lighten only: overlapping threads keep their colour instead of adding up to white
      new THREE.MeshBasicMaterial({transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, toneMapped: false, fog: false}), MAX * SEG);
    for (const m of [this.core, this.halo]) { m.frustumCulled = false; m.visible = false; m.setColorAt(0, new THREE.Color('#fff')); scene.add(m); }
  }

  draw(list, pos, t, dur, [ox, oy, oz], floor) {
    this.core.visible = this.halo.visible = Boolean(list?.length);
    if (!list?.length) return;
    let n = 0;
    const [a, b, c, d] = [0, 0, 0, 0].map(() => new THREE.Vector3());
    const [m, q, s, up, col] = [new THREE.Matrix4(), new THREE.Quaternion(), new THREE.Vector3(), new THREE.Vector3(0, 1, 0), new THREE.Color()];
    let side = 0; // moves the ends beside the body, so a rope never crosses a face
    const spot = (v, x) => (Array.isArray(x) ? v.set(...x) : v.set(pos[x][0] + side, pos[x][1] - 1.7, pos[x][2] + 0.4));
    list.slice(0, MAX).forEach((h, i) => {
      side = h.side || 0;
      spot(a, h.from);
      spot(b, h.to);
      const [g0, g1] = h.grow || [0, 0];
      const reach = g1 ? ease((t / dur - g0) / (g1 - g0)) : 1;
      const cut = h.snap ? Math.max(0, t - h.snap * dur) : 0;
      if (reach <= 0 || cut > 0.9) return;
      const len = a.distanceTo(b);
      const at = (v, k) => {
        v.lerpVectors(a, b, k);
        v.y -= Math.sin(k * Math.PI) * (h.sag ?? 0.5) * (cut ? 1 + cut * 4 : 1);
        v.y += Math.sin(k * Math.PI) * Math.sin(t * 5 + i * 1.9 + k * 4) * 0.012 * len;
        if (cut) { const side = k < 0.5 ? -1 : 1; v.y -= cut * cut * 5 * (1 - Math.abs(k - 0.5)); v.lerp(side < 0 ? a : b, clamp(cut * 1.1)); }
        return v;
      };
      col.set(h.color || '#6fe3ff');
      const pulse = 0.85 + 0.15 * Math.sin(t * 4 + i);
      for (let k = 0; k < SEG; k++) {
        const u = (k / SEG) * reach;
        const w = ((k + 1) / SEG) * reach;
        if (cut && u < 0.5 && w >= 0.5) continue;
        at(c, u);
        at(d, w);
        const l = c.distanceTo(d);
        if (l < 1e-4) continue;
        q.setFromUnitVectors(up, s.subVectors(d, c).normalize());
        c.add(d).multiplyScalar(0.5);
        c.x += ox; c.y += oy + floor; c.z += oz;
        const r = (h.wide || 1) * 0.055;
        this.core.setMatrixAt(n, m.compose(c, q, s.set(r, l * 1.04, r)));
        this.core.setColorAt(n, h.plain ? col : new THREE.Color('#ffffff').lerp(col, 0.8));
        this.halo.setMatrixAt(n, m.compose(c, q, s.set(r * 2.9, l * 1.02, r * 2.9)));
        this.halo.setColorAt(n++, col.clone().multiplyScalar(h.plain ? 0 : pulse * 0.6));
      }
    });
    for (const x of [this.core, this.halo]) { x.count = n; x.instanceMatrix.needsUpdate = true; x.instanceColor.needsUpdate = true; }
  }
}

// vehicles: [{at: [x, z], path: [x, z], move: [0, 1], kind: 'truck', color, face}] ; the front points along +z before turning
export const makeTruck = (color = '#e0523f') => {
  const g = new THREE.Group();
  const mat = (c, basic) => (basic ? new THREE.MeshBasicMaterial({color: c}) : new THREE.MeshPhongMaterial({color: c, shininess: 40}));
  const box = (w, h, d, c, x, y, z, basic) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(c, basic)); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; g.add(m); return m; };
  box(5, 5.4, 8.4, '#f3efe6', 0, 4.1, -3);
  box(5.06, 1.1, 8.46, color, 0, 3.4, -3);
  box(4.7, 4.2, 3.6, color, 0, 3.4, 3.2);
  box(4.1, 1.6, 0.2, '#22303f', 0, 4.4, 5.02);
  box(4.76, 1.3, 1.8, '#22303f', 0, 4.4, 3.4);
  box(4.9, 0.7, 0.5, '#cfd3da', 0, 1.3, 5.1);
  box(2.6, 0.9, 0.12, '#33343c', 0, 2.5, 5.05);
  for (const s of [-1, 1]) box(0.8, 0.7, 0.14, '#fff6cf', s * 1.75, 2.4, 5.06, true);
  const wheels = [];
  for (const s of [-1, 1]) for (const z of [-5.4, -2.6, 3.2]) {
    const w = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.05, 0.7, 14).rotateZ(Math.PI / 2), mat('#1f1f24'));
    w.position.set(s * 2.3, 1.05, z);
    w.castShadow = true;
    const hub = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.7, 0.7), mat('#cfd3da'));
    w.add(hub);
    g.add(w);
    wheels.push(w);
  }
  g.userData.wheels = wheels;
  return g;
};
export const moveVehicle = (v, g, t, dur, [ox, oy, oz], ground) => {
  const [m0, m1] = v.move || [0, 1];
  const k = v.path ? clamp((t / dur - m0) / (m1 - m0)) : 0;
  const end = v.path || v.at;
  const x = lerp(v.at[0], end[0], k);
  const z = lerp(v.at[1], end[1], k);
  const far = Math.hypot(end[0] - v.at[0], end[1] - v.at[1]);
  g.position.set(ox + x, oy + ground + (k > 0 && k < 1 ? Math.abs(Math.sin(t * 17)) * 0.07 : 0), oz + z);
  g.rotation.y = v.path ? Math.atan2(end[0] - v.at[0], end[1] - v.at[1]) : ((v.face || 0) * Math.PI) / 180;
  g.userData.wheels.forEach((w) => { w.rotation.x = (far * k) / 1.05; });
};
