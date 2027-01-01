// Reusable blocky R6 character: 6 body parts, face, hair, outfit and hand props.
import * as THREE from 'three';
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {faceTexture} from './face.js';
import {textTexture} from './builder.js';

const rbox = (w, h, d, r = 0.07) => new RoundedBoxGeometry(w, h, d, 2, r);
const G = {
  torso: rbox(2, 2, 1),
  limb: rbox(0.98, 2, 0.98),
  sleeve: rbox(1.03, 0.95, 1.03),
  shoe: rbox(1.03, 0.42, 1.1),
  head: (() => {
    const pts = [[0, -0.6], [0.46, -0.6], [0.57, -0.54], [0.62, -0.42], [0.62, 0.42], [0.57, 0.54], [0.46, 0.6], [0, 0.6]].map(([x, y]) => new THREE.Vector2(x, y));
    return new THREE.LatheGeometry(pts, 28);
  })(),
  face: new THREE.CylinderGeometry(0.632, 0.632, 1.08, 20, 1, true, -1.0, 2.0),
};

const at = (g, x, y, z, rx = 0, rz = 0) => {
  g = g.clone();
  if (rx) g.rotateX(rx);
  if (rz) g.rotateZ(rz);
  return g.translate(x, y, z);
};

const HAIR = {
  none: () => [],
  short: () => [at(rbox(1.36, 0.42, 1.36, 0.12), 0, 0.52, -0.02), at(rbox(1.36, 0.75, 0.4, 0.1), 0, 0.12, -0.5), at(rbox(0.22, 0.5, 0.9, 0.08), -0.62, 0.2, -0.15), at(rbox(0.22, 0.5, 0.9, 0.08), 0.62, 0.2, -0.15), at(rbox(0.9, 0.26, 0.3, 0.08), -0.15, 0.5, 0.58, 0, 0.12)],
  spiky: () => [...HAIR.short(), ...[-0.45, -0.1, 0.28].map((x, i) => at(new THREE.ConeGeometry(0.27, 0.62, 5), x, 0.88, 0.1 - i * 0.16, 0.3, -x * 0.7)), at(new THREE.ConeGeometry(0.24, 0.5, 5), 0.5, 0.75, 0.2, 0.5, -0.7)],
  long: () => [...HAIR.short(), at(rbox(1.42, 1.9, 0.42, 0.14), 0, -0.45, -0.52), at(rbox(0.26, 1.35, 0.55, 0.1), -0.66, -0.15, -0.2), at(rbox(0.26, 1.35, 0.55, 0.1), 0.66, -0.15, -0.2)],
  bun: () => [...HAIR.short(), at(new THREE.IcosahedronGeometry(0.42, 1), 0, 0.95, -0.35)],
  pigtails: () => [...HAIR.short(), at(rbox(0.36, 1.1, 0.4, 0.14), -0.92, -0.1, -0.2, 0, -0.22), at(rbox(0.36, 1.1, 0.4, 0.14), 0.92, -0.1, -0.2, 0, 0.22)],
  cap: () => [at(rbox(1.4, 0.5, 1.4, 0.16), 0, 0.5, 0), at(rbox(1.2, 0.12, 0.75, 0.05), 0, 0.34, 0.85)],
  tophat: () => [at(new THREE.CylinderGeometry(1.0, 1.0, 0.12, 24), 0, 0.5, 0), at(new THREE.CylinderGeometry(0.66, 0.62, 1.15, 24), 0, 1.1, 0)],
  bald: () => [],
};

const merge = (list) => mergeGeometries(list.map((g) => { g = g.index ? g.toNonIndexed() : g; return g; }));

const lambert = (color) => new THREE.MeshPhongMaterial({color, shininess: 28, specular: 0x2a2a2a});

const makeTag = (text, color) => {
  const tex = textTexture(512, 128, (g) => {
    g.font = '84px "Lilita One", sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineWidth = 18;
    g.lineJoin = 'round';
    g.strokeStyle = '#15121c';
    g.strokeText(text, 256, 68);
    g.fillStyle = color;
    g.fillText(text, 256, 68);
  });
  const s = new THREE.Sprite(new THREE.SpriteMaterial({map: tex, transparent: true, fog: false}));
  s.scale.set(3.2, 0.8, 1);
  return s;
};

