// Story rules from research/claude-master-prompt.md: theme rotation, the nine timed beats, pacing and the editorial score.
export const LEGACY = ['color-town', 'three-am-call', 'empty-box', 'color-town-part2', 'three-am-call-part2', 'empty-box-part2'];
export const THEMES = {emotional: 'Dystopian / emotional rule', superpower: 'Superpower / choice', horror: 'Dark secret, warm payoff', comedy: 'Absurd / comedy'};

// Nine beats: [name, earliest start, latest start] in seconds of a 60s episode
export const BEATS = [
  ['rule hook', 0, 0], ['consequences', 1.5, 4], ['hero and flaw', 5, 13], ['inciting event', 11, 22], ['three escalations', 16, 28],
  ['turning point', 32, 43], ['twist reveal', 38, 50], ['resolution', 45, 56], ['final button', 52, 58.5],
];

// The rubric. "judged" parts are the writer's honest 1-10 opinion with a reason; the rest are measured from the script.
export const RUBRIC = {
  hook: [15, 'Hook clarity and speed'], originality: [10, 'Premise originality'], emotion: [12, 'Emotional impact'], suspense: [10, 'Suspense and escalation'],
  twist: [12, 'Plot twist quality'], ending: [10, 'Complete ending'], debate: [10, 'Comment potential'], visual: [8, 'Visual action'],
  pacing: [5, 'Pacing and beat density'], share: [4, 'Shareability'], audience: [2, 'Fit with the channel'], feasible: [2, 'Animation feasibility'],
};
export const JUDGED = ['originality', 'emotion', 'suspense', 'twist', 'ending', 'debate', 'share'];
export const PASS = 78;

export const wordsOf = (s) => s.shots.flatMap((q) => q.lines).flatMap((l) => l.text.split(/\s+/)).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
const clamp10 = (v) => Math.max(1, Math.min(10, v));

export const scoreStory = (s) => {
  const first = s.shots[0].lines[0]?.text || '';
  const rule = first.split(/(?<=[.!?])\s/)[0];
  const n = rule.split(/\s+/).length;
  const sentences = s.shots.flatMap((q) => q.lines).flatMap((l) => l.text.split(/(?<=[.!?])\s+/)).filter(Boolean);
  const avg = wordsOf(s) / Math.max(1, sentences.length);
  const actions = new Set(s.shots.flatMap((q) => q.actors.flatMap((a) => [a.do, ...(a.acts || []).map((x) => x.do)])).filter(Boolean));
  const places = new Set(s.shots.map((q) => `${q.place}|${q.time}`));
  const cams = new Set(s.shots.map((q) => q.camera?.move));
  const parts = {
    hook: clamp10((/^in this (world|town), /i.test(rule) ? 10 : 2) - Math.max(0, n - 11)),
    visual: clamp10(2 + actions.size * 0.45 + places.size * 0.6 + cams.size * 0.35),
    pacing: clamp10(10 - Math.abs(avg - 7.5) * 0.7 - Math.max(0, 16 - s.shots.length)),
    audience: THEMES[s.theme] ? 9 : 4,
    feasible: 10, // validate() has already refused anything the engine cannot draw
  };
  for (const k of JUDGED) parts[k] = clamp10(Number(s.score?.[k]?.[0]) || 1);
  const total = Object.entries(RUBRIC).reduce((t, [k, [w]]) => t + (parts[k] / 10) * w, 0);
  return {total: Math.round(total), parts};
};

const bag = (t) => new Set(t.toLowerCase().match(/[a-z]{4,}/g) || []);
const alike = (a, b) => { const x = bag(a); const y = bag(b); return [...x].filter((w) => y.has(w)).length / Math.max(1, Math.min(x.size, y.size)); };

