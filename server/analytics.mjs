// Channel results: typed in or imported from a YouTube Studio export, never scraped, no passwords.
// Everything stays in data/analytics.json, which is not in Git (the repository is public).
import fs from 'node:fs';
import path from 'node:path';
import {DATA, ROOT} from './compile.mjs';

const FILE = path.join(DATA, 'analytics.json');
const LEARNED = path.join(DATA, 'learned.json');
const HOUR = 36e5;
export const MARKS = {'24h': 24, '72h': 72, '7d': 168, '30d': 720};
export const NUMBERS = ['views', 'likes', 'comments', 'shares', 'subs', 'stayed', 'avgSeconds', 'avgPct', 'ret3s', 'srcShorts', 'srcSearch', 'srcChannel', 'srcOther', 'srcExternal'];
const PERCENT = ['stayed', 'avgPct', 'ret3s', 'srcShorts', 'srcSearch', 'srcChannel', 'srcOther', 'srcExternal'];
export const CHANNEL = ['views', 'watchHours', 'subs', 'engagedViews', 'likes'];

export const parseCsv = (text) => {
  const rows = [[]];
  let cell = '';
  let quoted = false;
  const t = text.replace(/^\uFEFF/, '');
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (quoted) { if (c === '"' && t[i + 1] === '"') { cell += '"'; i++; } else if (c === '"') quoted = false; else cell += c; } else if (c === '"') quoted = true;
    else if (c === ',') { rows.at(-1).push(cell); cell = ''; } else if (c === '\n') { rows.at(-1).push(cell.replace(/\r$/, '')); cell = ''; rows.push([]); } else cell += c;
  }
  rows.at(-1).push(cell);
  const [head, ...body] = rows.filter((r) => r.some((c) => c.trim()));
  return (body || []).map((r) => Object.fromEntries(head.map((h, i) => [h.trim(), (r[i] ?? '').trim()])));
};

// "1,234" -> 1234, "0:33" -> 33, "65%" -> 65, "" -> null (pending, never zero)
export const num = (v) => {
  if (v === null || v === undefined || v === '') return null;
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  const s = String(v).trim().replace(/[,%\s]/g, '');
  if (/^\d+(:\d+)+$/.test(s)) return s.split(':').reduce((a, b) => a * 60 + Number(b), 0);
  return /^-?\d+(\.\d+)?$/.test(s) ? Number(s) : null;
};

const THEME = {'Dystopian / Emotional Rule': 'emotional', 'Superpower / Competition': 'superpower', 'Horror / Dark Secret': 'horror', 'Comedy / Absurd Rule': 'comedy'};
const hookOf = (title, hint = '') => (/in this world/i.test(hint || title) ? 'world' : /in this town/i.test(hint || title) ? 'town' : null);

// One imported row -> {id, title, published, snapshot} or null
export const readRow = (r) => {
  const key = Object.fromEntries(Object.keys(r).map((k) => [k.toLowerCase(), k]));
  const get = (...names) => { for (const n of names) if (key[n] !== undefined) return r[key[n]]; return undefined; };
  if (get('platform') !== undefined) { // research/dataset.csv: only rows read from the owner's own YouTube Studio
    if (!/youtube studio/i.test(get('metrics_source') || '')) return null;
    return {id: r.id, title: r.title, published: r.publish_date, duration: num(r.duration_sec), hook: hookOf('', r.hook_category), theme: THEME[r.theme_category] || 'other', at: r.metrics_collected_at,
      snapshot: {views: num(r.views_or_impressions), likes: num(r.likes), comments: num(r.comments_or_replies), shares: num(r.shares_or_retweets), subs: num(r.subscribers_gained), stayed: num(r.stayed_to_watch_pct), avgSeconds: num(r.average_view_duration_sec), avgPct: num(r.average_percentage_viewed), srcShorts: num(r.shorts_feed_pct)}};
  }
  const id = get('content', 'video', 'video id', 'id');
  if (!/^[\w-]{11}$/.test(id || '')) return null; // also skips the "Total" line
  return {id, title: get('video title', 'title') || id, published: get('video publish time', 'published') || null, duration: num(get('duration')), at: get('at') || null,
    snapshot: {views: num(get('views')), likes: num(get('likes')), comments: num(get('comments added', 'comments')), shares: num(get('shares')), subs: num(get('subscribers gained', 'subscribers', 'subs')),
      stayed: num(get('stayed to watch (%)', 'stayed')), avgSeconds: num(get('average view duration', 'avgseconds')), avgPct: num(get('average percentage viewed (%)', 'average percentage viewed', 'avgpct'))}};
};

