// Turns plain story text into a storyboard: who is on screen, where, doing what, from which angle.
import {citizen, LIBRARY} from '../src/episodes/cast.js';

const has = (s, list) => new RegExp(`\\b(${list})\\b`, 'i').test(s);
const firstOf = (s, table) => { // the keyword that appears earliest wins
  let best = null; let at = Infinity;
  for (const [k, list] of table) { const m = s.match(new RegExp(`\\b(${list})\\b`, 'i')); if (m && m.index < at) { at = m.index; best = k; } }
  return best;
};

const PLACE_WORDS = [
  ['cafeteria', 'cafeteria|canteen|lunch|lunchroom'], ['shop', 'bakery|baker|shop|store|bread'], ['kitchen', 'kitchen|dinner|breakfast|fridge'],
  ['forest', 'forest|woods|campfire'], ['crosswalk', 'crosswalk|crossing'],
  ['classroom', 'class|classroom|teacher|desk|lesson|exam|homework'], ['school', 'school|playground|principal|bus'],
  ['bedroom', 'bedroom|bed|slept|sleep|asleep|woke|wakes|dream|dreamed|midnight|closet'],
  ['livingroom', 'home|living room|sofa|couch|inside the house|parents|tv|family'],
  ['hospital', 'hospital|doctor|nurse|baby|sick|scanner'],
  ['lab', 'lab|laboratory|basement|machine|secret room|underground|experiment|portal|lever|robot|tunnel|vault'],
  ['storeroom', 'storeroom|warehouse|attic|storage'], ['office', "office|mayor's|library|police station|desk drawer"], ['townhall', 'town hall|city hall|mayor|plaza|square|government|ceremony|courthouse'],
  ['park', 'park|bridge|river|lake|pond|trees|tree|picnic'], ['house', 'house|porch|front door|yard|garden|neighbor|neighbour|mailbox|knocked'],
  ['street', 'street|road|town|city|sidewalk|walked outside|outside|everyone'],
];
// "ran out of her bedroom and into the park" is set in the park
const destination = (s) => {
  let best = null; let at = -1;
  for (const [k, list] of PLACE_WORDS) for (const m of s.matchAll(new RegExp(`\\b(?:to|into|inside|reached|entered|toward|towards)\\s+(?:the |a |an |his |her |their |old |abandoned )*(${list})\\b`, 'gi'))) if (m.index > at) { at = m.index; best = k; }
  return best;
};
const TIME_WORDS = [
  ['night', 'night|midnight|dark|moon|stars|nightmare|tonight'], ['dawn', 'morning|sunrise|dawn|next day|woke up'],
  ['sunset', 'sunset|evening|dusk'], ['day', 'noon|daytime|afternoon|sunny|lunch'],
];
const ACT_WORDS = [
  ['run', 'ran|run|runs|running|chased|escaped|escape|raced|rushed|fled|hurried'], ['sneak', 'sneaked|snuck|crept|sneaking|tiptoed|hid|hiding|followed'],
  ['walk', 'walked|walk|walks|walking|went|left|arrived|entered|wandered|returned|crossed|came'],
  ['cry', 'cried|cry|crying|tears|wept|sobbed'], ['mock', 'mocked|teased|bullied|made fun|laughed at'], ['laugh', 'laughed|laugh|laughing|giggled|joked'],
  ['shock', 'gasped|shocked|froze|screamed|suddenly|realized|discovered|saw|jumped|surprised|vanished|exploded'],
  ['scared', 'scared|afraid|terrified|trembled|shaking|hide|monster|nightmare'], ['cheer', 'cheered|celebrated|won|happy|free|party|saved|hooray'],
  ['dance', 'danced|dance|dancing'], ['pull', 'pulled|lever|pushed|opened|switch'], ['hold', 'found|letter|note|book|file|map|key|box|picked up|read|photo|phone|gift|picture'],
  ['point', 'pointed|pointed at|blamed|yelled|shouted|ordered|accused'], ['lookup', 'looked up|sky|stared|watched|above|giant|huge'],
  ['look', 'looked|searched|wondered|looking|noticed|waited'], ['think', 'thought|remembered|decided|knew|planned|idea'],
  ['sad', 'sad|alone|lonely|nobody|no one|lost|empty|ignored|avoided|gone|missed|without'],
  ['power', 'glowed|glowing|power|powers|magic|floated|flew|transformed'], ['fall', 'fell|fainted|collapsed|tripped|died'],
  ['wave', 'waved|hello|goodbye|greeted|smiled|met'], ['talk', 'said|told|whispered|asked|explained|replied|warned'],
];
const FEEL = {cry: 'crying', mock: 'laughing', laugh: 'laughing', shock: 'shocked', scared: 'scared', cheer: 'happy', dance: 'laughing', pull: 'angry', hold: 'worried', point: 'angry', lookup: 'shocked', look: 'worried', think: 'neutral', sad: 'sad', power: 'happy', fall: 'scared', wave: 'happy', run: 'scared', sneak: 'worried', walk: 'neutral', talk: 'neutral', idle: 'neutral', proud: 'smug', sleep: 'sleepy'};
const FEEL_WORDS = [['angry', 'angry|furious|mad|hated|yelled|rage'], ['happy', 'happy|smiled|joy|excited|loved|proud|free'], ['sad', 'sad|lonely|alone|sorry|hurt'], ['crying', 'cried|tears|sobbed'], ['scared', 'scared|afraid|terrified|fear|danger|monster'], ['shocked', 'shocked|gasped|suddenly|realized|impossible|screamed'], ['smug', 'evil|lied|grinned|smirked|secretly']];
const ROLE_WORDS = [
  ['boy', 'boy|son|brother|kid|child'], ['girl', 'girl|daughter|sister'], ['mom', 'mom|mother|mum|mommy'], ['dad', 'dad|father|daddy'], ['teacher', 'teacher|principal'],
  ['doctor', 'doctor|scientist|nurse'], ['police', 'police|officer|cop|guard|guards|sheriff'], ['mayor', 'mayor|king|president|leader|boss'], ['bully', 'bully|bullies'],
  ['friend', 'friend|classmate'], ['granny', 'grandma|grandmother|old woman|old lady|witch'], ['oldman', 'grandpa|grandfather|old man'], ['stranger', 'stranger|man|villain|monster|shadow|figure|creature|kidnapper'],
];
const CROWD = 'everyone|everybody|people|town|citizens|crowd|neighbors|neighbours|kids|students|children|villagers|they all|all of them|families';
const NOT_NAMES = new Set('In The A An But And So Then One When Every Everyone He She They It His Her Their This That There At On If No Nobody After Before Until As By For From With Now Suddenly Finally Instead Because What Why Who How Where You We I My Our Your Its Even Still Just Only Not All Some Later Next Inside Outside Behind Under Years Days Hours Once Town Hall Monday Tuesday Wednesday Thursday Friday Saturday Sunday Mom Dad Mayor Teacher Doctor Officer Mr Mrs Ms Yes Oh Hey Go Come Stop Please Never Always Each Most Many Two Three'.split(' '));

