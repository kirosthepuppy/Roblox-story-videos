import {useEffect, useState} from 'react';
import {api} from './api.js';
import {Bars, fmt, Line} from './charts.jsx';

const THEMES = {emotional: 'Emotional', superpower: 'Superpower', horror: 'Horror', comedy: 'Comedy', other: 'Other'};
const HOOKS = {world: 'In This World', town: 'In This Town'};
const FIELDS = [['views', 'Views'], ['likes', 'Likes'], ['comments', 'Comments'], ['shares', 'Shares'], ['subs', 'Subscribers gained'], ['stayed', 'Stayed to watch %'], ['avgSeconds', 'Average view (0:33)'], ['avgPct', 'Average % viewed'], ['ret3s', 'Still watching at 3s %'],
  ['srcShorts', 'From Shorts feed %'], ['srcSearch', 'From search %'], ['srcChannel', 'From channel pages %'], ['srcOther', 'From other YouTube %'], ['srcExternal', 'From outside YouTube %']];
const MARKS = [['24h', '24 hours'], ['72h', '72 hours'], ['7d', '7 days'], ['30d', '30 days']];
const short = (t) => t.replace(/\s*\(Full Ending\)/i, '').replace(/^in this (world|town),?\s*/i, '').replace(/^(.{40}\S*)\s.+$/, '$1…');
const day = (t) => new Date(t).toLocaleString('en-US', {month: 'short', day: 'numeric', hour: 'numeric'});
const mid = (a) => { const s = a.filter((x) => x !== null && x !== undefined).sort((x, y) => x - y); return s.length ? (s[(s.length - 1) >> 1] + s[s.length >> 1]) / 2 : null; };
const mmss = (s) => (s === null || s === undefined ? 'pending' : `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`);
const videoId = (s) => (s.match(/(?:shorts\/|v=|youtu\.be\/)([\w-]{11})/) || s.match(/^\s*([\w-]{11})\s*$/) || [])[1] || '';

const Reading = ({video, save, busy}) => {
  const [f, setF] = useState({});
  const [link, setLink] = useState('');
  const [title, setTitle] = useState('');
  const [published, setPublished] = useState('');
  const [curve, setCurve] = useState('');
  const set = (k) => (e) => setF({...f, [k]: e.target.value});
  const id = video?.id || videoId(link);
  const go = () => save({id, title: video?.title || title, published: video?.published || (published ? new Date(published).toISOString() : null), snapshot: f,
    curve: curve.trim() ? curve.split(/[\n;]+/).map((l) => l.trim().split(/[\s,]+/)).filter((p) => p.length === 2) : undefined}).then((ok) => ok && setF({}));
  return (
    <div className="job">
      {video ? null : <>
        <label htmlFor="lnk">Link to the Short</label><input id="lnk" value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://youtube.com/shorts/..." autoCapitalize="off" autoCorrect="off" />
        <label htmlFor="ttl">Title</label><input id="ttl" value={title} onChange={(e) => setTitle(e.target.value)} />
        <label htmlFor="pub">When it was published</label><input id="pub" type="datetime-local" value={published} onChange={(e) => setPublished(e.target.value)} /></>}
      <p>Leave a box empty if Studio does not show the number yet.</p>
      <div className="grid">{FIELDS.map(([k, n]) => <label key={k}>{n}<input inputMode={k === 'avgSeconds' ? 'text' : 'decimal'} value={f[k] || ''} onChange={set(k)} /></label>)}</div>
      <label>Retention curve (optional)<textarea style={{minHeight: 80}} value={curve} onChange={(e) => setCurve(e.target.value)} placeholder={'one per line: second, percent\n0, 100\n3, 71'} /></label>
      <button className="go" disabled={busy || !id} onClick={go}>Save numbers</button>
    </div>
  );
};

