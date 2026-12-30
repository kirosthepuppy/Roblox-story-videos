import {useEffect, useState} from 'react';
import {api} from './api.js';
import {Bars} from './charts.jsx';

const Copy = ({text, name}) => {
  const [ok, setOk] = useState(false);
  return <button onClick={async () => { try { await navigator.clipboard.writeText(text); setOk(true); setTimeout(() => setOk(false), 1800); } catch { window.prompt('Copy this', text); } }}>{ok ? 'Copied' : name}</button>;
};
const WORD = {running: 'Rendering', queued: 'Waiting', done: 'Finished', failed: 'Failed', stopped: 'Stopped'};

export const Episodes = ({Save}) => {
  const [d, setD] = useState(null);
  const [error, setError] = useState('');
  const [open, setOpen] = useState(null);
  const load = () => api('/api/studio').then((r) => { setD(r); }).catch((e) => setError(e.message));
  useEffect(() => { load(); const t = setInterval(() => { if (!document.hidden) load(); }, 8000); return () => clearInterval(t); }, []);
  if (!d) return <p className={error ? 'err' : ''}>{error || 'Loading…'}</p>;
  const act = (method, name) => async () => { setError(''); try { await api('/api/queue', method, method === 'POST' ? {name} : undefined); setTimeout(load, 1500); } catch (e) { setError(e.message); } };
  const {queue} = d;
  return (
    <>
      {error ? <p className="err" role="alert">{error}</p> : null}
      {queue.list.filter((q) => (queue.busy ? true : q.state !== 'done' && !d.episodes.find((e) => e.name === q.name)?.mb)).map((q) => (
        <div className="job" key={q.name} role="status">
          <strong>{WORD[q.state]}: {d.episodes.find((e) => e.name === q.name)?.title || q.name}</strong>
          {q.state === 'running' ? <><div className="bar"><i style={{width: `${Math.max(3, q.progress * 100)}%`}} /></div><p>{Math.round(q.progress * 100)}%. You can lock your phone. The Codespace must stay awake.</p></> : null}
          {q.error ? <p className="err">{q.error}</p> : null}
          {['failed', 'stopped'].includes(q.state) && !queue.busy ? <button className="go" onClick={act('POST', q.name)}>{q.state === 'failed' ? 'Retry' : 'Resume'}</button> : null}
        </div>
      ))}
      {queue.busy ? <button onClick={act('DELETE')}>Stop rendering</button> : null}
      {queue.log ? <details className="job"><summary>Render log</summary><pre>{queue.log}</pre></details> : null}
      <h2>Episodes</h2>
      {d.episodes.map((e) => (
        <div className="shot" key={e.name}>
          <button type="button" className="row" onClick={() => setOpen(open === e.name ? null : e.name)}>{e.title}<span>{e.date ? (e.mb ? 'MP4 ready' : 'No file here') : 'Not finished'}</span></button>
          {open === e.name ? <>
            <p>{e.premise}</p>
            {e.ending ? <p>Ending: {e.ending}</p> : null}
            {e.date && e.mb ? <Save v={{file: `${e.name}.mp4`, quality: 'full', mb: e.mb}} /> : null}
            <div className="job"><strong>{e.youtube.title}</strong><p>{e.youtube.hashtags.join(' ')}</p><div className="two"><Copy text={e.youtube.title} name="Copy title" /><Copy text={e.youtube.hashtags.join(' ')} name="Copy hashtags" /></div></div>
            {e.score ? <><Bars title={`Editorial score: ${e.score.total} out of 100`} note={`An opinion about the script, not a promise of views.${e.wpm ? ` Read at ${e.wpm} words a minute.` : ''}`} what="Mark" rows={e.score.parts.map((p) => ({label: p.name, value: p.value, more: p.why}))} /></> : null}
            {!queue.busy && !e.mb ? <button className="go" onClick={act('POST', e.name)}>Render this episode</button> : null}
          </> : null}
        </div>
      ))}
      <h2>Next ideas</h2>
      <p>Send “new episode” to Claude and it writes, checks and renders the next one.</p>
      {d.ideas.map((q) => <details className="job" key={q.id}><summary>{q.rule}</summary><p>{q.outline}</p></details>)}
    </>
  );
};