const bag = (t) => new Set(t.toLowerCase().match(/[a-z0-9]{3,}/g) || []);
const same = (a, b) => { const x = bag(a); const y = bag(b); return [...x].filter((w) => y.has(w)).length / Math.max(1, Math.max(x.size, y.size)); };
const ledger = () => { try { return JSON.parse(fs.readFileSync(path.join(ROOT, 'episodes.json'), 'utf8')); } catch { return []; } };

const cleanSnap = (s = {}) => Object.fromEntries(NUMBERS.map((k) => { const v = num(s[k]); return [k, v === null || v < (k === 'subs' ? -1e6 : 0) || (PERCENT.includes(k) && v > 100 && k !== 'avgPct') ? null : v]; }));

export const upsert = (db, row, now = Date.now()) => {
  let v = db.videos.find((x) => x.id === row.id);
  if (!v) {
    const ep = ledger().map((e) => [same(e.youtubeTitle || '', row.title || ''), e]).sort((a, b) => b[0] - a[0])[0];
    const e = ep?.[0] >= 0.6 ? ep[1] : null;
    v = {id: row.id, title: row.title || row.id, published: null, duration: row.duration || 60, hook: row.hook ?? e?.hook ?? hookOf(row.title || ''), theme: row.theme || e?.theme || 'other', episode: e?.name || null, score: e?.score ?? null, wpm: e?.wpm ?? null, snapshots: []};
    db.videos.push(v);
  }
  const p = row.published && Date.parse(row.published);
  if (p && !v.published) v.published = new Date(p).toISOString();
  const at = (row.at && Date.parse(row.at)) || now;
  const snap = cleanSnap(row.snapshot);
  if (!Object.values(snap).some((x) => x !== null)) return v;
  const near = v.snapshots.find((s) => Math.abs(Date.parse(s.at) - at) < HOUR);
  if (near) { for (const k of NUMBERS) if (snap[k] !== null) near[k] = snap[k]; } else v.snapshots.push({at: new Date(at).toISOString(), ...snap});
  if (Array.isArray(row.curve) && row.curve.length > 1) (near || v.snapshots.at(-1)).curve = row.curve.map(([a, b]) => [num(a), num(b)]).filter(([a, b]) => a !== null && b !== null).slice(0, 80);
  v.snapshots.sort((a, b) => a.at.localeCompare(b.at));
  return v;
};