export class Character {
  constructor(spec) {
    this.spec = spec;
    const m = (this.mats = {
      skin: lambert(spec.skin ?? '#f2c493'),
      shirt: lambert(spec.shirt ?? '#3f7fd9'),
      pants: lambert(spec.pants ?? '#2b3f66'),
      shoes: lambert(spec.shoes ?? '#26262c'),
      hair: lambert(spec.hairColor ?? '#4b2d1a'),
    });
    this.baseColors = Object.fromEntries(Object.entries(m).map(([k, v]) => [k, v.color.clone()]));
    this.root = new THREE.Group();
    this.body = new THREE.Group();
    this.root.add(this.body);
    this.scale = spec.size ?? 1;
    this.root.scale.setScalar(this.scale);

    const mesh = (geo, mat, parent, x = 0, y = 0, z = 0) => {
      const o = new THREE.Mesh(geo, mat);
      o.position.set(x, y, z);
      o.castShadow = o.receiveShadow = true;
      parent.add(o);
      return o;
    };
    const pivot = (x, y, parent = this.body) => {
      const p = new THREE.Group();
      p.position.set(x, y, 0);
      p.rotation.order = 'YXZ';
      parent.add(p);
      return p;
    };
    this.body.position.y = 2;
    this.body.rotation.order = 'YXZ';
    mesh(G.torso, m.shirt, this.body, 0, 1, 0);
    this.legL = pivot(-0.5, 0);
    this.legR = pivot(0.5, 0);
    this.armL = pivot(-1.5, 1.6);
    this.armR = pivot(1.5, 1.6);
    for (const l of [this.legL, this.legR]) {
      mesh(G.limb, m.pants, l, 0, -1, 0);
      mesh(G.shoe, m.shoes, l, 0, -1.815, 0.04);
    }
    for (const a of [this.armL, this.armR]) {
      mesh(G.limb, m.skin, a, 0, -0.6, 0);
      mesh(G.sleeve, m.shirt, a, 0, -0.1, 0);
    }
    this.head = pivot(0, 2);
    mesh(G.head, m.skin, this.head, 0, 0.6, 0);
    this.faceMat = new THREE.MeshBasicMaterial({map: faceTexture('neutral', 0, false), transparent: true});
    const face = new THREE.Mesh(G.face, this.faceMat);
    face.position.y = 0.6;
    face.renderOrder = 2;
    this.head.add(face);

    const hair = (HAIR[spec.hair ?? 'short'] || HAIR.short)();
    if (hair.length) mesh(merge(hair), m.hair, this.head, 0, 0.66, 0);
    this.outfit(spec, mesh);
    if (spec.shadow) this.darken();
    if (spec.tag) this.setTag(spec.tag, spec.tagColor);
    this.props = {};
  }

  // a living shadow: the same body as one dark see-through shape without a face
  darken() {
    const ink = new THREE.MeshPhongMaterial({color: '#33236e', emissive: '#0d0726', specular: '#5a48b0', shininess: 12, fog: false});
    this.body.traverse((o) => { if (o.isMesh) { o.material = ink; o.castShadow = o.receiveShadow = false; if (o.geometry === G.face) o.visible = false; } });
    this.shadow = true;
  }

