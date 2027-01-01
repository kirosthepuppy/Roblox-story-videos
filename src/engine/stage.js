// Plays a compiled episode: render(t) draws the exact frame for time t (seconds).
import * as THREE from 'three';
import {makeMaterials, rng, textTexture} from './builder.js';
import {buildTown, LOCATIONS} from './town.js';
import {buildRoom, ROOMS} from './interiors.js';
import {Character} from './character.js';
import {buildSet, SETS} from './sets.js';
import {makeTruck, moveVehicle, Threads} from './extras.js';
import {Counter, makeThing, moveThing, thingKey} from './things.js';
import {ACTIONS, blend, blinkAt, clamp, ease, lerp} from './poses.js';
import {cameraAt} from './camera.js';

export const PLACES = [...Object.keys(LOCATIONS), ...Object.keys(SETS), ...Object.keys(ROOMS)];

const TIMES = {
  day: {top: '#3f9be8', mid: '#a5dcff', sun: '#fff1d2', sunI: 3.1, dir: [0.5, 0.95, 0.75], sky: '#cfe8ff', ground: '#8aa86a', hemi: 1.55, fog: '#bfe3fb', near: 140, far: 520, glow: 0, win: '#aedcff', lamp: 0},
  sunset: {top: '#4a4a9a', mid: '#ffb070', sun: '#ffb469', sunI: 3.1, dir: [0.85, 0.5, 0.6], sky: '#ffc9a0', ground: '#6f6a5a', hemi: 1.15, fog: '#f6b98a', near: 110, far: 460, glow: 0.7, win: '#ffb26b', lamp: 0},
  dawn: {top: '#5a8fe0', mid: '#ffd9b0', sun: '#ffd9a0', sunI: 3.0, dir: [-0.75, 0.65, 0.7], sky: '#ffe6cf', ground: '#8a9a72', hemi: 1.4, fog: '#fbd9bb', near: 130, far: 500, glow: 0.15, win: '#ffdcae', lamp: 0},
  night: {top: '#070b22', mid: '#2a3570', sun: '#93b2ff', sunI: 1.9, dir: [-0.45, 0.9, 0.65], sky: '#5468b8', ground: '#1e2a3a', hemi: 1.25, fog: '#1d2654', near: 70, far: 330, glow: 1.15, win: '#26357a', lamp: 1},
};

const INDOOR = {
  livingroom: {key: '#ffe2b8', amb: '#ffe9d0', i: 2.3, a: 1.35},
  bedroom: {key: '#ffe2c4', amb: '#dbe3ff', i: 2.1, a: 1.3},
  classroom: {key: '#fff6e0', amb: '#fff6e6', i: 2.3, a: 1.5},
  lab: {key: '#eaf0ff', amb: '#b9c6ee', i: 3.6, a: 2.5},
  hospital: {key: '#ffffff', amb: '#e8f6ff', i: 2.1, a: 1.5},
  storeroom: {key: '#ffe0b0', amb: '#d8c4e6', i: 2.7, a: 1.75},
  shop: {key: '#ffe6bd', amb: '#ffeed6', i: 2.4, a: 1.45},
  cafeteria: {key: '#ffffff', amb: '#f0fff8', i: 2.1, a: 1.45},
  kitchen: {key: '#fff0d2', amb: '#fff3e2', i: 2.2, a: 1.4},
  office: {key: '#ffd9a0', amb: '#d9b8a0', i: 2.2, a: 1.15},
};

const TOWN_COLORS = ['#f0493e', '#3f8fe8', '#f7c52e', '#4fb95a', '#a35fe0', '#ff8a34', '#27bdb4', '#f27bb0'];