export const importText = (db, text, now = Date.now()) => {
  const t = text.trim();
  let rows;
  if (/^[[{]/.test(t)) {
    const j = JSON.parse(t);
    rows = (Array.isArray(j) ? j : j.videos || []).flatMap((v) => (Array.isArray(v.snapshots) ? v.snapshots.map((s) => ({...v, at: s.at, snapshot: s, curve: s.curve})) : [readRow(Object.fromEntries(Object.entries(v).map(([k, x]) => [k, x ?? ''])))]));
  } else rows = parseCsv(text).map(readRow);
  rows = rows.filter((r) => r && /^[\w-]{11}$/.test(r.id || ''));
  rows.forEach((r) => upsert(db, r, now));
  return rows.length;
};

export const load = () => {
  try { return JSON.parse(fs.readFileSync(FILE, 'utf8')); } catch (e) { if (e.code !== 'ENOENT') throw new Error('data/analytics.json is damaged. Rename it to start again.'); }
  const db = {videos: [], channel: []};
  const seed = path.join(ROOT, 'research', 'dataset.csv');
  if (fs.existsSync(seed)) importText(db, fs.readFileSync(seed, 'utf8'));
  return db;
};
export const save = (db) => {
  fs.writeFileSync(`${FILE}.tmp`, JSON.stringify(db, null, 1));
  fs.renameSync(`${FILE}.tmp`, FILE);
  fs.writeFileSync(LEARNED, `${JSON.stringify(learned(db), null, 2)}\n`);
};

const age = (v, s) => (v.published ? (Date.parse(s.at) - Date.parse(v.published)) / HOUR : null);
export const atMark = (v, mark) => { // the snapshot closest to that age, within a quarter of it
  const h = MARKS[mark];
  const c = v.snapshots.map((s) => [Math.abs((age(v, s) ?? 1e9) - h), s]).sort((a, b) => a[0] - b[0])[0];
  return c && c[0] <= h * 0.25 ? c[1] : null;
};
export const median = (a) => { const s = [...a].sort((x, y) => x - y); return s.length ? (s[(s.length - 1) >> 1] + s[s.length >> 1]) / 2 : null; };

export const EXPERIMENTS = [
  {id: 'hook', name: 'Opening words', a: 'In This World', b: 'In This Town', of: (v) => (v.hook === 'world' ? 'a' : v.hook === 'town' ? 'b' : null)},
  {id: 'length', name: 'Length', a: '50 seconds', b: '60 seconds', of: (v) => (Math.abs(v.duration - 50) <= 3 ? 'a' : Math.abs(v.duration - 60) <= 3 ? 'b' : null)},
  {id: 'speed', name: 'Narration speed', a: '225 words a minute', b: '245 words a minute', of: (v) => (!v.wpm ? null : v.wpm < 235 ? 'a' : 'b')},
  {id: 'twist', name: 'Kind of twist', a: 'Emotional', b: 'Horror', of: (v) => (v.theme === 'emotional' ? 'a' : v.theme === 'horror' ? 'b' : null)},
];
const NEED = 10;
// How often would shuffled labels give a gap this big? Fixed random seed, so the answer never flickers.
const chance = (a, b) => {
  const gap = Math.abs(median(a) - median(b));
  const all = [...a, ...b];
  let seed = 7;
  let hits = 0;
  for (let k = 0; k < 1000; k++) {
    for (let i = all.length - 1; i > 0; i--) { seed = (seed * 16807) % 2147483647; const j = seed % (i + 1); [all[i], all[j]] = [all[j], all[i]]; }
    if (Math.abs(median(all.slice(0, a.length)) - median(all.slice(a.length))) >= gap) hits++;
  }
  return hits / 1000;
};
export const experiments = (db, mark = '24h') => EXPERIMENTS.map((x) => {
  const views = {a: [], b: []};
  for (const v of db.videos) { const s = atMark(v, mark); const g = x.of(v); if (g && s?.views !== null && s) views[g].push(s.views); }
  const n = {a: views.a.length, b: views.b.length};
  const med = {a: median(views.a), b: median(views.b)};
  let verdict = `Needs ${NEED} Shorts of each kind at the same age. Now ${n.a} and ${n.b}.`;
  let winner = null;
  if (n.a >= NEED && n.b >= NEED) {
    const p = chance(views.a, views.b);
    if (p < 0.1) { winner = med.a > med.b ? 'a' : 'b'; verdict = `${x[winner]} is ahead at ${mark}.`; } else verdict = 'No clear winner: the difference could be luck.';
  }
  return {id: x.id, name: x.name, a: x.a, b: x.b, n, median: med, winner, verdict};
});
export const learned = (db) => ({note: 'Read by the "new episode" workflow. Only results with at least 10 Shorts per variant appear here.',
  winners: experiments(db).filter((x) => x.winner).map((x) => ({experiment: x.id, use: x[x.winner], medianViews24h: x.median, shorts: x.n}))});

export const summary = (db, now = Date.now()) => ({
  videos: db.videos.map((v) => ({...v, marks: Object.fromEntries(Object.keys(MARKS).map((m) => [m, atMark(v, m)])),
    due: v.published ? Object.keys(MARKS).filter((m) => { const h = (now - Date.parse(v.published)) / HOUR; return !atMark(v, m) && Math.abs(h - MARKS[m]) <= MARKS[m] * 0.25; }) : []}))
    .sort((a, b) => (b.published || '').localeCompare(a.published || '')),
  channel: db.channel, experiments: experiments(db),
});
export const addChannel = (db, body, now = Date.now()) => {
  const row = Object.fromEntries(CHANNEL.map((k) => [k, num(body?.[k])]));
  if (!Object.values(row).some((x) => x !== null)) return false;
  const t = Date.parse(body.at);
  db.channel.push({at: new Date(Number.isFinite(t) ? t : now).toISOString(), ...row});
  db.channel.sort((a, b) => a.at.localeCompare(b.at));
  return true;
};