export const OPTIONS = {
  actions: ['idle', 'walk', 'run', 'sneak', 'talk', 'point', 'wave', 'laugh', 'mock', 'cry', 'sad', 'shock', 'scared', 'cheer', 'dance', 'think', 'look', 'lookup', 'hold', 'proud', 'power', 'pull', 'fall', 'shield', 'brace', 'reach', 'hug', 'shrug', 'nod', 'kneel', 'duck', 'jump'],
  emotions: ['neutral', 'happy', 'sad', 'crying', 'angry', 'scared', 'shocked', 'worried', 'smug', 'laughing', 'sleepy'],
  cameras: ['push', 'pull', 'orbit', 'close', 'low', 'high', 'track', 'chase', 'crane', 'rise', 'snap', 'pan', 'static'],
  times: ['day', 'sunset', 'night', 'dawn'],
  places: ['street', 'house', 'school', 'townhall', 'park', 'livingroom', 'bedroom', 'classroom', 'hospital', 'lab', 'office', 'storeroom', 'bridge', 'crosswalk', 'forest', 'shop', 'cafeteria', 'kitchen'],
};
const OUTDOOR = ['street', 'house', 'school', 'townhall', 'park', 'forest', 'crosswalk', 'bridge'];

// `plan` is the small, phone-editable description of a shot; stageShot expands it into full blocking.
export const stageShot = (plan, lines, i, cast) => {
  const out = OUTDOOR.includes(plan.place);
  const who = plan.who.filter((k) => cast[k]).slice(0, 3);
  const actors = [];
  const go = ['walk', 'run', 'sneak'].includes(plan.action);
  const spots = who.length === 1 ? [[0, 1]] : who.length === 2 ? [[-1.9, 1.2], [1.9, 0.3]] : [[0, 1.8], [-3.4, -0.6], [3.4, -0.6]];
  const talker = lines.find((l) => l.by !== 'narrator')?.by;
  who.forEach((id, k) => {
    const lead = k === 0;
    const a = {id, at: spots[k], feel: lead ? plan.emotion : id === talker ? 'angry' : 'worried', do: lead ? plan.action : id === talker ? 'talk' : 'idle'};
    if (who.length > 1) a.face = who[k ? 0 : 1];
    if (go && lead) {
      const dir = i % 2 ? -1 : 1;
      const far = plan.action === 'run' ? 11 : 6;
      a.at = [-dir * far * (out ? 1 : 0.7), 1.6];
      a.path = [[dir * far * (out ? 0.8 : 0.4), 1.6]];
      a.stay = true;
    } else if (go) a.at = [k === 1 ? -5 : 5, -2.6];
    if (plan.action === 'hold' && lead) a.hold = 'file';
    if (plan.action === 'power' && lead) { a.glow = 'rainbow'; a.glowIn = 1; }
    // a small beat of reaction keeps longer shots alive
    if (lead && ['idle', 'talk', 'look', 'think'].includes(plan.action) && plan.twist) { a.acts = [{at: 0, do: plan.action, feel: plan.emotion}, {at: 0.6, do: 'shock', feel: 'shocked'}]; }
    actors.push(a);
  });
  if (plan.crowd) {
    const aerial = ['crane', 'rise'].includes(plan.camera) && out;
    const rows = aerial
      ? Array.from({length: 10}, (_, k) => [-14 + k * 3.1, ((k * 7) % 5) * 0.8 - 2])
      : [[-5.4, -2.2], [5.4, -2.2], [-2.6, -3], [2.6, -3], [-8.4, -1], [8.4, -1]].slice(0, out ? 6 : 4);
    rows.forEach((p, k) => {
      const a = {look: citizen(k + i * 3), at: p, feel: plan.emotion === 'happy' ? 'happy' : k % 2 ? 'neutral' : 'worried', do: ['cheer', 'dance', 'laugh', 'mock'].includes(plan.action) ? plan.action : k % 2 ? 'look' : 'idle'};
      if (aerial) { const d = k % 2 ? 1 : -1; a.path = [[p[0] + d * 9, p[1]]]; a.stay = true; a.do = 'walk'; a.feel = 'happy'; } else if (who[0]) a.face = who[0];
      actors.push(a);
    });
  }
  const n = who.length;
  const cam = {move: plan.camera};
  if (n && !(plan.camera === 'crane' && out)) cam.on = go || n === 1 ? who[0] : who;
  if (n > 1 && !go) Object.assign(cam, {close: {d: 12, d2: 10}, push: {d: 21, d2: n > 2 ? 18 : 13}, orbit: {d: n > 2 ? 21 : 16}, low: {d: 14, d2: 12}, static: {d: 16}, pull: {d: 13, d2: 21}, track: {d: 16}, chase: {d: 15}}[plan.camera] || {});
  if (!n && plan.camera !== 'crane') Object.assign(cam, {on: [0, 4.6, 0], d: 24});
  if (plan.camera === 'crane') Object.assign(cam, out ? {on: [0, 5, 0], d: 62, h: 34, d2: 24, h2: 4} : {d: 22, h: 8, d2: 14, h2: 1});
  if (plan.camera === 'rise' && !out) Object.assign(cam, {d2: 20, h: 8});
  if (i % 2 && !['crane', 'rise'].includes(plan.camera)) cam.a = -({push: 0.35, close: 0.3, low: 0.35, track: 0.5, chase: 0.45, static: 0.25, pull: -0.35, orbit: 0.75, high: 0.5}[plan.camera] || 0.3);
  return {
    place: plan.place, time: plan.time, mood: plan.mood, sfx: plan.sfx, fx: plan.fx, hold: plan.hold, overlay: plan.overlay,
    lines, actors, camera: cam, plan,
  };
};