export class Stage {
  constructor(canvas, {width, height, pixelRatio = 1, shadows = 2048} = {}) {
    this.renderer = new THREE.WebGLRenderer({canvas, antialias: true, preserveDrawingBuffer: true, powerPreference: 'high-performance'});
    this.renderer.setPixelRatio(pixelRatio);
    this.renderer.setSize(width, height, false);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.BasicShadowMap; // filtered in shading.js
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.Fog('#bfe3fb', 100, 500);
    this.camera = new THREE.PerspectiveCamera(42, width / height, 0.3, 900);
    this.materials = makeMaterials();
    this.rooms = {};
    this.actors = new Map();
    this.papers = new Map();
    this.parcels = [];
    this.dogs = [];
    this.vehicles = [];
    this.balls = [];
    this.shotIndex = -1;

    this.sun = new THREE.DirectionalLight('#fff', 3);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(shadows, shadows);
    this.sun.shadow.bias = -0.0006;
    this.sun.shadow.normalBias = 0.06;
    this.hemi = new THREE.HemisphereLight('#fff', '#888', 1.4);
    this.fill = new THREE.PointLight('#ffd08a', 0, 60, 1.4);
    this.scene.add(this.sun, this.sun.target, this.hemi, this.fill);

    // sky dome with sun/moon and stars, all in one cheap shader
    this.skyU = {top: {value: new THREE.Color()}, mid: {value: new THREE.Color()}, night: {value: 0}, sun: {value: new THREE.Vector3()}};
    this.sky = new THREE.Mesh(
      new THREE.SphereGeometry(800, 24, 16),
      new THREE.ShaderMaterial({
        uniforms: this.skyU, side: THREE.BackSide, depthWrite: false, fog: false,
        vertexShader: 'varying vec3 d; void main(){ d = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
        fragmentShader: `varying vec3 d; uniform vec3 top, mid, sun; uniform float night;
          float h(vec3 p){ return fract(sin(dot(p, vec3(12.99,78.23,37.72))) * 43758.5); }
          void main(){ vec3 n = normalize(d); vec3 c = mix(mid, top, smoothstep(0., .62, n.y));
            float s = max(dot(n, normalize(sun)), 0.); 
            c += mix(vec3(1.,.85,.6) * (pow(s, 24.) * .35), vec3(.8,.88,1.) * (smoothstep(.9965,.9972,s) * .9 + pow(s, 60.) * .25), night);
            vec3 g = floor(n * 90.); float st = step(.9965, h(g)) * smoothstep(.45,.1,length(fract(n * 90.) - .5));
            c += st * night * smoothstep(.05,.3,n.y);
            gl_FragColor = vec4(c, 1.);
            #include <colorspace_fragment>
          }`,
      }),
    );
    this.sky.frustumCulled = false;
    this.sky.renderOrder = 100; // drawn last, only where nothing covers it
    this.scene.add(this.sky);

    this.bits = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({toneMapped: false}), 420);
    this.bits.frustumCulled = false;
    this.bits.visible = false;
    this.scene.add(this.bits);
    const r = rng(7);
    this.seeds = Array.from({length: 420}, () => [r(), r(), r(), r(), r()]);
    const c = new THREE.Color();
    this.seeds.forEach((s, i) => this.bits.setColorAt(i, c.setHSL(s[3], 0.95, 0.6)));
    this.ring = new THREE.Mesh(new THREE.RingGeometry(0.86, 1, 64).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({transparent: true, side: THREE.DoubleSide, depthWrite: false, toneMapped: false}));
    this.ring.visible = false;
    this.scene.add(this.ring);
    this.threads = new Threads(this.scene);
    this.counter = new Counter(this.scene);
    this.things = new Map();
  }

  place(name) {
    if (LOCATIONS[name]) {
      this.town ??= (() => { const g = buildTown(this.materials); this.scene.add(g); return g; })();
      return this.town;
    }
    this.rooms[name] ??= (() => { const g = (SETS[name] ? buildSet : buildRoom)(name, this.materials); this.scene.add(g); return g; })();
    return this.rooms[name];
  }

  character(key, spec) {
    if (!this.actors.has(key)) {
      const c = new Character(spec);
      this.actors.set(key, c);
      this.scene.add(c.root);
    }
    return this.actors.get(key);
  }

  paper(def, key) {
    if (this.papers.has(key)) return this.papers.get(key);
    const tex = textTexture(768, 1024, (g) => {
      g.fillStyle = '#d6a64c';
      g.fillRect(0, 0, 768, 1024);
      g.fillStyle = '#fbf7ea';
      g.fillRect(34, 34, 700, 956);
      g.fillStyle = '#d9d2bf';
      for (let i = 0; i < 9; i++) g.fillRect(90, 640 + i * 34, 588 - (i % 3) * 90, 9);
      g.textAlign = 'center';
      def.lines.forEach((l, i) => {
        g.fillStyle = l.color || '#26222c';
        let s = l.size || 90;
        do { g.font = `${s}px "Lilita One", sans-serif`; s -= 3; } while (g.measureText(l.text).width > 610);
        g.fillText(l.text, 384, 190 + i * 150);
      });
    });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(3, 4), new THREE.MeshLambertMaterial({map: tex}));
    const cover = new THREE.Mesh(new THREE.PlaneGeometry(3, 4).rotateY(Math.PI), new THREE.MeshLambertMaterial({color: '#d6a64c'}));
    cover.position.z = -0.02;
    m.add(cover);
    this.papers.set(key, m);
    this.scene.add(m);
    return m;
  }

  // Loose parcels on the ground: {at: [x, y, z], size, turn, shake}
  parcel(i) {
    if (!this.parcels[i]) {
      const g = new THREE.Group();
      const part = (w, h, d, color) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d).translate(0, h / 2, 0), new THREE.MeshLambertMaterial({color})); m.castShadow = m.receiveShadow = true; g.add(m); return m; };
      part(1, 0.8, 1, '#c89455');
      g.userData.tape = part(0.24, 0.81, 1.02, '#e8d29a');
      this.scene.add(g);
      this.parcels[i] = g;
    }
    return this.parcels[i];
  }

  // A blocky puppy: {at: [x, z], path: [x, z], move: [0, 1], leap, do: 'jump' | 'stand', face, color}
  dog(i) {
    if (!this.dogs[i]) {
      const g = new THREE.Group();
      const fur = new THREE.MeshPhongMaterial({color: '#c98a4b', shininess: 20});
      const dark = new THREE.MeshPhongMaterial({color: '#6b4226', shininess: 20});
      const ink = new THREE.MeshBasicMaterial({color: '#17131a'});
      const pink = new THREE.MeshBasicMaterial({color: '#ff7d8a'});
      const box = (w, h, d, mat, x, y, z, parent = g) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; parent.add(m); return m; };
      const pivot = (x, y, z) => { const p = new THREE.Group(); p.position.set(x, y, z); g.add(p); return p; };
      const belly = box(1, 0.95, 1.8, fur, 0, 1.15, 0);
      box(1.04, 0.5, 0.6, new THREE.MeshPhongMaterial({color: '#d9483b'}), 0, 1.4, 0.72);
      const head = pivot(0, 1.75, 1.05);
      box(1.15, 1.05, 0.95, fur, 0, 0.25, 0.1, head);
      box(0.6, 0.45, 0.45, new THREE.MeshPhongMaterial({color: '#f1dcc0'}), 0, 0.02, 0.75, head);
      box(0.26, 0.18, 0.12, ink, 0, 0.2, 1.0, head);
      box(0.24, 0.3, 0.08, pink, 0, -0.26, 0.9, head);
      const jaw = box(0.5, 0.2, 0.42, new THREE.MeshPhongMaterial({color: '#e0c4a0'}), 0, -0.24, 0.72, head);
      for (const s of [-1, 1]) {
        box(0.17, 0.26, 0.06, ink, s * 0.3, 0.42, 0.59, head);
        box(0.3, 0.75, 0.4, dark, s * 0.68, 0.3, 0.05, head);
      }
      const legs = [[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([x, z]) => { const p = pivot(x * 0.32, 0.75, z * 0.65); box(0.34, 0.75, 0.34, dark, 0, -0.37, 0, p); return p; });
      const tail = pivot(0, 1.5, -0.85);
      box(0.24, 0.85, 0.24, dark, 0, 0.35, -0.15, tail);
      g.userData = {head, legs, tail, jaw, belly};
      this.scene.add(g);
      this.dogs[i] = g;
    }
    return this.dogs[i];
  }

  moveDog(d, g, t, dur, [ox, oy, oz]) {
    const [m0, m1] = d.move || [0, 1];
    const k = d.path ? clamp((t / dur - m0) / (m1 - m0)) : 0;
    const going = d.path && k > 0 && k < 1;
    const end = d.path || d.at;
    const hop = d.do === 'jump' && !going ? Math.abs(Math.sin(t * 7)) * 0.7 : going && !d.leap ? Math.abs(Math.sin(t * 14)) * 0.22 : 0;
    const leap = d.leap ? Math.sin(k * Math.PI) * d.leap + (1 - k) * 1.2 : 0; // out of a box, over the edge, onto the floor
    g.position.set(ox + lerp(d.at[0], end[0], k), oy + (d.y ?? this.floor) + hop + leap, oz + lerp(d.at[1], end[1], k));
    const way = d.path ? Math.atan2(end[0] - d.at[0], end[1] - d.at[1]) : 0;
    g.rotation.set(going && d.leap ? (k - 0.5) * 0.7 : 0, going ? way : ((d.face || 0) * Math.PI) / 180, 0);
    g.scale.setScalar(d.size || 1);
    const {head, legs, tail, jaw, belly} = g.userData;
    belly.scale.set(d.fat || 1, 1 + ((d.fat || 1) - 1) * 0.5, 1); // fat: 1.8 = a very full dog
    const line = d.id && this.shot.lines.find((q) => q.by === d.id && t >= q.start && t < q.end); // a talking dog
    jaw.position.y = -0.24 - (line ? line.env[Math.floor((t - line.start) * 30)] | 0 : 0) * 0.07;
    tail.rotation.set(-0.5, 0, Math.sin(t * 19) * 0.65);
    head.rotation.set(-0.12 + Math.sin(t * 3) * 0.06, Math.sin(t * 1.6) * 0.2, Math.sin(t * 2.3) * 0.14);
    legs.forEach((l, i) => { l.rotation.x = going ? Math.sin(t * 16 + (i === 0 || i === 3 ? 0 : Math.PI)) * 0.8 : hop * (i < 2 ? -0.7 : 0.7); });
  }

  setup(shot, index) {
    this.shotIndex = index;
    this.shot = shot;
    const active = this.place(shot.place);
    this.world = active;
    if (this.town) this.town.visible = this.town === active;
    for (const k in this.rooms) this.rooms[k].visible = this.rooms[k] === active;
    this.outdoor = Boolean(LOCATIONS[shot.place] || SETS[shot.place]);
    this.floor = LOCATIONS[shot.place] ? 0.42 : SETS[shot.place] ? 0.02 : 0.1; // pavement, bare ground, room
    this.origin = LOCATIONS[shot.place] ? LOCATIONS[shot.place].origin : [0, 0, 0];

    const T = TIMES[shot.time] || TIMES.day;
    const night = shot.time === 'night';
    this.sky.visible = this.outdoor;
    this.skyU.top.value.set(T.top);
    this.skyU.mid.value.set(T.mid);
    this.skyU.night.value = night ? 1 : 0;
    this.skyU.sun.value.set(...(night ? [-0.18, 0.42, -0.9] : [0.4, 0.5, -0.8]));
    this.scene.fog.color.set(this.outdoor ? T.fog : '#20242e');
    this.scene.fog.near = this.outdoor ? T.near : 60;
    this.scene.fog.far = this.outdoor ? T.far : 200;
    this.scene.background = this.outdoor ? null : new THREE.Color('#15171d');
    this.materials.glow.emissiveIntensity = T.glow;
    this.materials.glow.color.set(night ? '#5a4a3a' : '#8cc4e8');
    this.materials.sky.color.set(T.win);
    active.userData.clouds?.children.forEach((m) => { m.visible = !night; });
    if (this.outdoor) {
      this.sun.color.set(T.sun);
      this.sun.intensity = T.sunI;
      this.sunDir = new THREE.Vector3(...T.dir).normalize();
      this.hemi.color.set(T.sky);
      this.hemi.groundColor.set(T.ground);
      this.hemi.intensity = T.hemi;
      this.fill.intensity = T.lamp ? 70 : 0;
      this.fill.color.set('#fff0dc');
    } else {
      const L = INDOOR[shot.place];
      const dim = night ? 0.62 : 1;
      this.sun.color.set(L.key);
      this.sun.intensity = L.i * dim;
      this.sunDir = new THREE.Vector3(0.45, 1, 0.75).normalize();
      this.hemi.color.set(L.amb);
      this.hemi.groundColor.set('#7a6a5c');
      this.hemi.intensity = L.a * dim;
      this.fill.intensity = shot.place === 'lab' ? 90 : night ? 110 : 30;
      this.fill.color.set('#ffc983');
    }
    this.fill.visible = this.fill.intensity > 0;

    for (const a of this.actors.values()) a.root.visible = false;
    for (const p of this.papers.values()) p.visible = false;
    this.live = shot.actors.map((a, i) => {
      const spec = {...(a.id ? this.cast[a.id] : {}), ...a.look, ...(a.shadow ? {shadow: true} : {})};
      const key = a.id && !a.look ? `${a.id}${a.shadow ? ':shadow' : ''}` : `${a.id || 'x'}:${JSON.stringify(a.look)}:${i}`;
      const ch = this.character(key, spec);
      ch.root.visible = true;
      ch.setTag(a.tag === undefined ? spec.tag : a.tag, a.tagColor || spec.tagColor);
      const path = a.path ? [...(a.at ? [a.at] : []), ...a.path] : [a.at || [0, 0]];
      const seg = path.slice(1).map((q, k) => Math.hypot(q[0] - path[k][0], q[1] - path[k][1]));
      return {a, ch, path, seg, len: seg.reduce((x, y) => x + y, 0), seed: i * 1.7 + (spec.seed || 0)};
    });
    this.sheets = (shot.papers || []).map((d, i) => { const m = this.paper(d, JSON.stringify(d) + i); m.visible = true; return [d, m]; });
    this.dogs.forEach((g) => { g.visible = false; });
    (shot.dogs || []).forEach((d, i) => { this.dog(i).visible = true; });
    this.parcels.forEach((g) => { g.visible = false; });
    this.vehicles.forEach((g) => { g.visible = false; });
    this.balls.forEach((g) => { g.visible = false; });
    (shot.balls || []).forEach((v, i) => { this.balls[i] ??= (() => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.75, 18, 12), new THREE.MeshPhongMaterial({color: '#e0523f', shininess: 60})); const band = new THREE.Mesh(new THREE.TorusGeometry(0.74, 0.09, 8, 28), new THREE.MeshPhongMaterial({color: '#ffffff'})); m.castShadow = true; m.add(band); this.scene.add(m); return m; })(); this.balls[i].visible = true; });
    for (const g of this.things.values()) g.visible = false;
    (shot.things || []).forEach((d, i) => { const k = thingKey(d, i); if (!this.things.has(k)) { const g = makeThing(d); this.scene.add(g); this.things.set(k, g); } this.things.get(k).visible = true; });
    (shot.vehicles || []).forEach((v, i) => { this.vehicles[i] ??= (() => { const g = makeTruck(v.color); this.scene.add(g); return g; })(); this.vehicles[i].visible = true; });
    (shot.parcels || []).forEach((d, i) => { const g = this.parcel(i); g.visible = true; g.userData.tape.material.color.set(d.tape || '#e8d29a'); });
    if (this.outdoor) {
      // half-size of the shadowed area: big for aerials, tight for character shots
      this.shadowSize = ['crane', 'rise'].includes(shot.camera.move) ? 75 : 30;
    } else this.shadowSize = 21;
    const s = this.sun.shadow.camera;
    s.left = s.bottom = -this.shadowSize;
    s.right = s.top = this.shadowSize;
    s.near = 1;
    s.far = 220;
    s.updateProjectionMatrix();
  }

  // Position, facing and gait of an actor at shot time t.
  motion(l, t, dur) {
    const {a, path, len, seg} = l;
    const [m0, m1] = a.move || [0, 1];
    let d = 0;
    let moving = false;
    if (len) {
      const raw = (t / dur - m0) / (m1 - m0);
      moving = raw > 0 && raw < 1;
      d = clamp(raw) * len;
    }
    let k = 0;
    let rest = d;
    while (k < seg.length - 1 && rest > seg[k]) rest -= seg[k++];
    const A = path[k];
    const B = path[k + 1] || A;
    const u = seg[k] ? rest / seg[k] : 0;
    const walkYaw = len ? Math.atan2(B[0] - A[0], B[1] - A[1]) : 0;
    const speed = len ? len / ((m1 - m0) * dur) : 0;
    return {x: lerp(A[0], B[0], u), z: lerp(A[1], B[1], u), d, moving, walkYaw, speed, end: m1 * dur, start: m0 * dur};
  }

  render(episode, time) {
    this.cast = episode.cast;
    let i = episode.shots.findIndex((s) => time < s.end);
    if (i < 0) i = episode.shots.length - 1;
    const shot = episode.shots[i];
    if (i !== this.shotIndex || shot !== this.shot) this.setup(shot, i);
    const dur = shot.end - shot.start;
    const now = Math.max(0, time - shot.start);
    const t = shot.reverse ? Math.max(0, dur - now) : now; // reverse: the whole scene plays backwards
    const [ox, oy, oz] = this.origin;
    const fx = shot.fx || [];
    const pos = {};

    for (const l of this.live) {
      l.m = this.motion(l, t, dur);
      // y2: floats from y (or the floor) up or down to y2 during lift: [0, 1]
      const [u0, u1] = l.a.lift || [0, 1];
      const base = l.a.y ?? this.floor;
      l.y = l.a.y2 === undefined ? base : lerp(base, l.a.y2, ease((t / dur - u0) / (u1 - u0)));
      if (l.a.float) l.y += Math.sin(t * 2.2 + l.seed) * 0.18;
      const high = l.a.y2 === undefined ? l.a.y || 0 : l.y;
      if (l.a.id) pos[l.a.shadow ? `${l.a.id}-shadow` : l.a.id] = [l.m.x, high + 4.6 * l.ch.scale, l.m.z];
    }
    for (const l of this.live) {
      const {a, ch, m, seed} = l;
      const line = a.id && !a.shadow && shot.lines.find((q) => q.by === a.id && t >= q.start && t < q.end);
      // which action is playing, and what it is blending from
      const acts = a.acts || [{at: 0, do: a.do || 'idle', feel: a.feel}];
      let n = acts.length - 1;
      while (n > 0 && t / dur < acts[n].at) n--;
      const act = acts[n];
      const since = t - act.at * dur;
      const gait = m.speed > 11 ? 'run' : 'walk';
      const ph = (m.d / (gait === 'run' ? 1.7 : 1.15)) / ch.scale + seed;
      const poseOf = (name, tt) => (ACTIONS[name] || ACTIONS.idle)(tt, seed, ph);
      let stand = act.do;
      if (line && ['idle', 'sad', 'look', 'happy'].includes(stand)) stand = 'talk';
      let pose = poseOf(stand, since);
      if (n > 0 && since < 0.28) pose = blend(poseOf(acts[n - 1].do, t), pose, ease(since / 0.28));
      if (l.len && !a.ride) { // ride: carried along, so no walking
        const name = ['sneak', 'sadwalk', 'run'].includes(acts[0].do) ? acts[0].do : gait;
        if (m.moving) pose = poseOf(name, t);
        else if (t >= m.end) pose = blend(poseOf(name, t), poseOf(['sneak', 'sadwalk', 'run', 'walk'].includes(stand) ? 'idle' : stand, t - m.end), ease((t - m.end) / 0.25));
        else pose = poseOf(['run', 'walk', 'sneak', 'sadwalk'].includes(stand) ? 'idle' : stand, t);
      }
      const talk = line ? line.env[Math.floor((t - line.start) * 30)] | 0 : 0;
      const emotion = act.feel || a.feel || 'neutral';
      ch.apply(pose, {emotion, mouth: talk, blink: blinkAt(time, seed)});

      let yaw = 0;
      const face = act.face ?? a.face;
      if (typeof face === 'number') yaw = (face * Math.PI) / 180;
      else if (face && pos[face]) yaw = Math.atan2(pos[face][0] - m.x, pos[face][2] - m.z) * 0.62; // cheat towards camera, as on a stage
      if (l.len) {
        const turn = (x, y, k) => x + (((y - x + Math.PI * 3) % (Math.PI * 2)) - Math.PI) * k;
        const rest = a.stay ? m.walkYaw : yaw;
        yaw = m.moving || t < m.start ? m.walkYaw : turn(m.walkYaw, rest, ease((t - m.end) / 0.35));
      }
      ch.root.position.set(ox + m.x, oy + l.y, oz + m.z);
      ch.root.rotation.y = yaw;
      ch.holdProp(act.hold ?? a.hold);
      const g = act.glow ?? a.glow;
      ch.tint(g, g ? (act.glow && n > 0 ? ease(since / 0.8) : a.glowIn ? ease(t / a.glowIn) : 1) : 0, time);
    }

    for (const [d, m] of this.sheets) {
      const k = ease(t / 0.35);
      m.position.set(ox + d.at[0], oy + d.at[1] - (1 - k) * 1.2, oz + d.at[2]);
      const flip = d.flip ? ease((t / dur - d.flip) / 0.18) : 1;
      m.rotation.set(-0.1 + Math.sin(t * 1.3) * 0.02, (d.yaw || 0) + (1 - flip) * Math.PI + Math.sin(t * 0.9) * 0.05, Math.sin(t) * 0.015);
      m.scale.setScalar(d.scale || 1);
    }

    (shot.dogs || []).forEach((d, i) => this.moveDog(d, this.dogs[i], t, dur, this.origin));
    (shot.parcels || []).forEach((d, i) => {
      const g = this.parcels[i];
      const s = d.size || 1.8;
      // shaking comes in knocks: three hits, then a pause
      const k = d.shake && t > (d.shakeFrom || 0) ? Math.max(0, Math.sin(t * 17)) * (t % 1.3 < 0.75 ? 1 : 0.1) : 0;
      g.position.set(ox + d.at[0], oy + this.floor + d.at[1] + k * 0.35, oz + d.at[2]);
      g.rotation.set(0, d.turn || 0, k * 0.12 * Math.sin(t * 31));
      g.scale.setScalar(s);
    });

    (shot.vehicles || []).forEach((v, i) => moveVehicle(v, this.vehicles[i], t, dur, this.origin, v.y ?? 0.05));
    (shot.balls || []).forEach((v, i) => { // bouncing ball: {at: [x, z], path: [x, z], y}
      const k = clamp(t / dur); const end = v.path || v.at; const x = lerp(v.at[0], end[0], k);
      this.balls[i].position.set(ox + x, oy + (v.y ?? this.floor) + 0.75 + Math.abs(Math.sin(t * 5)) * 1.1 * (1 - k * 0.6), oz + lerp(v.at[1], end[1], k));
      this.balls[i].rotation.set(0.5, 0, -x / 0.75);
    });
    (shot.things || []).forEach((d, i) => moveThing(d, this.things.get(thingKey(d, i)), t, dur, this.origin, this.floor, i));
    this.threads.draw(shot.threads, pos, t, dur, this.origin, this.floor);

    // focus: actor id(s), explicit point, or the middle of everybody
    const on = shot.camera.on;
    let f;
    if (Array.isArray(on) && typeof on[0] === 'number') f = on;
    else {
      const ids = on ? [].concat(on).filter((k) => pos[k]) : [];
      const pts = ids.length ? ids.map((k) => pos[k]) : this.live.map((l) => [l.m.x, (l.a.y || 0) + 4.6 * l.ch.scale, l.m.z]);
      f = pts.length ? [0, 1, 2].map((k) => pts.reduce((s, q) => s + q[k], 0) / pts.length) : [0, 5, 0];
    }
    const hit = fx.includes('shake') ? 0.16 * Math.exp(-t * 2.2) : fx.includes('rumble') ? 0.05 * ease(t / 0.8) : 0;
    const cam = cameraAt({...shot.camera, limit: !this.outdoor}, f, clamp(t / dur), t, hit);
    this.camera.position.set(ox + cam.pos[0], oy + cam.pos[1], oz + cam.pos[2]);
    this.camera.up.set(Math.sin(cam.roll), Math.cos(cam.roll), 0);
    this.camera.lookAt(ox + cam.look[0], oy + cam.look[1], oz + cam.look[2]);
    if (this.camera.fov !== cam.fov) {
      this.camera.fov = cam.fov;
      this.camera.updateProjectionMatrix();
    }
    this.sky.position.copy(this.camera.position);
    this.camera.updateMatrixWorld();
    this.counter.draw(shot.counter, t, dur, this.origin, this.camera);

    const c = this.outdoor ? new THREE.Vector3(ox + f[0], 0, oz + f[2] - (this.shadowSize > 40 ? 10 : 2)) : new THREE.Vector3(0, 0, 2);
    // snap to the shadow texel grid so edges do not shimmer while the camera tracks
    const texel = (this.shadowSize * 2) / this.sun.shadow.mapSize.x;
    c.x = Math.round(c.x / texel) * texel;
    c.z = Math.round(c.z / texel) * texel;
    this.sun.target.position.copy(c);
    this.sun.position.copy(c).addScaledVector(this.sunDir, 90);
    if (this.outdoor) this.fill.position.set(ox + f[0] + 3, 11, oz + f[2] + 5);
    else if (shot.place === 'lab') { this.fill.position.set(0, 8, -1); this.fill.color.setHSL((time * 0.12) % 1, 0.6, 0.7); } else if (shot.place === 'hospital') this.fill.position.set(0, 13, 6); else this.fill.position.set(7, 7.5, -3);
    if (this.world.userData.animate) this.world.userData.animate(t, shot);
    if (this.town) this.town.userData.clouds.position.x = time * 1.6;
    this.effects(fx, t, f, shot);
    this.renderer.toneMappingExposure = 1.0 + (fx.includes('flash') ? 2.2 * Math.exp(-t * 3) : 0);
    this.renderer.render(this.scene, this.camera);
  }

  effects(fx, t, f, shot) {
    const kind = ['confetti', 'burst', 'rain', 'snow', 'sparks', 'fireflies', 'machine', 'fireworks'].find((k) => fx.includes(k));
    this.bits.visible = Boolean(kind);
    this.ring.visible = kind === 'burst' || kind === 'machine';
    if (!kind) return;
    const [ox, , oz] = this.origin;
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    const p = new THREE.Vector3();
    const s = new THREE.Vector3();
    const t0 = kind === 'machine' ? t - 0.85 : t;
    const c = new THREE.Color();
    const plain = kind === 'rain' ? '#a9c6ff' : kind === 'snow' ? '#ffffff' : kind === 'fireflies' ? '#ffe98a' : kind === 'sparks' ? '#ffd27a' : null;
    this.seeds.forEach(([a, b, u, v, w], i) => {
      let size = 0.16 + w * 0.16;
      if (kind === 'rain') {
        p.set(f[0] + (a - 0.5) * 50, 24 - ((t * 46 + b * 24) % 24), f[2] + (u - 0.5) * 46);
        const near = Math.hypot(ox + p.x - this.camera.position.x, oz + p.z - this.camera.position.z) < 6; // no giant drops on the lens
        s.set(near ? 0 : 0.035, near ? 0 : 1.3, near ? 0 : 0.035);
      } else if (kind === 'snow') {
        p.set(f[0] + (a - 0.5) * 44 + Math.sin(t * 1.3 + b * 9) * 1.2, 22 - ((t * (3 + w * 2) + b * 22) % 22), f[2] + (u - 0.5) * 40);
        s.setScalar(0.1 + w * 0.12);
      } else if (kind === 'fireflies') {
        p.set(f[0] + (a - 0.5) * 30 + Math.sin(t + b * 9), 1 + b * 8 + Math.sin(t * 1.4 + a * 9) * 0.6, f[2] + (u - 0.5) * 20);
        s.setScalar(i < 60 ? 0.12 * (0.5 + 0.5 * Math.sin(t * 3 + a * 20)) : 0);
      } else if (kind === 'confetti') {
        p.set(f[0] + (a - 0.5) * 34 + Math.sin(t * 2 + b * 9), 26 - ((t * (4 + w * 4) + b * 26) % 26), f[2] + (u - 0.6) * 34);
        s.set(size * 1.7, size * 1.7, 0.04);
      } else if (kind === 'fireworks') { // seven bursts in the sky, one after another
        const n = i % 7;
        const life = ((t + 0.35 + n * 0.37) % 2.2) - 0.1;
        const ang = a * 6.283;
        const up = Math.acos(2 * b - 1);
        const far = 5.5 * (1 - Math.exp(-3 * Math.max(0, life)));
        p.set(f[0] + ((n * 37) % 23) - 11 + Math.sin(up) * Math.cos(ang) * far, 14 + ((n * 5) % 7) + Math.cos(up) * far - life * life * 1.2, f[2] - 16 + Math.sin(up) * Math.sin(ang) * far);
        s.setScalar(life > 0 ? 0.55 * Math.max(0, 1 - life / 1.8) : 0);
      } else {
        const wait = kind === 'sparks' ? w * 1.5 : a * 0.35;
        const life = kind === 'sparks' ? (t0 + w * 2) % 0.9 : t0 - wait;
        const ang = a * 6.283;
        const sp = (kind === 'sparks' ? 3 : 9) + u * 13;
        const oy = kind === 'machine' ? 9 : f[1];
        const cz = kind === 'machine' ? -5 : f[2];
        p.set((kind === 'machine' ? 0 : f[0]) + Math.cos(ang) * sp * life, oy + (b - 0.25) * 14 * life - 5 * life * life, cz + Math.sin(ang) * sp * life * 0.8);
        s.setScalar(life > 0 ? size * 1.5 * Math.max(0, 1 - life / 2.6) : 0);
      }
      q.setFromEuler(kind === 'rain' ? e.set(0, 0, 0) : e.set(t * (2 + a * 5), t * (1 + b * 5), a * 6));
      p.x += ox;
      p.z += oz;
      this.bits.setMatrixAt(i, m.compose(p, q, s));
      this.bits.setColorAt(i, plain ? c.set(plain) : c.setHSL(kind === 'fireworks' ? ((i % 7) * 0.147) % 1 : v, 0.95, 0.62));
    });
    this.bits.instanceMatrix.needsUpdate = true;
    this.bits.instanceColor.needsUpdate = true;
    if (this.ring.visible) {
      const k = Math.max(0, t0) % 1.6;
      this.ring.position.set(ox + (kind === 'machine' ? 0 : f[0]), 0.7, oz + (kind === 'machine' ? -5 : f[2]));
      this.ring.scale.setScalar(0.01 + k * 26);
      this.ring.material.opacity = t0 > 0 ? Math.max(0, 0.8 - k * 0.6) : 0;
      this.ring.material.color.setHSL((t * 0.7) % 1, 0.95, 0.6);
    }
  }

  dispose() {
    this.renderer.dispose();
  }
}

export {TOWN_COLORS};