  outfit(spec, mesh) {
    const wear = spec.wear || [];
    const mat = (c) => lambert(c);
    if (wear.includes('tie')) {
      mesh(rbox(0.34, 1.35, 0.1, 0.04), mat(spec.accent ?? '#c62f3b'), this.body, 0, 1.15, 0.53);
      mesh(rbox(0.8, 0.25, 0.1, 0.04), mat('#ffffff'), this.body, 0, 1.88, 0.52);
    }
    if (wear.includes('coat')) {
      for (const s of [-1, 1]) mesh(rbox(0.78, 2.5, 1.14, 0.08), mat(spec.accent2 ?? '#f4f6fa'), this.body, s * 0.67, 0.72, 0);
    }
    if (wear.includes('sash')) {
      const o = mesh(rbox(0.42, 2.35, 1.08, 0.04), mat(spec.accent ?? '#ffd24a'), this.body, 0, 1, 0);
      o.rotation.z = 0.72;
    }
    if (wear.includes('hoodie')) {
      mesh(rbox(1.3, 0.5, 0.5, 0.18), this.mats.shirt, this.body, 0, 1.86, -0.5);
      mesh(rbox(1.2, 0.55, 0.12, 0.05), this.mats.shirt, this.body, 0, 0.52, 0.52);
      for (const s of [-1, 1]) mesh(rbox(0.07, 0.6, 0.07, 0.03), mat('#ffffff'), this.body, s * 0.25, 1.55, 0.54);
    }
    if (wear.includes('stripe')) mesh(rbox(2.04, 0.36, 1.04, 0.03), mat(spec.accent ?? '#ffffff'), this.body, 0, 1.1, 0);
    if (wear.includes('dress')) mesh(new THREE.CylinderGeometry(1.0, 1.35, 1.2, 4).rotateY(Math.PI / 4).scale(1, 1, 0.72), this.mats.shirt, this.body, 0, -0.35, 0);
    if (wear.includes('backpack')) mesh(rbox(1.5, 1.6, 0.65, 0.16), mat(spec.accent ?? '#7a4fd0'), this.body, 0, 1.05, -0.8);
    if (wear.includes('glasses')) {
      const g = [];
      for (const s of [-1, 1]) g.push(new THREE.TorusGeometry(0.2, 0.035, 6, 18).translate(s * 0.25, 0.78, 0.66));
      g.push(new THREE.BoxGeometry(0.14, 0.05, 0.05).translate(0, 0.78, 0.68));
      mesh(merge(g), mat('#1b1b22'), this.head);
    }
    if (wear.includes('badge')) mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.08, 6).rotateX(Math.PI / 2), mat('#ffd24a'), this.body, 0.55, 1.5, 0.54);
    if (wear.includes('moustache')) mesh(rbox(0.62, 0.15, 0.14, 0.06), this.mats.hair, this.head, 0, 0.4, 0.66);
  }

  setTag(text, color = '#ffffff') {
    if (this.tagText === text) return;
    if (this.tag) this.root.remove(this.tag);
    this.tagText = text;
    this.tag = text ? makeTag(text, color) : null;
    if (this.tag) {
      this.tag.position.y = 6.5;
      this.root.add(this.tag);
    }
  }

  // Hand-held props, created on first use.
  holdProp(name) {
    for (const k in this.props) this.props[k].visible = k === name;
    if (!name || this.props[name]) return;
    const g = new THREE.Group();
    const add = (geo, color, x, y, z, basic) => {
      const o = new THREE.Mesh(geo, basic ? new THREE.MeshBasicMaterial({color}) : lambert(color));
      o.position.set(x, y, z);
      o.castShadow = true;
      g.add(o);
    };
    if (name === 'phone') {
      add(rbox(0.55, 0.95, 0.1, 0.04), '#17171c', 0, 0, 0);
      add(new THREE.PlaneGeometry(0.46, 0.8), '#9fe0ff', 0, 0, 0.06, true);
    } else if (name === 'box') {
      add(rbox(1.3, 1.1, 1.1, 0.06), '#c89455', 0, 0, 0);
      add(rbox(0.3, 1.14, 1.14, 0.03), '#e8d29a', 0, 0, 0);
    } else if (name === 'undo') {
      add(new THREE.CylinderGeometry(0.62, 0.7, 0.36, 20), '#e9eef0', 0, 0, 0);
      add(new THREE.CylinderGeometry(0.44, 0.48, 0.3, 20), '#ff3a30', 0, 0.26, 0, true);
    } else if (name === 'torch') {
      add(new THREE.CylinderGeometry(0.14, 0.2, 0.9, 10).rotateX(Math.PI / 2), '#33343c', 0, 0, 0);
      add(new THREE.CircleGeometry(0.2, 12), '#fff3bd', 0, 0, 0.46, true);
    } else {
      add(rbox(1.25, 1.6, 0.12, 0.03), '#d8a94e', 0, 0, 0);
      add(rbox(1.05, 1.35, 0.14, 0.02), '#fbf8ee', 0, 0.02, 0.02);
    }
    g.position.set(0, 1.15, 1.75);
    g.rotation.x = name === 'undo' ? 0.95 : -0.55;
    this.props[name] = g;
    this.body.add(g);
  }

  apply(pose, look) {
    this.body.position.set(0, 2 + pose.y, pose.z);
    this.body.rotation.set(...pose.tilt);
    for (const j of ['armL', 'armR', 'legL', 'legR', 'head']) {
      const [x, y, z] = pose[j];
      this[j].rotation.set(x, y, j === 'head' ? z : -z);
    }
    this.faceMat.map = faceTexture(look.emotion, look.mouth, look.blink);
  }

  // glow: undefined | 'rainbow' | css colour ; amount 0..1
  tint(glow, amount, t) {
    if (this.shadow) return;
    const c = new THREE.Color();
    let i = 0;
    for (const k in this.mats) {
      const m = this.mats[k];
      m.color.copy(this.baseColors[k]);
      m.emissive.setRGB(0, 0, 0);
      if (glow && amount > 0) {
        if (glow === 'rainbow') c.setHSL((((t * 0.35 + i * 0.19) % 1) + 1) % 1, 1, 0.46);
        else c.set(glow);
        m.color.lerp(c, amount);
        m.emissive.copy(c).multiplyScalar(0.12 * amount);
      }
      i++;
    }
  }
}
