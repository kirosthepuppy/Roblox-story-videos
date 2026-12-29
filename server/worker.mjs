// Heavy work runs here, one process per job, so memory is returned and the web server stays responsive.
import fs from 'node:fs';
import path from 'node:path';
import {makeCancelSignal} from '@remotion/renderer';
import {compile, DATA} from './compile.mjs';
import {renderEpisode} from './render.mjs';

const {cancelSignal, cancel} = makeCancelSignal();
let cancelled = false;
process.on('message', async (m) => {
  if (m.type === 'cancel') { cancelled = true; return cancel(); }
  const send = (x) => process.connected && process.send(x);
  try {
    if (m.type === 'compile') await compile(m.story, (p) => send({progress: p * 0.92}));
    if (m.type === 'render') await renderEpisode(m.id, m.base, {quality: m.quality, cancelSignal, isCancelled: () => cancelled, log: console.log, onProgress: (p) => send({progress: p})});
    send({done: true});
  } catch (e) {
    console.error(e);
    send({error: e.message?.split('\n')[0].slice(0, 300) || 'Something went wrong'});
  }
  setTimeout(() => process.exit(0), 200);
});
process.on('disconnect', () => { cancelled = true; cancel(); setTimeout(() => process.exit(0), 3000); });