const splitLong = (s) => {
  const w = s.split(/\s+/);
  if (w.length <= 17) return [s];
  let best = -1; let score = Infinity;
  for (let i = 4; i < w.length - 4; i++) {
    const cut = /[,;:]$/.test(w[i - 1]) ? 0 : /^(and|but|because|so|then|while|until|when|who|that)$/i.test(w[i]) ? 3 : 99;
    const d = cut + Math.abs(i - w.length / 2);
    if (d < score) { score = d; best = i; }
  }
  if (score > 90 && w.length < 26) return [s]; // no natural pause: keep it whole
  return [...splitLong(w.slice(0, best).join(' ')), ...splitLong(w.slice(best).join(' '))];
};

export const direct = ({id, title, text, narrator}) => {
  const src = text.replace(/[“”]/g, '"').replace(/[‘’]/g, "'").replace(/[*_#<>]/g, '').replace(/\s+\n/g, '\n').trim();
  const cast = {};
  const order = [];
  const names = {}; // "Max" -> cast id
  const include = (role) => { if (!cast[role]) { cast[role] = {...LIBRARY[role]}; order.push(role); } return role; };

  // "a boy named Max", then any other repeated or mid-sentence capitalised name
  for (const m of src.matchAll(/\b(\w+)\s+(?:named|called)\s+([A-Z][a-z]+)/g)) {
    const role = firstOf(m[1], ROLE_WORDS) || 'boy';
    if (!names[m[2]]) { include(role); cast[role].name = m[2]; names[m[2]] = role; }
  }
  const count = {};
  for (const m of src.matchAll(/(^|[^.!?"\n]\s)([A-Z][a-z]{2,})\b/g)) if (!NOT_NAMES.has(m[2])) count[m[2]] = (count[m[2]] || 0) + 1;
  for (const n of Object.keys(count).sort((a, b) => count[b] - count[a]).slice(0, 5)) {
    if (names[n]) continue;
    const near = src.match(new RegExp(`\\b${n}\\b[^.!?]{0,60}\\b(she|her|he|his|him)\\b`, 'i'))?.[1]?.toLowerCase();
    const pool = near && /^(she|her)$/.test(near) ? ['girl', 'mom', 'friend'] : ['boy', 'friend', 'bully', 'girl'];
    const role = pool.find((r) => !cast[r]);
    if (role) { include(role); cast[role].name = n; names[n] = role; }
  }
  const mentioned = (s) => {
    const found = [];
    for (const [n, r] of Object.entries(names)) { const at = s.search(new RegExp(`\\b${n}\\b`)); if (at >= 0) found.push([at, r]); }
    for (const [r, list] of ROLE_WORDS) { const at = s.search(new RegExp(`\\b(${list})\\b`, 'i')); if (at >= 0 && !(r === 'boy' && has(s, 'every (boy|kid|child)'))) found.push([at, r]); }
    return [...new Set(found.sort((a, b) => a[0] - b[0]).map((x) => x[1]))];
  };
  const hero = mentioned(src).find((r) => ['boy', 'girl'].includes(r)) || Object.values(names)[0] || mentioned(src)[0] || 'boy';
  include(hero);

  // beats: narration sentences and quoted or "Name: ..." dialogue
  const beats = [];
  for (const para of src.split(/\n+/)) {
    const script = para.match(/^\s*([A-Za-z ]{2,18}):\s*(.+)$/);
    const speaker = script && (names[script[1].trim()] || firstOf(script[1], ROLE_WORDS));
    if (speaker) { include(speaker); beats.push({by: speaker, text: script[2].replace(/"/g, ''), ctx: ''}); continue; }
    const parts = para.split(/"([^"]+)"/);
    parts.forEach((p, k) => {
      if (k % 2) {
        if (!/[\p{L}\p{N}]/u.test(p)) return;
        const around = `${parts[k - 1].split(/[.!?]/).pop()} ${(parts[k + 1] || '').split(/[.!?]/)[0]}`;
        const by = mentioned(around)[0] || (has(around, 'he|she|I') ? hero : null);
        if (by && /\b(said|says|asked|whispered|yelled|shouted|screamed|replied|told|cried|laughed|warned|answered|begged|explained)\b/i.test(around)) { include(by); beats.push({by, text: p.trim().replace(/,$/, '.'), ctx: around}); } else beats.push({by: 'narrator', text: p.trim(), ctx: ''});
        return;
      }
      for (let s of p.match(/[^.!?]+[.!?]*/g) || []) {
        s = s.trim();
        if (!/[\p{L}\p{N}]/u.test(s)) continue;
        // drop leftover speech tags such as `said his mom.`
        if ((k > 0 || k < parts.length - 1) && s.split(/\s+/).length <= 5 && has(s, 'said|says|asked|whispered|yelled|shouted|screamed|replied|cried|answered|warned')) continue;
        for (const q of splitLong(s)) beats.push({by: 'narrator', text: q, ctx: ''});
      }
    });
  }

  let place = 'street';
  let time = 'day';
  let lastCam = '';
  const wheel = ['push', 'orbit', 'low', 'pull', 'close', 'static', 'high'];
  const shots = beats.map((b, i) => {
    const s = `${b.text} ${b.ctx}`;
    if (b.by === 'narrator') {
      place = destination(s) || firstOf(s, i ? PLACE_WORDS.slice(0, -1) : [['townhall', 'town|city|village|everyone'], ...PLACE_WORDS]) || (has(s, 'outside|street|road') ? 'street' : place);
      time = firstOf(s, TIME_WORDS) || time;
    }
    const last = i === beats.length - 1;
    const twist = has(s, 'but|suddenly|realized|secret|lied|truth|never|until|wasn\'t|actually|vanished|dead|gone');
    let who = mentioned(s).filter((r) => include(r));
    const crowd = has(s, CROWD);
    if (b.by !== 'narrator') { const other = who.find((r) => r !== b.by) || (b.by !== hero ? hero : null); who = [b.by, ...(other ? [other] : [])]; } else if (!who.length && (!crowd || has(s, 'he|him|his|she|her'))) who = [hero];
    const action = b.by !== 'narrator' ? (has(b.ctx, 'yelled|shouted|screamed') ? 'point' : has(b.ctx, 'laughed') ? 'mock' : 'talk') : firstOf(s, ACT_WORDS) || 'idle';
    const emotion = firstOf(s, FEEL_WORDS) || FEEL[action] || 'neutral';
    const scary = time === 'night' || ['lab', 'office'].includes(place);
    const mood = ['happy', 'laughing'].includes(emotion) ? 'happy' : ['sad', 'crying'].includes(emotion) ? 'sad' : action === 'power' ? 'epic' : scary ? (twist ? 'dark' : 'tense') : twist ? 'tense' : 'wonder';
    let camera = i === 0 ? 'crane' : ['run', 'walk', 'sneak'].includes(action) ? (action === 'run' ? 'chase' : 'track') : twist ? 'push' : wheel[(i * 3 + b.text.length) % wheel.length];
    if (camera === lastCam && camera !== 'track' && camera !== 'chase') camera = wheel[(wheel.indexOf(camera) + 2) % wheel.length];
    lastCam = camera;
    const fx = [action === 'power' ? 'burst' : null, ['cheer', 'dance'].includes(action) ? 'confetti' : null, has(s, 'rain|storm') && OUTDOOR.includes(place) ? 'rain' : has(s, 'snow|snowed|blizzard') && OUTDOOR.includes(place) ? 'snow' : null, has(s, 'exploded|crashed|shook|earthquake') ? 'shake' : null, action === 'pull' && place === 'lab' ? 'machine' : null].filter(Boolean);
    const plan = {place, time, who, action, emotion, camera, crowd: crowd || i === 0, twist, mood, fx, sfx: twist ? 'hit' : action === 'power' ? 'rise' : has(s, 'exploded|crashed') ? 'boom' : undefined, ...(last ? {hold: 1.2, overlay: 'THE END'} : {})};
    return stageShot(plan, [{by: b.by, text: b.text}], i, cast);
  });
  return {id, title, narrator, cast, shots, sourceText: text, auto: true};
};

const pickFrom = (v, list, old) => (list.includes(v) ? v : old);
// Apply phone edits to an auto-made storyboard.
export const revise = (story, edits) => ({
  ...story,
  shots: story.shots.map((s, i) => {
    const e = edits[i];
    if (!e || !s.plan) return s;
    const plan = {...s.plan, place: pickFrom(e.place, OPTIONS.places, s.plan.place), time: pickFrom(e.time, OPTIONS.times, s.plan.time), action: pickFrom(e.action, OPTIONS.actions, s.plan.action), emotion: pickFrom(e.emotion, OPTIONS.emotions, s.plan.emotion), camera: pickFrom(e.camera, OPTIONS.cameras, s.plan.camera)};
    const text = typeof e.text === 'string' && /[\p{L}\p{N}]/u.test(e.text) ? e.text.slice(0, 400) : s.lines[0].text;
    return stageShot(plan, [{by: s.lines[0].by, text}], i, story.cast);
  }),
});
