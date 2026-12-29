import React, {useEffect, useLayoutEffect, useRef, useState} from 'react';
import {AbsoluteFill, Html5Audio, continueRender, delayRender, getRemotionEnvironment, useCurrentFrame, useVideoConfig} from 'remotion';
import '@fontsource/lilita-one';
import {Stage} from './engine/stage.js';
import {Captions, Overlay} from './Captions.jsx';

export const W = 1080;
export const H = 1920;

export const StoryVideo = ({episode, base = '', quality = 1}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const canvas = useRef(null);
  const stage = useRef(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState(null);
  const [handle] = useState(() => delayRender('Loading font and 3D world'));
  const {isRendering} = getRemotionEnvironment();

  useEffect(() => {
    let dead = false;
    // name tags and signs are painted on canvases, so the font must exist first
    document.fonts.load('80px "Lilita One"').then(() => {
      if (dead) return;
      try {
        const q = isRendering ? quality : 0.67; // phones preview at 720p, renders are full size
        stage.current = new Stage(canvas.current, {width: W * q, height: H * q, shadows: isRendering ? 2048 : 1024});
        setReady(true);
      } catch (e) {
        if (isRendering) throw e;
        setError('This browser could not start 3D graphics. Close other tabs and reload.');
      }
      continueRender(handle);
    });
    return () => { dead = true; stage.current?.dispose(); };
  }, []);

  useLayoutEffect(() => {
    if (!ready) return undefined;
    const draw = () => stage.current.render(episode, frame / fps + 1e-4);
    draw();
    if (!isRendering) return undefined;
    // Low memory can reset the graphics context. Never let that become a blank frame: wait, then redraw.
    const gl = stage.current.renderer.getContext();
    // The browser reports a crash late, but a dead context returns no pixels (a live one is always opaque).
    const lost = () => { const px = new Uint8Array(4); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); return px[3] !== 255 || gl.isContextLost(); };
    if (!lost()) return undefined;
    const wait = delayRender('Recovering 3D graphics', {timeoutInMilliseconds: 50000, retries: 3});
    const el = canvas.current;
    const back = () => setTimeout(() => { draw(); if (!lost()) { el.removeEventListener('webglcontextrestored', back); continueRender(wait); } }, 0);
    el.addEventListener('webglcontextrestored', back);
    return () => el.removeEventListener('webglcontextrestored', back);
  }, [ready, frame, episode, fps]);

  return (
    <AbsoluteFill style={{backgroundColor: '#0d0f16'}}>
      <canvas ref={canvas} style={{width: W, height: H}} />
      <AbsoluteFill style={{background: 'radial-gradient(ellipse at 50% 45%, transparent 55%, rgba(8,6,20,.42) 100%)'}} />
      <Captions episode={episode} />
      <Overlay episode={episode} />
      {error ? <div style={{position: 'absolute', top: 800, left: 80, right: 80, color: '#fff', fontSize: 54, textAlign: 'center', fontFamily: 'sans-serif'}}>{error}</div> : null}
      <Html5Audio src={`${base}/media/${episode.id}/audio.${isRendering ? 'wav' : 'm4a'}?v=${episode.version}`} />
    </AbsoluteFill>
  );
};
