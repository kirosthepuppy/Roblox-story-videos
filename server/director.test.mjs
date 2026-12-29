import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import {validate} from './produce.mjs';
import {segments} from './render.mjs';
import {direct, OPTIONS, revise} from './director.mjs';
import {LIBRARY} from '../src/episodes/cast.js';
import color from '../src/episodes/color-town.js';
import {ACTIONS} from '../src/engine/poses.js';
import {MOVES} from '../src/engine/camera.js';

const make = (text) => direct({id: 'x', title: 'T', narrator: 'af_heart', text});

test('every spoken word survives, dialogue is attributed, places follow the story', () => {
  const s = make('In this town, a girl named Ruby lived alone. "Run!" said her mom. Ruby ran out of her bedroom and into the park.');
  assert.equal(s.cast.girl.name, 'Ruby');
  assert.deepEqual(s.shots.map((x) => x.lines[0].by), ['narrator', 'mom', 'narrator']);
  assert.equal(s.shots[2].place, 'park');
  assert.equal(s.shots[2].plan.action, 'run');
});
test('script style dialogue works', () => {
  const s = make('A boy walked home.\nMayor: Stop right there!');
  assert.equal(s.shots[1].lines[0].by, 'mayor');
});
test('odd input never crashes', () => {
  for (const t of ['one two three four', '"""" !!! ??? a b', '$5 & 90% <b>x</b> (hi) [y] \\ regex.* here', 'Привет мир это тест', `${'word '.repeat(90)}`]) assert.ok(make(t).shots.length > 0, t);
});
test('only known poses, cameras and characters are used', () => {
  for (const a of OPTIONS.actions) assert.ok(ACTIONS[a], a);
  for (const c of OPTIONS.cameras) assert.ok(MOVES[c], c);
  for (const s of [...color.shots, ...make('Everyone cheered in the park. He danced. She cried at home.').shots]) {
    assert.ok(OPTIONS.places.includes(s.place));
    assert.ok(MOVES[s.camera.move]);
    for (const a of s.actors) for (const d of [a.do, ...(a.acts || []).map((x) => x.do)]) assert.ok(!d || ACTIONS[d], d);
  }
  assert.ok(Object.keys(LIBRARY).length > 10);
});
test('phone edits apply, bad values are ignored', () => {
  const s = make('A boy walked home. He cried.');
  const r = revise(s, [{place: 'lab', action: 'dance', camera: 'evil'}, null]);
  assert.equal(r.shots[0].place, 'lab');
  assert.equal(r.shots[0].plan.action, 'dance');
  assert.equal(r.shots[0].camera.move, s.shots[0].camera.move);
});
test('every episode file is valid and unique', async () => {
  const dir = new URL('../src/episodes/', import.meta.url);
  for (const f of fs.readdirSync(dir).filter((x) => x !== 'cast.js')) {
    const {default: s} = await import(new URL(f, dir));
    assert.deepEqual(validate(s, f.replace('.js', '')), [], f);
  }
});
test('segments cover every frame once', () => {
  const shots = [3, 5, 4, 14, 2, 6].reduce((a, d) => [...a, {start: a.at(-1)?.end ?? 0, end: (a.at(-1)?.end ?? 0) + d}], []);
  const s = segments({shots});
  assert.equal(s[0][0], 0);
  assert.equal(s.at(-1)[1], 34 * 30 - 1);
  s.slice(1).forEach((x, i) => assert.equal(x[0], s[i][1] + 1));
});
test('teasers are rejected and phone-made stories end properly', async () => {
  const {default: s} = await import('../src/episodes/color-town-part2.js');
  const bad = {...s, id: 'x-test', shots: s.shots.map((q, i) => (i === s.shots.length - 1 ? {...q, overlay: 'PART 2?'} : q))};
  assert.ok(validate(bad, 'x-test').some((m) => /teasers/.test(m)));
  assert.equal(make('A boy walked home. He smiled.').shots.at(-1).overlay, 'THE END');
});