export const storyProblems = (s, name, ledger) => {
  const bad = [];
  const need = (ok, msg) => { if (!ok) bad.push(msg); };
  const others = ledger.filter((e) => e.name !== name);
  const at = ledger.findIndex((e) => e.name === name);
  const before = at < 0 ? others : ledger.slice(0, at); // rotation looks at what came before this episode, also when an old one is checked again
  const title = s.youtube?.title || '';
  need(/^in this (world|town), /i.test(s.shots[0].lines[0]?.text || ''), 'the first line must be "In this world, <rule>" or "In this town, <rule>"');
  need(/^in this (world|town), /i.test(title), 'youtube.title must lead with "In This World, <rule>" or "In This Town, <rule>"');
  const hook = (s.shots[0].lines[0]?.text || '').match(/^in this (world|town)/i)?.[1].toLowerCase();
  need(s.hook === hook && title.toLowerCase().startsWith(`in this ${hook}`), 'hook must be "world" or "town" and match the first line and the title');
  const recent = before.filter((e) => e.hook).slice(-2);
  need(!(recent.length === 2 && recent.every((e) => e.hook === s.hook)), `the last two episodes both used "In This ${s.hook}": use the other opening (A/B test)`);
  need(THEMES[s.theme], `theme must be one of ${Object.keys(THEMES).join(', ')}`);
  need(before.filter((e) => e.theme).at(-1)?.theme !== s.theme, `the last episode was also "${s.theme}": rotate themes`);
  const idea = `${s.premise} ${title}`;
  need(!/born (gr[ae]y|colou?rless|without (a )?colou?r)|colou?rs? (is|are|equals?|means?|decides?) (your )?(money|power|wealth|status|rank)|(assigned|given) (a|your) (colou?r|rank|number) at birth/i.test(idea), 'overused premise: born gray / color or rank decides your status');
  for (const e of others) need(alike(s.premise, e.premise) < 0.5, `premise is too close to "${e.title}"`);
  const n = wordsOf(s);
  need(n >= 205 && n <= 245, `${n} spoken words: use 210 to 245`);
  need(s.shots.length >= 14 && s.shots.length <= 24, `${s.shots.length} shots: use 14 to 24`);
  const beats = s.shots.map((q) => q.beat);
  need(beats.every((b, i) => b >= (beats[i - 1] || 1) && b <= 9) && new Set(beats).size === 9, 'every shot needs beat: 1 to 9, in order, with all nine used');
  need(s.shots.filter((q) => q.beat === 5).length >= 3, 'beat 5 needs at least three shots (rule of three)');
  for (const k of JUDGED) need(s.score?.[k]?.[0] >= 1 && s.score[k][0] <= 10 && s.score[k][1]?.length > 10, `score.${k} must be [1-10, "honest reason"]`);
  if (!bad.length) { const {total} = scoreStory(s); need(total >= PASS, `editorial score ${total}/100 is below ${PASS}: improve the story`); }
  return bad;
};

// Checks on the voiced episode, where the real timings are known.
export const timingReport = (ep, story) => {
  const lines = ep.shots.flatMap((q) => q.lines);
  const all = lines.flatMap((l) => l.words);
  const bad = [];
  const seconds = ep.durationInFrames / 30;
  const wpm = Math.round(wordsOf(story) / ((all.at(-1).e - all[0].s) / 60));
  const starts = BEATS.map((_, i) => ep.shots.find((q) => q.beat === i + 1)?.start);
  const text = BEATS.map(([n, a, b], i) => {
    const ok = starts[i] >= a - 0.01 && starts[i] <= b;
    if (!ok) bad.push(`beat ${i + 1} (${n}) starts at ${starts[i].toFixed(1)}s, should be ${a}-${b}s`);
    return `${starts[i].toFixed(1).padStart(5)}s ${n}${ok ? '' : '  <-- off'}`;
  });
  const hookEnd = lines[0].words[lines[0].text.split(/(?<=[.!?])\s/)[0].split(/\s+/).length - 1]?.e ?? 9;
  if (hookEnd > 3.5) bad.push(`the rule ends at ${hookEnd.toFixed(1)}s, must be under 3.5s`);
  if (wpm < 212 || wpm > 258) bad.push(`${wpm} words per minute, should be 220-245`);
  if (seconds < 59 || seconds > 61.5) bad.push(`${seconds.toFixed(1)}s long, should be 60s`);
  ep.shots.forEach((q, i) => { const d = q.end - q.start; if (d > 5.2 || d < 1) bad.push(`shot ${i + 1} lasts ${d.toFixed(1)}s, should be 1-5s`); });
  let gap = 0;
  all.slice(1).forEach((w, i) => { const l = lines.find((x) => x.words[0] === w); if (!l?.pause) gap = Math.max(gap, w.s - all[i].e); });
  return {bad, wpm, seconds, text: `${text.join('\n')}\n${wpm} words per minute, longest unplanned gap ${gap.toFixed(2)}s, rule spoken by ${hookEnd.toFixed(1)}s`};
};