const Video = ({v, save, busy}) => {
  const [open, setOpen] = useState(false);
  const last = v.snapshots.at(-1) || {};
  const curve = v.snapshots.filter((s) => s.curve).at(-1)?.curve;
  return (
    <div className="shot">
      <button type="button" className="row" onClick={() => setOpen(!open)}>{short(v.title)}<span>{fmt(last.views)} views</span></button>
      {v.due.length ? <p className="due">Time to enter the {v.due.join(' and ')} numbers.</p> : null}
      {open ? <>
        <div className="scroll"><table><thead><tr><th>At age</th>{MARKS.map(([k, n]) => <th key={k}>{n}</th>)}<th>Latest</th></tr></thead><tbody>
          {[['Views', 'views', fmt], ['Likes per 100 views', null, null], ['Stayed', 'stayed', (x) => fmt(x, '%')], ['Swiped away', 'stayed', (x) => (x === null || x === undefined ? 'pending' : fmt(100 - x, '%'))], ['Average view', 'avgSeconds', mmss], ['Average % viewed', 'avgPct', (x) => fmt(x, '%')], ['Watching at 3s', 'ret3s', (x) => fmt(x, '%')], ['Subscribers', 'subs', fmt], ['Shorts feed', 'srcShorts', (x) => fmt(x, '%')]].map(([n, k, show]) => (
            <tr key={n}><td>{n}</td>{[...MARKS.map(([m]) => v.marks[m]), v.snapshots.at(-1)].map((s, i) => <td key={i}>{!s ? 'pending' : k ? show(s[k]) : s.views && s.likes !== null ? fmt((s.likes / s.views) * 100) : 'pending'}</td>)}</tr>))}
        </tbody></table></div>
        {v.score ? <p>Editorial score before publishing: {v.score}/100.</p> : null}
        <Line title="Views over time" points={v.snapshots.filter((s) => s.views !== null).map((s) => ({x: Date.parse(s.at), y: s.views}))} xText={day} xName="When" yName="Views" />
        <Line title="Who is still watching" points={(curve || []).map(([x, y]) => ({x, y}))} unit="%" xText={(x) => `${Math.round(x)}s`} xName="Second" yName="Still watching" max={100} />
        <Reading video={v} save={save} busy={busy} />
      </> : null}
    </div>
  );
};

