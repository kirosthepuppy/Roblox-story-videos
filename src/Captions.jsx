import React, {useMemo} from 'react';
import {spring, useCurrentFrame, useVideoConfig} from 'remotion';

// Group words into punchy 1-4 word cards that break at punctuation and speaker changes.
export const makeCards = (shots) => {
  const cards = [];
  for (const s of shots) for (const l of s.lines) {
    let card = null;
    for (const w of l.words) {
      const len = card ? card.words.reduce((n, x) => n + x.w.length + 1, 0) : 0;
      if (!card || card.words.length >= 4 || len + w.w.length > 16 || /[.,!?:;]["”’]?$/.test(card.words.at(-1).w)) cards.push((card = {by: l.by, words: []}));
      card.words.push(w);
    }
  }
  cards.forEach((c, i) => {
    c.start = c.words[0].s;
    const next = cards[i + 1]?.words[0].s ?? Infinity;
    c.end = Math.min(next, c.words.at(-1).e + 0.35);
  });
  return cards;
};

const outline = (px, c = '#120e18') => ({WebkitTextStroke: `${px}px ${c}`, paintOrder: 'stroke fill'});

export const Captions = ({episode}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = frame / fps;
  const cards = useMemo(() => makeCards(episode.shots), [episode]);
  const card = cards.find((c) => t >= c.start - 0.03 && t < c.end);
  if (!card) return null;
  const pop = spring({frame: frame - Math.floor(card.start * fps) + 1, fps, config: {damping: 13, stiffness: 260, mass: 0.6}});
  const speaker = card.by !== 'narrator' ? episode.cast[card.by] : null;
  return (
    <div style={{position: 'absolute', left: 60, right: 60, top: 1290, textAlign: 'center', fontFamily: '"Lilita One", sans-serif', transform: `scale(${0.8 + pop * 0.2})`}}>
      {speaker ? <div style={{display: 'inline-block', fontSize: 44, color: '#fff', background: '#120e18', borderRadius: 16, padding: '6px 26px', marginBottom: 14}}>{speaker.name}</div> : null}
      <div style={{fontSize: Math.min(104, 1440 / card.words.reduce((n, w) => n + w.w.length + 1, -1)), lineHeight: 1.06, display: 'flex', flexWrap: 'wrap', justifyContent: 'center', columnGap: 26}}>
        {card.words.map((w, i) => {
          const on = t >= w.s - 0.03 && (t < (card.words[i + 1]?.s ?? Infinity) - 0.03);
          return <span key={i} style={{color: on ? '#ffe14a' : '#fff', transform: on ? 'scale(1.08) translateY(-4px)' : 'none', ...outline(20)}}>{w.w.replace(/["“”]/g, '').replace(/[.,:;]$/, '').toUpperCase()}</span>;
        })}
      </div>
    </div>
  );
};

export const Overlay = ({episode}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = frame / fps;
  const s = episode.shots.find((x) => t < x.end);
  if (!s?.overlay) return null;
  const from = s.lines.length ? Math.max(...s.lines.at(-1).words.map((w) => w.e)) + 0.36 : s.start;
  if (t < from) return null;
  const pop = spring({frame: frame - Math.round(from * fps), fps, config: {damping: 10, stiffness: 180}});
  return <div style={{position: 'absolute', left: 40, right: 40, top: 1300, textAlign: 'center', fontFamily: '"Lilita One", sans-serif', fontSize: 170, color: '#fff', transform: `rotate(-4deg) scale(${pop})`, ...outline(30, '#d62a24')}}>{s.overlay}</div>;
};
