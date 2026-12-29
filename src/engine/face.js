// Faces are drawn on canvases and cached: emotion x mouth opening x blink.
import {textTexture} from './builder.js';

export const EMOTIONS = ['neutral', 'happy', 'sad', 'angry', 'scared', 'shocked', 'smug', 'crying', 'sleepy', 'laughing', 'worried'];

const cache = new Map();

const brows = {
  neutral: [0, 0], happy: [-14, -4], sad: [0, 22], angry: [22, -30], scared: [-16, 26], shocked: [-40, 6],
  smug: [4, -14], crying: [0, 28], sleepy: [14, 6], laughing: [-18, -4], worried: [-4, 22],
};

export const faceTexture = (emotion, mouth, blink) => {
  const key = `${emotion}|${mouth}|${blink}`;
  if (cache.has(key)) return cache.get(key);
  const tex = textTexture(512, 512, (g) => {
    const ink = '#17131a';
    g.lineCap = 'round';
    g.lineJoin = 'round';
    g.strokeStyle = ink;
    const big = emotion === 'shocked' || emotion === 'scared' ? 1.28 : emotion === 'angry' || emotion === 'smug' ? 0.88 : 1;
    const [lift, slant] = brows[emotion] || [0, 0];
    for (const s of [-1, 1]) {
      const x = 256 + s * 92;
      const y = 196;
      const squint = emotion === 'laughing' || (emotion === 'sleepy');
      if (blink || squint) {
        g.lineWidth = 17;
        g.beginPath();
        if (emotion === 'laughing') {
          g.moveTo(x - 36, y + 16);
          g.quadraticCurveTo(x, y - 36, x + 36, y + 16);
        } else {
          g.moveTo(x - 34, y + 4);
          g.quadraticCurveTo(x, y + 20, x + 34, y + 4);
        }
        g.stroke();
      } else {
        if (big > 1.1) {
          g.fillStyle = '#fff';
          g.beginPath();
          g.ellipse(x, y, 50, 64, 0, 0, 7);
          g.fill();
          g.lineWidth = 8;
          g.stroke();
        }
        g.fillStyle = ink;
        g.beginPath();
        g.ellipse(x, y, big > 1.1 ? 24 : 31, big > 1.1 ? 30 : 46 * big, 0, 0, 7);
        g.fill();
        g.fillStyle = '#fff';
        g.beginPath();
        g.ellipse(x + 9, y - 16, 10, 13, 0, 0, 7);
        g.fill();
        if (emotion === 'smug') {
          g.clearRect(x - 44, y - 60, 88, 34);
          g.lineWidth = 12;
          g.beginPath();
          g.moveTo(x - 36, y - 24);
          g.lineTo(x + 36, y - 24);
          g.stroke();
        }
      }
      g.lineWidth = 17;
      g.beginPath();
      g.moveTo(x + s * 42, 112 + lift + slant * 0.5);
      g.lineTo(x - s * 38, 112 + lift - slant * 0.5 + (slant < 0 ? -slant * 0.6 : 0));
      g.stroke();
      if (emotion === 'crying') {
        g.fillStyle = 'rgba(110,190,255,.95)';
        g.beginPath();
        g.roundRect(x - 13, 236, 26, 130, 13);
        g.fill();
      }
    }
    const m = 350;
    const smile = {happy: 34, smug: 20, laughing: 40, sad: -30, crying: -34, worried: -18, scared: -16, angry: -20, neutral: 10, shocked: 0, sleepy: 4}[emotion] ?? 8;
    const open = emotion === 'laughing' ? Math.max(mouth, 2) : emotion === 'shocked' ? Math.max(mouth, 1.6) : mouth;
    if (open > 0) {
      const w = emotion === 'shocked' ? 40 : 46 + Math.abs(smile) * 0.7 + (open === 1 ? 6 : 0);
      const h = 14 + open * 17;
      g.save();
      g.beginPath();
      if (smile > 25) {
        g.moveTo(256 - w, m - 14);
        g.quadraticCurveTo(256, m + 4, 256 + w, m - 14);
        g.bezierCurveTo(256 + w * 0.8, m + h * 1.7, 256 - w * 0.8, m + h * 1.7, 256 - w, m - 14);
      } else {
        g.ellipse(256, m + 4, w, h, 0, 0, 7);
      }
      g.closePath();
      g.fillStyle = '#47121b';
      g.fill();
      g.clip();
      g.fillStyle = '#ff7d8a';
      g.beginPath();
      g.ellipse(256, m + h * 1.05, w * 0.62, h * 0.55, 0, 0, 7);
      g.fill();
      g.fillStyle = '#fff';
      g.fillRect(256 - w * 0.75, m - h - 14, w * 1.5, h * 0.55 + 10);
      g.restore();
      g.lineWidth = 11;
      g.stroke();
    } else {
      g.lineWidth = 17;
      g.beginPath();
      g.moveTo(256 - 62, m - smile * 0.35);
      g.quadraticCurveTo(256 + (emotion === 'smug' ? 30 : 0), m + smile, 256 + 62, m - smile * (emotion === 'smug' ? 1 : 0.35));
      g.stroke();
    }
  });
  cache.set(key, tex);
  return tex;
};