export const Results = () => {
  const [d, setD] = useState(null);
  const [error, setError] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [add, setAdd] = useState(false);
  const [ch, setCh] = useState({});
  const [mark, setMark] = useState('latest');
  useEffect(() => { api('/api/results').then(setD).catch((e) => setError(e.message)); }, []);
  const send = async (url, body, done) => {
    setBusy(true); setError(''); setNote('');
    try { const r = await api(url, 'POST', body); setD(r); setNote(done(r)); return true; } catch (e) { setError(e.message); return false; } finally { setBusy(false); }
  };
  const save = (body) => send('/api/results/video', body, () => 'Numbers saved.');
  const file = async (e) => { const f = e.target.files[0]; e.target.value = ''; if (f) await send('/api/results/import', {text: await f.text()}, (r) => `${r.imported} Shorts read from the file.`); };
  if (!d) return <p className={error ? 'err' : ''}>{error || 'Loading…'}</p>;
  const at = (v) => (mark === 'latest' ? v.snapshots.at(-1) : v.marks[mark]) || {};
  const total = d.channel.at(-1);
  const group = (names, of) => Object.entries(names).map(([k, label]) => { const vs = d.videos.filter((v) => of(v) === k && at(v).views !== null && at(v).views !== undefined); return {key: k, label: `${label} (${vs.length})`, value: mid(vs.map((v) => at(v).views)), n: vs.length}; }).filter((r) => r.n);
  const rows = (f, more) => d.videos.map((v) => ({key: v.id, label: short(v.title), value: f(at(v)) ?? null, more: more?.(v)}));
  const src = [['srcShorts', 'Shorts feed'], ['srcSearch', 'YouTube search'], ['srcChannel', 'Channel pages'], ['srcOther', 'Other YouTube'], ['srcExternal', 'Outside YouTube']].map(([k, label]) => ({key: k, label, value: mid(d.videos.map((v) => at(v)[k]))}));
  return (
    <>
      <p>Your own YouTube Studio numbers. You type them in or import a file. This page never asks for a password.</p>
      {error ? <p className="err" role="alert">{error}</p> : null}
      {note ? <p role="status">{note}</p> : null}
      {total ? <><h2>Channel</h2><div className="tiles">{[['views', 'Views'], ['subs', 'Subscribers'], ['watchHours', 'Watch hours'], ['likes', 'Likes'], ['engagedViews', 'Engaged views']].map(([k, n]) => <div key={k}><b>{fmt(total[k])}</b><span>{n}</span></div>)}</div><p>As of {day(total.at)}.</p>
        {d.channel.length > 1 ? <Line title="Channel views" points={d.channel.filter((c) => c.views !== null).map((c) => ({x: Date.parse(c.at), y: c.views}))} xText={day} xName="When" yName="Views" /> : null}</> : null}
      <h2>Compare Shorts</h2>
      <label htmlFor="mark">Numbers from</label>
      <select id="mark" value={mark} onChange={(e) => setMark(e.target.value)}><option value="latest">Latest reading (different ages)</option>{MARKS.map(([k, n]) => <option key={k} value={k}>{n} after publishing</option>)}</select>
      <Bars title="Views" what="Views" rows={rows((s) => s.views, (v) => v.title)} />
      <Bars title="Likes per 100 views" what="Likes per 100 views" rows={rows((s) => (s.views && s.likes !== null ? (s.likes / s.views) * 100 : null))} />
      <Bars title="Stayed to watch" note="The rest swiped away." what="Stayed" unit="%" rows={rows((s) => s.stayed, (v) => (at(v).stayed ? `${fmt(100 - at(v).stayed, '%')} swiped away` : null))} />
      <Bars title="Average view, in seconds" what="Seconds" unit="s" rows={rows((s) => s.avgSeconds)} />
      <Bars title="Median views by opening words" note="Number of Shorts in brackets." what="Median views" rows={group({...HOOKS, none: 'No rule first'}, (v) => v.hook || 'none')} />
      <Bars title="Median views by theme" what="Median views" rows={group(THEMES, (v) => v.theme)} />
      <Bars title="Where viewers come from" note="Middle value across your Shorts." what="Share" unit="%" rows={src} />
      {d.videos.some((v) => v.score) ? <Bars title="Editorial score and what happened" note="The score is an opinion given before publishing. Tap a bar for its views." what="Score" rows={d.videos.filter((v) => v.score).map((v) => ({key: v.id, label: short(v.title), value: v.score, more: `${fmt(at(v).views)} views`}))} /> : null}
      <h2>Tests</h2>
      <p>One thing at a time, compared 24 hours after publishing. A winner is only named with 10 Shorts of each kind and a gap that is unlikely to be luck. Winners are then used for new stories.</p>
      {d.experiments.map((x) => <div className="job" key={x.id}><strong>{x.name}: {x.a} or {x.b}</strong><p>{x.verdict}</p>{x.median.a !== null || x.median.b !== null ? <p>Median views: {fmt(x.median.a)} and {fmt(x.median.b)}.</p> : null}</div>)}
      <h2>Each Short</h2>
      {d.videos.map((v) => <Video key={v.id} v={v} save={save} busy={busy} />)}
      <h2>Add numbers</h2>
      <button onClick={() => setAdd(!add)}>{add ? 'Close' : 'Add a new Short'}</button>
      {add ? <Reading save={save} busy={busy} /> : null}
      <label className="btn" htmlFor="csv">Import a file from YouTube Studio</label>
      <input id="csv" className="hide" type="file" accept=".csv,.json,text/csv,application/json" onChange={file} />
      <a className="btn" href="/api/results/export" download>Save a backup</a>
      <details className="job"><summary>Enter channel totals</summary>
        <div className="grid">{[['views', 'Views'], ['watchHours', 'Watch hours'], ['subs', 'Subscribers'], ['engagedViews', 'Engaged views'], ['likes', 'Likes']].map(([k, n]) => <label key={k}>{n}<input inputMode="decimal" value={ch[k] || ''} onChange={(e) => setCh({...ch, [k]: e.target.value})} /></label>)}</div>
        <button disabled={busy} onClick={() => send('/api/results/channel', ch, () => 'Channel totals saved.').then((ok) => ok && setCh({}))}>Save totals</button>
      </details>
    </>
  );
};
