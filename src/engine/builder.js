// Collects thousands of coloured primitives and merges them into a few meshes,
// so the detailed town stays cheap enough for phones and software rendering.
import * as THREE from 'three';
import {worldMaterial} from './shading.js';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const CELL = 80;

// Small seeded random generator: every render of a frame must be identical.
export const rng = (seed) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

export class Builder {
  constructor() {
    this.buckets = new Map();
  }

  add(geo, x, y, z, color, o = {}) {
    let g = geo.index ? geo.toNonIndexed() : geo;
    if (g.attributes.uv) g.deleteAttribute('uv');
    g.computeBoundingBox();
    const {min, max} = g.boundingBox;
    const n = g.attributes.position.count;
    const c = new THREE.Color(color);
    const arr = new Float32Array(n * 3);
    const h = max.y - min.y;
    const ao = o.ao ?? (h > 1.5 ? 0.8 : 1); // darker towards the ground = cheap ambient occlusion
    for (let i = 0; i < n; i++) {
      const k = h > 0 ? ao + (1 - ao) * ((g.attributes.position.getY(i) - min.y) / h) : 1;
      arr[i * 3] = c.r * k;
      arr[i * 3 + 1] = c.g * k;
      arr[i * 3 + 2] = c.b * k;
    }
    g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
    if (o.rx || o.ry || o.rz) {
      g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(o.rx || 0, o.ry || 0, o.rz || 0, 'YXZ')));
    }
    g.translate(x, y, z);
    const key = `${o.mat || 'solid'}|${Math.round(x / CELL)}|${Math.round(z / CELL)}`;
    if (!this.buckets.has(key)) this.buckets.set(key, []);
    this.buckets.get(key).push(g);
    return this;
  }

  // x/z are the centre, y is the bottom.
  box(x, y, z, w, h, d, color, o) {
    return this.add(new THREE.BoxGeometry(w, h, d), x, y + h / 2, z, color, o);
  }

  cyl(x, y, z, rTop, rBottom, h, color, o = {}) {
    return this.add(new THREE.CylinderGeometry(rTop, rBottom, h, o.seg || 12), x, y + h / 2, z, color, o);
  }

  ball(x, y, z, r, color, o = {}) {
    const g = new THREE.IcosahedronGeometry(r, o.detail ?? 1);
    if (o.sy) g.scale(1, o.sy, 1);
    return this.add(g, x, y, z, color, o);
  }

  // Gable roof with its ridge along x.
  gable(x, y, z, w, h, d, color, o = {}) {
    const s = new THREE.Shape();
    s.moveTo(-d / 2, 0);
    s.lineTo(d / 2, 0);
    s.lineTo(0, h);
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, {depth: w, bevelEnabled: false});
    g.translate(0, 0, -w / 2);
    g.rotateY(Math.PI / 2);
    return this.add(g, x, y, z, color, {ao: 1, ...o});
  }

  build(materials) {
    const group = new THREE.Group();
    for (const [key, geos] of this.buckets) {
      const mat = key.split('|')[0];
      const mesh = new THREE.Mesh(mergeGeometries(geos), materials[mat]);
      mesh.castShadow = mat === 'solid';
      mesh.receiveShadow = mat !== 'glow' && mat !== 'neon';
      mesh.matrixAutoUpdate = false;
      group.add(mesh);
    }
    this.buckets.clear();
    return group;
  }
}

export const makeMaterials = () => ({
  solid: worldMaterial(),
  // same look, but never casts shadows (room walls, ceilings, ground)
  flat: worldMaterial(),
  // windows: glass by day, warm light by night
  glow: new THREE.MeshPhongMaterial({color: 0x8cc4e8, emissive: 0xffc766, emissiveIntensity: 0, shininess: 90}),
  // what you see through a window from indoors
  sky: new THREE.MeshBasicMaterial({color: 0xaedcff}),
  // always self-lit (lamps, screens, signs)
  neon: new THREE.MeshBasicMaterial({vertexColors: true}),
});

export const textTexture = (w, h, draw) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  // keep the drawing in normal memory: GPU-backed canvases are wiped if the graphics process restarts
  draw(c.getContext('2d', {willReadFrequently: true}), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
};

export const signMesh = (text, w, h, bg, fg) => {
  const tex = textTexture(1024, Math.round((1024 * h) / w), (g, W, H) => {
    g.fillStyle = bg;
    g.fillRect(0, 0, W, H);
    g.strokeStyle = fg;
    g.lineWidth = H * 0.05;
    g.strokeRect(H * 0.07, H * 0.07, W - H * 0.14, H - H * 0.14);
    g.fillStyle = fg;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    let size = H * 0.6;
    do {
      g.font = `bold ${size}px "Lilita One", sans-serif`;
      size *= 0.94;
    } while (g.measureText(text).width > W * 0.86);
    g.fillText(text, W / 2, H * 0.53);
  });
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshLambertMaterial({map: tex}));
};
