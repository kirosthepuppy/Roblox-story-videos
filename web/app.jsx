import {useCallback, useEffect, useRef, useState} from 'react';
import {createRoot} from 'react-dom/client';
import {Player} from '@remotion/player';
import {H, StoryVideo, W} from '../src/StoryVideo.jsx';
import {api} from './api.js';
import {Episodes} from './episodes.jsx';
import {Results} from './results.jsx';

const LABEL = {townhall: 'Town hall', livingroom: 'Living room', lab: 'Secret lab', storeroom: 'Box storeroom', lookup: 'Look up', power: 'Glow with power', hold: 'Hold a file', mock: 'Point and laugh', pull: 'Pull lever', shock: 'Shocked', push: 'Push in', pull_cam: 'Pull back', close: 'Close-up', low: 'Low angle', high: 'High angle', track: 'Follow', crane: 'Fly down', rise: 'Fly up', static: 'Still', dawn: 'Sunrise'};
const nice = (v, field) => (field === 'camera' && v === 'pull' ? LABEL.pull_cam : LABEL[v]) || v[0].toUpperCase() + v.slice(1);
const mins = (s) => (s < 90 ? 'about a minute left' : `about ${Math.round(s / 60)} minutes left`);
const ENDED = ['done', 'failed', 'cancelled'];

const useJob = (onDone) => {
  const [job, setJob] = useState(null);
  const cb = useRef(onDone);
  cb.current = onDone;
  useEffect(() => {
    if (!job || ENDED.includes(job.state)) return undefined;
    const t = setTimeout(async () => {
      try {
        const j = await api(`/api/jobs/${job.id}`);
        setJob(j);
        if (j.state === 'done') cb.current(j);
      } catch (e) {
        // a sleeping phone or dropped signal is not a failed job
        setJob({...job, tries: (job.tries || 0) + 1, ...(job.tries > 20 ? {state: 'failed', error: e.message} : {})});
      }
    }, 1500);
    return () => clearTimeout(t);
  }, [job]);
  return [job, setJob];
};

const Job = ({job, setJob, text}) => {
  if (!job || job.state === 'done') return null;
  if (job.state === 'failed') return <p className="err" role="alert">{job.error}</p>;
  if (job.state === 'cancelled') return <p>Cancelled.</p>;
  return (
    <div className="job" role="status">
      <strong>{job.state === 'queued' ? 'Waiting for the current job to finish' : text}</strong>
      <div className="bar"><i style={{width: `${Math.max(3, job.progress * 100)}%`}} /></div>
      <p>{Math.round(job.progress * 100)}%{job.eta ? `, ${mins(job.eta)}` : ''}</p>
      <button onClick={async () => { await api(`/api/jobs/${job.id}`, 'DELETE').catch(() => {}); }}>Cancel</button>
    </div>
  );
};

