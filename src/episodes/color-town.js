// Episode 1: "The Boy With No Color"
import {citizen, LIBRARY} from './cast.js';

const C = {red: '#ec4038', blue: '#3a8cec', yellow: '#f8c62c', green: '#4abb56', purple: '#a45ae6', orange: '#ff8730', teal: '#22bdb2', pink: '#f576ae'};
const list = Object.values(C);
const N = (text, extra) => ({by: 'narrator', text, ...extra});
const painted = (color, base) => ({...LIBRARY[base], ...citizen(0, color), hair: LIBRARY[base].hair, wear: LIBRARY[base].wear, size: LIBRARY[base].size, seed: LIBRARY[base].seed, name: LIBRARY[base].name, voice: LIBRARY[base].voice});

const walkers = (n, z = 0) => Array.from({length: n}, (_, i) => {
  const dir = i % 2 ? 1 : -1;
  const x = -13 + (i * 27) / n;
  return {look: citizen(i, list[i % 8]), path: [[x + dir * 7, z + ((i * 7) % 5) * 2 - 4]], at: [x - dir * 7, z + ((i * 7) % 5) * 2 - 4], feel: 'happy', stay: true};
});

export default {
  id: 'color-town',
  title: 'The Boy With No Color',
  narrator: 'af_heart',
  targetSeconds: 60,
  premise: 'Everyone is assigned a color at birth, but Leo is born gray and treated as nothing.',
  twist: 'The Mayor does not give babies a color, he drains all the others away, and Leo is the one it failed on. It is town 1 of 90.',
  youtube: {title: 'He Was Born Without a Color… Then He Found His File', hashtags: ['#shorts', '#roblox', '#inthistown', '#storytime', '#animation', '#plottwist']},
  cast: {
    leo: {...LIBRARY.boy, name: 'Leo', skin: '#b4b6bb', shirt: '#7f8289', pants: '#5b5e66', shoes: '#3d3f45', hairColor: '#4d4f56'},
    mom: painted(C.teal, 'mom'),
    mayor: {...LIBRARY.mayor, skin: C.purple, shirt: '#4d2a78', hairColor: '#2a1740'},
    bully: painted(C.red, 'bully'),
  },
  shots: [
    {place: 'townhall', time: 'day', mood: 'wonder', lines: [N('In this town, everyone was assigned a color at birth.')],
      actors: walkers(12, 12), camera: {move: 'crane', on: [0, 6, 6], d: 92, h: 48, d2: 40, h2: 9, a: 0.55, a2: 0.08}},
    {place: 'street', time: 'day', mood: 'sad', sfx: 'hit', lines: [N('But one boy was born without one.')],
      actors: [{id: 'leo', at: [0, 1.5], do: 'sad', feel: 'sad'},
        ...[-9, -5.4, 5.4, 9].map((x, i) => ({look: citizen(i + 1, list[i + 1], 1), at: [x * 0.75, -2.6 - (i % 2)], do: i % 2 ? 'look' : 'proud', feel: 'smug', face: 'leo'}))],
      camera: {move: 'push', on: 'leo', d: 22, d2: 6.4, a: -0.3}},
    {place: 'school', time: 'day', mood: 'wonder', lines: [N('Reds gave the orders. Blues healed the sick. Yellows ran the school.')],
      actors: [
        {look: {...citizen(0, C.red, 1), wear: ['badge', 'tie'], hair: 'cap'}, at: [-4.1, 0], do: 'proud', feel: 'angry', tag: 'RED', tagColor: '#ff7b70'},
        {look: {...citizen(1, C.blue, 1), wear: ['coat', 'glasses']}, at: [0, 0.4], do: 'proud', feel: 'happy', tag: 'BLUE', tagColor: '#7dbbff'},
        {look: {...citizen(4, C.yellow, 1), wear: ['glasses']}, at: [4.1, 0], do: 'wave', feel: 'happy', tag: 'YELLOW', tagColor: '#ffe27a'}],
      camera: {move: 'orbit', on: [0, 4.6, 0], d: 27, a: -0.3, a2: 0.25, h: 1}},
    {place: 'street', time: 'day', mood: 'sad', lines: [N('Leo was gray. So people crossed the street just to avoid him.')],
      actors: [{id: 'leo', at: [-9, 1], path: [[7, 1]], do: 'sadwalk', feel: 'sad', stay: true, tag: 'LEO', tagColor: '#d9dbe2'},
        {look: citizen(1, C.pink, 1), at: [10, 0.4], path: [[6, -0.6], [1, -5]], move: [0, 0.95], feel: 'scared', stay: true},
        {look: citizen(2, C.green, 1), at: [16, -0.5], path: [[9, -1], [6, -5.5]], move: [0, 1], feel: 'worried', stay: true},
        {look: citizen(6, C.orange, 1), at: [4.5, -4], do: 'shoo', feel: 'angry', face: 'leo'}],
      camera: {move: 'track', on: 'leo', d: 18, a: 0.5, a2: 0.3}},
    {place: 'classroom', time: 'day', mood: 'sad', lines: [{by: 'bully', text: 'Go home, Blank! You are nothing!'}],
      actors: [{id: 'bully', at: [2.6, -1.5], do: 'mock', feel: 'laughing', face: 'leo'},
        {id: 'leo', at: [-2.4, 1], do: 'cry', feel: 'crying', face: 20},
        {look: citizen(3, C.green, 0.8), at: [5.4, -3.6], do: 'laugh', feel: 'laughing', face: 'leo'},
        {look: citizen(5, C.pink, 0.8), at: [0.2, -4.4], do: 'laugh', feel: 'laughing', face: 'leo'},
        {look: citizen(2, C.orange, 0.8), at: [-5.4, -4], do: 'mock', feel: 'laughing', face: 'leo'}],
      camera: {move: 'push', on: ['leo', 'bully'], d: 21, d2: 17, a: 0.2}},
    {place: 'bedroom', time: 'night', mood: 'tense', lines: [N('Then one night, his mom whispered:'), {by: 'mom', text: "Leo, you weren't born gray. The Mayor lied."}],
      actors: [{id: 'mom', at: [1.7, 0], do: 'talk', feel: 'worried', face: 'leo'},
        {id: 'leo', at: [-1.6, 0.6], face: 'mom', acts: [{at: 0, do: 'sad', feel: 'sad', face: 'mom'}, {at: 0.72, do: 'shock', feel: 'shocked', face: 25}]}],
      camera: {move: 'push', on: ['leo', 'mom'], d: 17, d2: 13, a: -0.15}},
    {place: 'townhall', time: 'night', mood: 'tense', sfx: 'whoosh', lines: [N('So Leo ran straight to Town Hall.')],
      actors: [{id: 'leo', at: [-15, 14], path: [[9, 18]], do: 'run', feel: 'scared', stay: true}],
      camera: {move: 'chase', on: 'leo', d: 15, a: 0.75}, fx: ['fireflies']},
    {place: 'lab', time: 'night', mood: 'dark', lines: [N('In the basement, he found a machine, and a file with his name on it.')],
      actors: [{id: 'leo', at: [-6, 9], path: [[-1, 1.4]], move: [0, 0.5], do: 'sneak', feel: 'scared', face: 0,
        acts: [{at: 0, do: 'sneak', feel: 'scared'}, {at: 0.52, do: 'lookup', feel: 'shocked', face: 180}, {at: 0.7, do: 'hold', feel: 'worried', hold: 'file', face: 15}]}],
      camera: {move: 'pull', on: [0, 4.6, 0], d: 13, d2: 20, h: 2.4, a: -0.3}},
    {place: 'lab', time: 'night', mood: 'dark', sfx: 'hit', lines: [N("It didn't say gray. It said: drain failed.")],
      actors: [], papers: [{at: [0, 5, 6], flip: 0.0, lines: [{text: 'LEO', size: 150}, {text: 'COLOR: NOT GRAY', size: 84}, {text: 'DRAIN FAILED', size: 130, color: '#d62a24'}]}],
      camera: {move: 'push', on: [0, 5.2, 6], d: 10, d2: 6.2, a: 0.3, drop: 0.09}},
    {place: 'lab', time: 'night', mood: 'dark', sfx: 'boom', lines: [{by: 'mayor', text: "We don't give babies a color. We take all the others away."}],
      actors: [{id: 'mayor', at: [0.6, 0], do: 'talk', feel: 'smug', face: 0}],
      camera: {move: 'low', on: 'mayor', d: 11, d2: 7.4, a: -0.5}, fx: ['shake']},
    {place: 'lab', time: 'night', mood: 'epic', sfx: 'rise', lines: [N("Leo wasn't empty. He was the only one who still had them all.")],
      actors: [{id: 'leo', at: [0, 1.5], acts: [{at: 0, do: 'shock', feel: 'shocked'}, {at: 0.34, do: 'power', feel: 'happy', glow: 'rainbow'}]},
        {id: 'mayor', at: [5.4, -1.4], do: 'scared', feel: 'scared', face: 'leo'}],
      camera: {move: 'orbit', on: 'leo', d: 11, a: -0.6, a2: 0.35, h: -0.6}, fx: ['burst']},
    {place: 'lab', time: 'night', mood: 'epic', sfx: 'boom', lines: [N('So he pulled the lever.')],
      actors: [{id: 'leo', at: [6.3, -1.2], do: 'pull', feel: 'angry', face: -62, glow: 'rainbow'}],
      camera: {move: 'pull', on: [5.4, 4.4, -1], d: 13, d2: 19, h: 2, a: -0.3}, fx: ['machine', 'rumble']},
    {place: 'townhall', time: 'dawn', mood: 'happy', lines: [N('By sunrise, everyone had their colors back.')],
      actors: [{id: 'leo', at: [0, 15], do: 'cheer', feel: 'laughing', glow: 'rainbow'},
        ...Array.from({length: 10}, (_, i) => ({look: citizen(i, list[i % 8]), at: [(i % 5) * 4.2 - 8.4 + (i > 4 ? 1.6 : 0), i > 4 ? 6.5 : 10.5], do: i % 3 ? 'cheer' : 'dance', feel: i % 2 ? 'laughing' : 'happy', glow: 'rainbow', glowIn: 1 + i * 0.12}))],
      camera: {move: 'pull', on: 'leo', d: 9, d2: 30, h: 7, a: 0.3}, fx: ['confetti']},
    {place: 'street', time: 'sunset', mood: 'tense', sfx: 'hit', lines: [N('But on the back of his file, Leo found four words: town one of ninety.')],
      actors: [{id: 'leo', at: [0, 0], acts: [{at: 0, do: 'hold', feel: 'neutral', hold: 'file'}, {at: 0.62, do: 'shock', feel: 'shocked', hold: 'none'}], glow: 'rainbow'}],
      papers: [{at: [2.1, 4.9, 1.6], yaw: 0.1, scale: 0.62, flip: 0.55, lines: [{text: 'TOWN', size: 170}, {text: '1 OF 90', size: 190, color: '#d62a24'}]}],
      camera: {move: 'push', on: [0.9, 4.2, 0], d: 16, d2: 12, a: 0.12}},
    {place: 'house', time: 'night', mood: 'dark', sfx: 'boom', lines: [N('And in the next town, everyone was assigned a number.')], hold: 1.3,
      actors: [
        {look: {...citizen(1), hair: 'long'}, at: [-3.1, -1.8], do: 'idle', feel: 'neutral', tag: '#4471', tagColor: '#ffffff'},
        {look: {...LIBRARY.girl}, at: [0, 1.6], tag: '#0', tagColor: '#ff5a4f', acts: [{at: 0, do: 'idle', feel: 'sad'}, {at: 0.72, do: 'lookup', feel: 'smug'}]},
        {look: {...citizen(4), hair: 'short'}, at: [3.1, -1.8], do: 'idle', feel: 'neutral', tag: '#4472', tagColor: '#ffffff'}],
      camera: {move: 'push', on: [0, 4.4, 1], d: 25, d2: 17.5, a: 0.3}, overlay: 'PART 2?', fx: ['flash']},
  ],
};
