import assert from 'node:assert/strict';
import test from 'node:test';
import {atMark, experiments, importText, learned, num, parseCsv, summary, upsert} from './analytics.mjs';

const T = Date.parse('2026-01-02T00:00:00Z');
test('numbers: commas, times, percents, and blanks stay pending', () => {
  assert.deepEqual(['1,234', '0:33', '0:01:05', '65.0%', '', '-', null].map(num), [1234, 33, 65, 65, null, null, null]);
});
test('a YouTube Studio export is imported, the Total line is skipped', () => {
  const db = {videos: [], channel: []};
  const csv = 'Content,Video title,Video publish time,Duration,Views,Likes,Average percentage viewed (%),Average view duration\r\nTotal,,,,99,9,,\r\nabcdefghijk,"In This World, ""Quoted"" Rule","Jan 1, 2026",60,"1,200",12,,0:00:33\r\n';
  assert.equal(parseCsv(csv).length, 2);
  assert.equal(importText(db, csv, T), 1);
  const [v] = db.videos;
  assert.equal(v.title, 'In This World, "Quoted" Rule');
  assert.equal(v.hook, 'world');
  assert.equal(v.snapshots[0].views, 1200);
  assert.equal(v.snapshots[0].avgSeconds, 33);
  assert.equal(v.snapshots[0].avgPct, null);
  importText(db, csv, T + 6e4);
  assert.equal(v.snapshots.length, 1, 'the same hour is merged');
});
test('other channels in the research file are ignored', () => {
  const db = {videos: [], channel: []};
  assert.equal(importText(db, 'platform,id,title,metrics_source,views_or_impressions\nYouTube Shorts,abcdefghijk,x,,5\n'), 0);
});
test('marks compare Shorts at the same age; winners need 10 of each and a real gap', () => {
  const db = {videos: [], channel: []};
  const add = (i, hook, views) => upsert(db, {id: `video${String(i).padStart(6, '0')}`, title: 't', hook, published: '2026-01-01T00:00:00Z', at: '2026-01-02T01:00:00Z', snapshot: {views}}, T);
  for (let i = 0; i < 9; i++) { add(i, 'world', 1000 + i); add(100 + i, 'town', 100 + i); }
  assert.equal(experiments(db)[0].winner, null);
  assert.equal(learned(db).winners.length, 0);
  add(50, 'world', 1100); add(51, 'town', 90);
  assert.equal(experiments(db)[0].winner, 'a');
  assert.equal(learned(db).winners[0].use, 'In This World');
  assert.equal(atMark(db.videos[0], '72h'), null);
  assert.deepEqual(summary(db, Date.parse('2026-01-04T00:00:00Z')).videos[0].due, ['72h']);
});