const EMPTY = {title: '', text: 'In this town, ', narrator: 'af_heart', seconds: '', speed: '1.15', captions: 'gold'};
const Maker = ({options, open}) => {
  const [list, setList] = useState([]);
  const [form, setForm] = useState(() => { try { return {...EMPTY, ...JSON.parse(localStorage.draft)}; } catch { return EMPTY; } });
  const [error, setError] = useState('');
  const [job, setJob] = useJob((j) => { localStorage.removeItem('draft'); open(j.episode); });
  const set = (k) => (e) => setForm((f) => { const n = {...f, [k]: e.target.value}; try { localStorage.draft = JSON.stringify(n); } catch {} return n; });
  useEffect(() => { api('/api/episodes').then((r) => { setList(r.episodes); const c = r.jobs.find((j) => j.kind === 'compile'); if (c) setJob(c); }).catch((e) => setError(e.message)); }, []);
  const words = form.text.trim().split(/\s+/).filter(Boolean).length;
  const busy = job && !ENDED.includes(job.state);
  const create = async () => { setError(''); try { setJob(await api('/api/episodes', 'POST', form)); } catch (e) { setError(e.message); } };
  return (
    <>
      <p>Write a story. Get a voiced 3D animation.</p>
      <div className="two" role="group" aria-label="Opening words">{['In this world, ', 'In this town, '].map((h) => <button key={h} className={form.text.toLowerCase().startsWith(h.toLowerCase().trim()) ? 'sel' : ''} onClick={() => set('text')({target: {value: h + form.text.replace(/^in this (world|town),?\s*/i, '')}})}>{h.trim().replace(',', '')}</button>)}</div>
      <label htmlFor="text">Your story</label>
      <textarea id="text" value={form.text} onChange={set('text')} maxLength={3500} />
      <p>{words} words, about {Math.max(2, Math.round(words / 3.6))} seconds. A 60 second Short needs 210 to 245 words. Put speech in quotes, like: "Run!" said Mom.</p>
      <label htmlFor="title">Title</label>
      <input id="title" value={form.title} onChange={set('title')} maxLength={80} placeholder="Optional" />
      <label htmlFor="voice">Narrator voice</label>
      <select id="voice" value={form.narrator} onChange={set('narrator')}>{Object.entries(options.narrators).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
      <div className="grid">
        <label>Length<select value={form.seconds} onChange={set('seconds')}><option value="">As long as it takes</option>{[45, 50, 55, 60, 65].map((n) => <option key={n} value={n}>{n} seconds</option>)}</select></label>
        <label>Reading speed<select value={form.speed} disabled={Boolean(form.seconds)} onChange={set('speed')}><option value="1">Calm</option><option value="1.15">Lively</option><option value="1.3">Fast</option></select></label>
        <label>Captions<select value={form.captions} onChange={set('captions')}><option value="gold">Gold highlight</option><option value="cyan">Cyan highlight</option><option value="plain">Plain white</option></select></label>
      </div>
      {form.seconds && (words < form.seconds * 2.9 || words > form.seconds * 4.4) ? <p>For {form.seconds} seconds, aim for about {Math.round(form.seconds * 3.7)} words. You have {words}.</p> : null}
      <button className="go" disabled={busy || words < 4} onClick={create}>Create animation</button>
      {error ? <p className="err" role="alert">{error}</p> : null}
      <Job job={job} setJob={setJob} text="Recording voices and building scenes" />
      <h2>Your videos</h2>
      {list.length ? list.map((e) => <button className="row" key={e.id} onClick={() => open(e.id)}>{e.title}<span>{e.seconds}s{e.videos.some((v) => !v.stale) ? ', MP4 ready' : ''}</span></button>) : <p>Nothing here yet. Your first animation will appear in this list.</p>}
    </>
  );
};

const Save = ({v}) => {
  const [file, setFile] = useState(null);
  const [state, setState] = useState('');
  const url = `/download/${v.file}`;
  const canShare = typeof navigator.canShare === 'function' && navigator.canShare({files: [new File(['x'], 'a.mp4', {type: 'video/mp4'})]});
  // iOS only opens the share sheet straight after a tap, so fetching and saving are separate taps
  const prep = async () => {
    setState('Getting video…');
    try { const r = await fetch(url); if (!r.ok) throw new Error(); setFile(new File([await r.blob()], v.file, {type: 'video/mp4'})); setState(''); } catch { setState('Could not get the video. Use Download MP4 instead.'); }
  };
  const share = async () => { try { await navigator.share({files: [file]}); } catch (e) { if (e.name !== 'AbortError') setState('Sharing failed. Use Download MP4 instead.'); } };
  return (
    <div className="job">
      <strong>{v.quality === 'full' ? 'Full HD, 1080 × 1920' : 'Quick draft, 540 × 960'}</strong>
      <p>{v.mb} MB{v.stale ? '. Made before your latest edits.' : ''}</p>
      <a className="btn save" href={url} download={v.file}>Download MP4</a>
      {canShare ? <button onClick={file ? share : prep} disabled={state === 'Getting video…'}>{file ? 'Tap to open Save Video' : 'Save to Photos'}</button> : null}
      {state ? <p>{state}</p> : null}
    </div>
  );
};

const TABS = [['', 'Episodes'], ['make', 'Create'], ['results', 'Results']];
const Home = ({options, tab}) => (
  <main>
    <h1>In This Town Studio</h1>
    <nav className="tabs">{TABS.map(([k, n]) => <a key={k} href={`#${k}`} aria-current={tab === k ? 'page' : undefined}>{n}</a>)}</nav>
    {tab === 'make' ? <Maker options={options} open={(x) => { location.hash = x; }} /> : tab === 'results' ? <Results /> : <Episodes Save={Save} />}
  </main>
);

const Pick = ({name, value, list, field, onChange}) => <label>{name}<select value={value} onChange={(e) => onChange(field, e.target.value)}>{list.map((v) => <option key={v} value={v}>{nice(v, field)}</option>)}</select></label>;

const Episode = ({id, options, back}) => {
  const [ep, setEp] = useState(null);
  const [error, setError] = useState('');
  const [edits, setEdits] = useState(null);
  const player = useRef(null);
  const load = useCallback(() => api(`/api/episodes/${id}`).then((e) => { setEp(e); setEdits(null); }).catch((e) => setError(e.message)), [id]);
  const [render, setRender] = useJob(() => api(`/api/episodes/${id}`).then(setEp));
  const [build, setBuild] = useJob(load);
  useEffect(() => { load(); api('/api/episodes').then((r) => r.jobs.filter((j) => j.episode === id).forEach((j) => (j.kind === 'render' ? setRender : setBuild)(j))).catch(() => {}); }, [id]);
  if (!ep) return <main><button className="back" onClick={back}>Back</button><p className={error ? 'err' : ''}>{error || 'Loading…'}</p></main>;
  const start = (quality) => async () => { setError(''); player.current?.pause(); try { setRender(await api(`/api/episodes/${id}/render`, 'POST', {quality})); } catch (e) { setError(e.message); } };
  const rows = edits || ep.shots.map((s) => ({text: s.lines[0]?.text, ...s.plan}));
  const change = (i) => (k, v) => setEdits(rows.map((r, j) => (j === i ? {...r, [k]: v} : r)));
  const apply = async () => { setError(''); try { setBuild(await api(`/api/episodes/${id}`, 'PUT', {shots: rows})); window.scrollTo({top: 0}); } catch (e) { setError(e.message); } };
  const busy = (j) => j && !ENDED.includes(j.state);
  return (
    <main>
      <button className="back" onClick={back}>Back</button>
      <h1>{ep.title}</h1>
      <Job job={build} setJob={setBuild} text="Updating your animation" />
      <div className="player" style={{marginTop: 16}}>
        <Player key={ep.version} ref={player} component={StoryVideo} inputProps={{episode: ep}} durationInFrames={ep.durationInFrames} fps={30} compositionWidth={W} compositionHeight={H}
          style={{width: '100%', aspectRatio: '9 / 16'}} controls clickToPlay playsInline acknowledgeRemotionLicense />
      </div>
      <h2>Get the video</h2>
      {ep.videos.map((v) => <Save key={v.file + v.mb} v={v} />)}
      {busy(render) ? <><Job job={render} setJob={setRender} text="Rendering your MP4" /><p>You can lock your phone. Keep the Codespace running and come back later.</p></> : (
        <><Job job={render} setJob={setRender} />
          {render?.state === 'failed' ? <button onClick={start(render.quality)}>Try again</button> : null}
          <button className="go" onClick={start('full')}>Make Full HD MP4</button>
          <button onClick={start('preview')}>Make quick draft MP4</button></>
      )}
      {error ? <p className="err" role="alert">{error}</p> : null}
      {ep.shots[0].plan ? <>
        <h2>Edit scenes</h2>
        <p>Change anything, then update the animation.</p>
        {rows.map((r, i) => (
          <div className="shot" key={i}>
            <button className="back" style={{marginBottom: 8}} onClick={() => { player.current?.seekTo(Math.round(ep.shots[i].start * 30) + 12); window.scrollTo({top: 0, behavior: 'smooth'}); }}>Show scene {i + 1}</button>
            <textarea aria-label={`Scene ${i + 1} words`} value={r.text} onChange={(e) => change(i)('text', e.target.value)} />
            <div className="grid">
              <Pick name="Place" field="place" value={r.place} list={options.places} onChange={change(i)} />
              <Pick name="Time" field="time" value={r.time} list={options.times} onChange={change(i)} />
              <Pick name="Action" field="action" value={r.action} list={options.actions} onChange={change(i)} />
              <Pick name="Feeling" field="emotion" value={r.emotion} list={options.emotions} onChange={change(i)} />
              <Pick name="Camera" field="camera" value={r.camera} list={options.cameras} onChange={change(i)} />
            </div>
          </div>
        ))}
        <button className="go" disabled={!edits || busy(build)} onClick={apply}>Update animation</button>
      </> : null}
    </main>
  );
};

const App = () => {
  const [id, setId] = useState(location.hash.slice(1));
  const [options, setOptions] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    api('/api/options').then(setOptions).catch((e) => setError(e.message));
    const f = () => { setId(location.hash.slice(1)); window.scrollTo(0, 0); };
    addEventListener('hashchange', f);
    return () => removeEventListener('hashchange', f);
  }, []);
  if (!options) return <main><h1>In This Town Studio</h1><p className={error ? 'err' : ''}>{error || 'Loading…'}</p></main>;
  return TABS.some(([k]) => k === id) ? <Home options={options} tab={id} /> : <Episode key={id} id={id} options={options} back={() => { location.hash = 'make'; }} />;
};

createRoot(document.getElementById('root')).render(<App />);
