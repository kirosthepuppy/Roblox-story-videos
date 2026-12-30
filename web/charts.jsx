// Small touch-friendly charts. Every chart also has its numbers as a table.
import {useRef, useState} from 'react';

const fmt = (v, unit = '') => (v === null || v === undefined ? 'pending' : `${v >= 10000 ? `${+(v / 1000).toFixed(1)}K` : v.toLocaleString('en-US', {maximumFractionDigits: 1})}${unit}`);
const Table = ({head, rows}) => (
  <details className="tbl"><summary>Show as a table</summary>
    <div className="scroll"><table><thead><tr>{head.map((h) => <th key={h}>{h}</th>)}</tr></thead><tbody>{rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j}>{c}</td>)}</tr>)}</tbody></table></div>
  </details>
);

export const Bars = ({title, note, rows, unit = '', what}) => {
  const [on, setOn] = useState(null);
  const top = Math.max(1, ...rows.map((r) => r.value ?? 0));
  if (!rows.length) return null;
  return (
    <figure className="chart"><figcaption>{title}</figcaption>{note ? <p>{note}</p> : null}
      {rows.map((r, i) => (
        <button type="button" className={`hbar${on === i ? ' on' : ''}`} key={r.key || r.label} onClick={() => setOn(on === i ? null : i)}>
          <span className="lab">{r.label}</span>
          <span className="plot">{r.value === null || r.value === undefined ? <em>pending</em> : <><i style={{width: `${Math.max(0.5, (r.value / top) * 78)}%`}} /><b>{fmt(r.value, unit)}</b></>}</span>
          {on === i && r.more ? <span className="tip">{r.more}</span> : null}
        </button>
      ))}
      <Table head={['', what]} rows={rows.map((r) => [r.label, fmt(r.value, unit)])} />
    </figure>
  );
};

const nice = (m) => { const p = 10 ** Math.floor(Math.log10(m || 1)); return [1, 2, 2.5, 5, 10].map((k) => k * p).find((x) => x >= m) || m; };
export const Line = ({title, note, points, unit = '', xName, yName, xText, max}) => {
  const [at, setAt] = useState(null);
  const box = useRef(null);
  if (points.length < 2) return <figure className="chart"><figcaption>{title}</figcaption><p>{points.length ? 'One reading so far. The line starts at the second one.' : 'Pending. No readings yet.'}</p></figure>;
  const [W, H, L, B, T] = [340, 190, 44, 26, 12];
  const x0 = points[0].x; const x1 = points.at(-1).x;
  const top = max || nice(Math.max(1, ...points.map((p) => p.y)));
  const px = (x) => L + ((x - x0) / (x1 - x0 || 1)) * (W - L - 14);
  const py = (y) => T + (1 - y / top) * (H - T - B);
  const move = (e) => {
    const r = box.current.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * W;
    setAt(points.reduce((b, p, i) => (Math.abs(px(p.x) - x) < Math.abs(px(points[b].x) - x) ? i : b), 0));
  };
  const p = at === null ? null : points[at];
  return (
    <figure className="chart"><figcaption>{title}</figcaption>{note ? <p>{note}</p> : null}
      <p className="read" aria-live="polite">{p ? `${xText(p.x)}: ${fmt(p.y, unit)}` : 'Touch the line to read a value.'}</p>
      <svg ref={box} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={title} onPointerDown={move} onPointerMove={move} onPointerLeave={() => setAt(null)} style={{touchAction: 'pan-y'}}>
        {[0, 0.5, 1].map((k) => <g key={k}><line x1={L} x2={W - 14} y1={py(top * k)} y2={py(top * k)} className="grid-l" /><text x={L - 6} y={py(top * k) + 4} textAnchor="end">{fmt(top * k, unit)}</text></g>)}
        <text x={L} y={H - 6}>{xText(x0)}</text><text x={W - 14} y={H - 6} textAnchor="end">{xText(x1)}</text>
        <polyline points={points.map((q) => `${px(q.x)},${py(q.y)}`).join(' ')} className="ln" />
        {p ? <line x1={px(p.x)} x2={px(p.x)} y1={T} y2={H - B} className="cross" /> : null}
        {[p || points.at(-1)].map((q) => <circle key="d" cx={px(q.x)} cy={py(q.y)} r="5" className="dot" />)}
      </svg>
      <Table head={[xName, yName]} rows={points.map((q) => [xText(q.x), fmt(q.y, unit)])} />
    </figure>
  );
};
export {fmt};
