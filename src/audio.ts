// All sound is synthesised with Web Audio: no audio files.
// Music: an original, easy-going tune in D minor: soft electric-piano chords and a walking bass.

let ctx: AudioContext | null = null;
let master: GainNode, sfxBus: GainNode, musicBus: GainNode, verb: ConvolverNode;
const KEY = 'four-in-a-row';
const prefs = { music: localStorage.getItem(`${KEY}.music`) !== '0', sfx: localStorage.getItem(`${KEY}.sfx`) !== '0' };
const MUSIC_VOL = 0.32;

function ensure() {
  if (ctx) return ctx;
  const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  master = ctx.createGain(); master.gain.value = 0.85; master.connect(ctx.destination);
  verb = ctx.createConvolver();
  const len = ctx.sampleRate * 2.5, buf = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) { const d = buf.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.5); }
  verb.buffer = buf;
  const wet = ctx.createGain(); wet.gain.value = 0.4; verb.connect(wet).connect(master);
  sfxBus = ctx.createGain(); sfxBus.gain.value = prefs.sfx ? 0.8 : 0; sfxBus.connect(master);
  musicBus = ctx.createGain(); musicBus.gain.value = prefs.music ? MUSIC_VOL : 0; musicBus.connect(master); musicBus.connect(verb);
  return ctx;
}
export function unlock() {
  const c = ensure();
  if (c && c.state === 'suspended') c.resume();
  if (c && !timer) startMusic();
}
export const getPrefs = () => ({ ...prefs });
export function setMusic(on: boolean) {
  prefs.music = on; localStorage.setItem(`${KEY}.music`, on ? '1' : '0');
  if (ctx) musicBus.gain.setTargetAtTime(on ? MUSIC_VOL : 0, ctx.currentTime, 0.1);
}
export function setSfx(on: boolean) {
  prefs.sfx = on; localStorage.setItem(`${KEY}.sfx`, on ? '1' : '0');
  if (ctx) sfxBus.gain.setTargetAtTime(on ? 0.8 : 0, ctx.currentTime, 0.05);
}

const mtof = (m: number) => 440 * 2 ** ((m - 69) / 12);
function tone(bus: AudioNode, t: number, f: number, vol: number, dur: number, type: OscillatorType = 'sine', f2?: number) {
  const c = ctx!;
  const o = c.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t);
  if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
  const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(bus); o.start(t); o.stop(t + dur + 0.05);
}
// music-box tine: sine plus a bright, fast-decaying overtone
function tine(bus: AudioNode, t: number, f: number, vol: number) {
  tone(bus, t, f, vol, 1.4, 'sine');
  tone(bus, t, f * 4.02, vol * 0.25, 0.25, 'sine');
}
function noiseHit(t: number, vol: number, dur: number, freq: number) {
  const c = ctx!;
  const b = c.createBuffer(1, c.sampleRate * dur, c.sampleRate);
  const d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const n = c.createBufferSource(); n.buffer = b;
  const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq;
  const g = c.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  n.connect(f).connect(g).connect(sfxBus); n.start(t);
}


export type Sfx = 'drop' | 'land' | 'win' | 'lose' | 'draw' | 'click' | 'move' | 'bad';
export function sfx(kind: Sfx, x = 0) {
  const c = ensure(); if (!c || !prefs.sfx) return;
  const t = c.currentTime + 0.005;
  switch (kind) {
    case 'drop': tone(sfxBus, t, 700 - x * 40, 0.04, 0.12, 'triangle', 300); break;
    case 'land': noiseHit(t, 0.18, 0.07, 900 - x * 60); tone(sfxBus, t, 180 + x * 12, 0.1, 0.12, 'triangle', 110); break;
    case 'win': [72, 76, 79, 84, 88].forEach((m, i) => tine(sfxBus, t + i * 0.09, mtof(m), 0.07)); break;
    case 'lose': [67, 64, 60, 55].forEach((m, i) => tone(sfxBus, t + i * 0.14, mtof(m), 0.06, 0.25, 'triangle')); break;
    case 'draw': [67, 67].forEach((m, i) => tone(sfxBus, t + i * 0.18, mtof(m), 0.05, 0.2, 'triangle')); break;
    case 'move': tone(sfxBus, t, mtof(79 + x), 0.025, 0.04, 'sine'); break;
    case 'bad': tone(sfxBus, t, 140, 0.06, 0.12, 'square', 100); break;
    case 'click': tone(sfxBus, t, mtof(84), 0.04, 0.06, 'square'); break;
  }
}

// ---- music: a cool, easy-going tune in D minor, Rhodes-style keys and a walking bass, 88 BPM ----
let timer = 0, step = 0, next = 0, playing = false;
const BPM = 88;
export function setPlaying(on: boolean) { playing = on; }
function keys(t: number, f: number, vol: number, dur: number) { tone(musicBus, t, f, vol, dur, 'sine'); tone(musicBus, t, f * 2.01, vol * 0.3, dur * 0.5, 'sine'); }
// Dm7 – G7 – Cmaj7 – A7
const CH = [[62, 65, 69, 72], [55, 59, 62, 65], [60, 64, 67, 71], [57, 61, 64, 67]];
const BASS = [[38, 41, 45, 43], [43, 47, 50, 49], [36, 40, 43, 45], [45, 44, 43, 40]];
function scheduleStep(t: number, s: number) {
  const bar = Math.floor(s / 8) % 4, pos = s % 8, ch = CH[bar];
  if (pos % 2 === 0) tone(musicBus, t, mtof(BASS[bar][pos / 2]), 0.07, 0.4, 'triangle');
  if (pos === 0 || pos === 3 || (playing && pos === 6)) for (const n of ch) keys(t, mtof(n), 0.012, 0.9);
  if (playing && pos === 5 && bar % 2 === 1) tine(musicBus, t, mtof(ch[3] + 12), 0.02);
}
function startMusic() {
  const c = ctx!;
  next = c.currentTime + 0.1;
  timer = window.setInterval(() => {
    if (c.state !== 'running') return;
    while (next < c.currentTime + 0.25) { scheduleStep(next, step++); next += 60 / BPM / 2; }
  }, 40);
}
document.addEventListener('visibilitychange', () => {
  if (!ctx) return;
  if (document.hidden) ctx.suspend(); else { ctx.resume(); next = ctx.currentTime + 0.1; }
});
