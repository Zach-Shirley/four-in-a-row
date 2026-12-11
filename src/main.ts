import './style.css';
import { Board, COLS, ROWS, bestMove, type Level } from './engine';
import { getPrefs, setMusic, setPlaying, setSfx, sfx, unlock } from './audio';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const cv = $<HTMLCanvasElement>('scene');
const g = cv.getContext('2d')!;
const KEY = 'four-in-a-row';
type Opp = Level | 'friend';
type Rec = { w: number; l: number; d: number; streak: number; best: number };
const blank = (): Rec => ({ w: 0, l: 0, d: 0, streak: 0, best: 0 });
function loadRecs(): Record<Level, Rec> {
  try { const v = JSON.parse(localStorage.getItem(`${KEY}.records`) || '{}'); return { easy: { ...blank(), ...v.easy }, medium: { ...blank(), ...v.medium }, hard: { ...blank(), ...v.hard } }; }
  catch { return { easy: blank(), medium: blank(), hard: blank() }; }
}
let recs = loadRecs();
const saveRecs = () => localStorage.setItem(`${KEY}.records`, JSON.stringify(recs));

const RED = '#ff5a6e', GOLD = '#ffd166';
type State = 'menu' | 'play' | 'paused' | 'end' | 'look';
let state = 'menu' as State;
let opp: Opp = (localStorage.getItem(`${KEY}.opp`) as Opp) || 'medium';
let board = new Board();
let redSide: 1 | 2 = 1;          // which player number the red discs (you, in a computer game) are this game
let redStarts = true;
let session = { red: 0, gold: 0 };
let sel = 3;
let anim: { c: number; r: number; y: number; vy: number; p: 1 | 2; bounced: boolean } | null = null;
let thinking = 0;
let queued = -1;   // a tap made while a disc is still falling (two-player), played when it lands
let W = 0, H = 0, dpr = 1, S = 60, bx = 0, by = 0, clock = 0, last = performance.now();
let winT = 0;
let demo = true, demoT = 0;

function resize() {
  dpr = Math.min(2, devicePixelRatio || 1);
  W = innerWidth; H = innerHeight;
  cv.width = W * dpr; cv.height = H * dpr; cv.style.width = `${W}px`; cv.style.height = `${H}px`;
  S = Math.floor(Math.min((W - 44) / COLS, (H - 150) / (ROWS + 1), 96));
  bx = Math.round(W / 2 - (S * COLS) / 2);
  by = Math.round(64 + S + (H - 64 - 56 - S * (ROWS + 1)) / 2);
}
addEventListener('resize', resize); resize();

const vsComputer = () => opp !== 'friend';
const humanTurn = () => state === 'play' && !anim && !thinking && !board.over() && (!vsComputer() || board.turn === redSide);
const colorOf = (p: 1 | 2) => (p === redSide ? RED : GOLD);

// ---------- drawing ----------
function disc(x: number, y: number, r: number, p: 1 | 2, alpha = 1) {
  const red = p === redSide;
  g.globalAlpha = alpha;
  g.fillStyle = 'rgba(0,0,0,0.25)'; g.beginPath(); g.arc(x, y + r * 0.08, r, 0, 7); g.fill();
  const gr = g.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
  gr.addColorStop(0, red ? '#ffa0aa' : '#fff0b8'); gr.addColorStop(1, red ? RED : '#f0b43a');
  g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
  if (red) { g.strokeStyle = 'rgba(255,255,255,0.75)'; g.lineWidth = Math.max(2, r * 0.12); g.beginPath(); g.arc(x, y, r * 0.48, 0, 7); g.stroke(); }
  else { g.fillStyle = 'rgba(160,100,0,0.35)'; g.beginPath(); g.arc(x, y, r * 0.22, 0, 7); g.fill(); }
  g.globalAlpha = 1;
}
function draw() {
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  const bg = g.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#141b42'); bg.addColorStop(1, '#0b1028');
  g.fillStyle = bg; g.fillRect(0, 0, W, H);
  const r = S * 0.4;
  // waiting disc above the chosen column
  if ((humanTurn() || (state === 'menu' && !anim)) && state !== 'menu') {
    const x = bx + sel * S + S / 2;
    g.fillStyle = 'rgba(255,255,255,0.06)'; g.fillRect(bx + sel * S, by, S, S * ROWS);
    disc(x, by - S / 2 - Math.abs(Math.sin(clock * 3)) * 4, r, board.turn);
  }
  // discs (behind the frame)
  for (let rr = 0; rr < ROWS; rr++) for (let c = 0; c < COLS; c++) {
    const v = board.at(c, rr);
    if (!v || (anim && anim.c === c && anim.r === rr)) continue;
    disc(bx + c * S + S / 2, by + rr * S + S / 2, r, v);
  }
  if (anim) disc(bx + anim.c * S + S / 2, anim.y, r, anim.p);
  // frame with holes
  g.save();
  g.beginPath(); roundRect(bx - 10, by - 10, S * COLS + 20, S * ROWS + 20, 18);
  for (let rr = 0; rr < ROWS; rr++) for (let c = 0; c < COLS; c++) { const x = bx + c * S + S / 2, y = by + rr * S + S / 2; g.moveTo(x + r + 2, y); g.arc(x, y, r + 2, 0, Math.PI * 2, true); }
  const fr = g.createLinearGradient(0, by, 0, by + S * ROWS); fr.addColorStop(0, '#4a6cf0'); fr.addColorStop(1, '#2c46b8');
  g.fillStyle = fr; g.fill('evenodd');
  g.restore();
  g.strokeStyle = 'rgba(255,255,255,0.18)'; g.lineWidth = 2; g.beginPath(); roundRect(bx - 10, by - 10, S * COLS + 20, S * ROWS + 20, 18); g.stroke();
  // feet
  g.fillStyle = '#2c46b8'; g.beginPath(); roundRect(bx + S * 0.3, by + S * ROWS + 6, S * 0.5, 20, 6); roundRect(bx + S * (COLS - 0.8), by + S * ROWS + 6, S * 0.5, 20, 6); g.fill();
  // winning line
  if (board.winner && !anim) {
    const pulse = 0.5 + 0.5 * Math.sin(winT * 6);
    g.strokeStyle = `rgba(255,255,255,${0.6 + pulse * 0.4})`; g.lineWidth = 4;
    for (const k of board.line) { const c = k % COLS, rr = (k - c) / COLS; g.beginPath(); g.arc(bx + c * S + S / 2, by + rr * S + S / 2, r + 3 + pulse * 3, 0, 7); g.stroke(); }
  }
}
function roundRect(x: number, y: number, w: number, h: number, rad: number) {
  g.moveTo(x + rad, y); g.arcTo(x + w, y, x + w, y + h, rad); g.arcTo(x + w, y + h, x, y + h, rad); g.arcTo(x, y + h, x, y, rad); g.arcTo(x, y, x + w, y, rad); g.closePath();
}

// ---------- moves ----------
function startDrop(c: number) {
  if (!board.canDrop(c)) { sfx('bad'); return; }
  const p = board.turn;
  const r = board.drop(c);
  anim = { c, r, y: by - S / 2, vy: 0, p, bounced: false };
  if (!demo) sfx('drop', r);
}
function landed() {
  const a = anim!; anim = null;
  if (!demo) sfx('land', a.r);
  if (board.over()) { queued = -1; return gameOver(); }
  if (demo) return;
  hud();
  if (queued >= 0) { const c = queued; queued = -1; if (humanTurn() && board.canDrop(c)) { sel = c; startDrop(c); return; } }
  if (vsComputer() && board.turn !== redSide) {
    thinking = window.setTimeout(() => {
      thinking = 0;
      if (state !== 'play') return;
      startDrop(bestMove(board, opp as Level));
    }, 380);
  }
}
function gameOver() {
  winT = 0;
  if (demo) { demoT = 2.2; return; }
  const w = board.winner;
  const redWon = w === redSide, goldWon = w !== 0 && !redWon;
  if (redWon) session.red++; else if (goldWon) session.gold++;
  if (vsComputer()) {
    const rec = recs[opp as Level];
    if (redWon) { rec.w++; rec.streak++; rec.best = Math.max(rec.best, rec.streak); } else if (goldWon) { rec.l++; rec.streak = 0; } else rec.d++;
    saveRecs();
  }
  hud();
  setTimeout(() => sfx(w === 0 ? 'draw' : vsComputer() && goldWon ? 'lose' : 'win'), 150);
  setTimeout(() => {
    if (state !== 'play') return;
    state = 'end'; setPlaying(false); $('turn').hidden = true;
    const rec = vsComputer() ? recs[opp as Level] : null;
    $('end-title').textContent = w === 0 ? "It's a draw!" : vsComputer() ? (redWon ? 'You win!' : 'The computer wins') : redWon ? 'Red wins!' : 'Gold wins!';
    $('end-score').textContent = `${session.red} – ${session.gold}`;
    $('end-text').textContent = rec
      ? (redWon && rec.streak > 1 ? `${rec.streak} wins in a row on ${opp}! ` : '') + `On ${opp}: ${rec.w} won, ${rec.l} lost, ${rec.d} drawn.` + (goldWon && opp !== 'easy' ? ' Tip: block any three in a line, and aim for the middle columns.' : '')
      : 'Red – Gold this session. Whoever didn’t start goes first next.';
    show('end');
  }, 1300);
}
function hud() {
  $('h-mode').textContent = vsComputer() ? opp[0].toUpperCase() + opp.slice(1) : '2 players';
  $('h-score').textContent = `${session.red}–${session.gold}`;
  const p = board.turn, t = $('turn');
  t.hidden = state !== 'play' || board.over();
  $('turn-dot').style.background = colorOf(p);
  $('turn-text').textContent = vsComputer() ? (p === redSide ? 'Your turn' : 'Computer is thinking…') : `${p === redSide ? 'Red' : 'Gold'}'s turn`;
  $<HTMLButtonElement>('undo').disabled = !board.moves.length || board.over() || (vsComputer() && !board.moves.some((_, i) => (i % 2 === 0 ? 1 : 2) === redSide));
}

// ---------- loop ----------
function frame(now: number) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now; clock += dt; winT += dt;
  if (anim && state !== 'paused') {
    const target = by + anim.r * S + S / 2;
    anim.vy += 4200 * dt * (S / 70); anim.y += anim.vy * dt;
    if (anim.y >= target) {
      anim.y = target;
      if (!anim.bounced && anim.vy > 400) { anim.vy = -anim.vy * 0.22; anim.bounced = true; } else landed();
    }
  }
  if (demo && state === 'menu' && !anim) {
    demoT -= dt;
    if (demoT <= 0) {
      if (board.over()) { board = new Board(); demoT = 0.4; }
      else { startDrop(bestMove(board, 'medium')); demoT = 0.55; }
    }
  }
  draw();
  requestAnimationFrame(frame);
}

// ---------- states ----------
function newGame() {
  clearTimeout(thinking); thinking = 0; anim = null; demo = false; queued = -1;
  board = new Board();
  redSide = redStarts ? 1 : 2;   // player 1 always moves first
  redStarts = !redStarts;
  state = 'play'; hideAll(); $('hud').hidden = false; setPlaying(true); hud();
  if (vsComputer()) banner(redSide === 1 ? 'You go first' : 'Computer goes first');
  else banner(`${redSide === 1 ? 'Red' : 'Gold'} goes first`);
  if (vsComputer() && board.turn !== redSide) thinking = window.setTimeout(() => { thinking = 0; if (state === 'play') startDrop(bestMove(board, opp as Level)); }, 700);
}
function start() { session = { red: 0, gold: 0 }; redStarts = true; localStorage.setItem(`${KEY}.opp`, opp); newGame(); }
function pause() {
  if (state !== 'play') return;
  state = 'paused'; setPlaying(false); show('paused'); (document.activeElement as HTMLElement | null)?.blur();
  if (thinking) { clearTimeout(thinking); thinking = 0; }   // the computer moves again after Resume
}
function resume() {
  if (state !== 'paused') return;
  state = 'play'; hideAll(); setPlaying(true); last = performance.now();
  if (vsComputer() && !board.over() && !anim && board.turn !== redSide) thinking = window.setTimeout(() => { thinking = 0; if (state === 'play') startDrop(bestMove(board, opp as Level)); }, 400);
  hud();
}
function undo() {
  if (state !== 'play' || anim || board.over()) return;
  if (vsComputer()) {
    if (thinking) { clearTimeout(thinking); thinking = 0; }
    // take back moves until it's your turn again, removing your last move
    let n = 0;
    do { if (!board.undo()) break; n++; } while (board.turn !== redSide || n < 1);
    if (n === 0) return;
  } else if (!board.undo()) return;
  sfx('move', -5); hud();
}
const OVERLAYS = ['menu', 'how', 'paused', 'end'];
function show(id: string) { for (const o of OVERLAYS) $(o).hidden = o !== id; $(id).querySelector<HTMLElement>('.btn.primary')?.focus({ preventScroll: true }); }
function hideAll() { for (const o of OVERLAYS) $(o).hidden = true; }
function banner(text: string) { const b = $('banner'); b.textContent = text; b.classList.remove('show'); void b.offsetWidth; b.classList.add('show'); }
function syncToggles() { const p = getPrefs(); $('music-btn').setAttribute('aria-pressed', String(p.music)); $('sfx-btn').setAttribute('aria-pressed', String(p.sfx)); }
function syncOpp() { $('opp').querySelectorAll<HTMLElement>('.chip').forEach(c => c.setAttribute('aria-pressed', String(c.dataset.v === opp))); }
function openMenu() {
  clearTimeout(thinking); thinking = 0;
  state = 'menu'; demo = true; anim = null; board = new Board(); redSide = 1; demoT = 0.6; setPlaying(false);
  $('hud').hidden = true; $('turn').hidden = true;
  recs = loadRecs();
  const parts = (['easy', 'medium', 'hard'] as Level[]).filter(l => recs[l].w + recs[l].l + recs[l].d).map(l => `${l[0].toUpperCase() + l.slice(1)} ${recs[l].w}–${recs[l].l}${recs[l].best > 1 ? ` (best run ${recs[l].best})` : ''}`);
  $('records').textContent = parts.length ? `Wins–losses: ${parts.join(' · ')}` : '';
  syncOpp(); syncToggles(); show('menu');
}

const click = (id: string, fn: () => void) => $(id).addEventListener('click', () => { unlock(); sfx('click'); fn(); });
$('opp').querySelectorAll<HTMLElement>('.chip').forEach(c => c.addEventListener('click', () => { unlock(); sfx('click'); opp = c.dataset.v as Opp; syncOpp(); }));
click('play', start);
click('how-btn', () => show('how'));
click('how-close', () => { localStorage.setItem(`${KEY}.seenHow`, '1'); openMenu(); });
click('pause', pause);
click('resume', resume);
click('restart', newGame);
click('quit', openMenu);
click('undo', undo);
click('end-primary', newGame);
click('end-secondary', openMenu);
click('end-look', () => { state = 'look'; hideAll(); $('hud').hidden = true; banner('Tap to go back'); });
click('music-btn', () => { setMusic(!getPrefs().music); syncToggles(); });
click('sfx-btn', () => { setSfx(!getPrefs().sfx); syncToggles(); });

// ---------- input ----------
const colAt = (x: number) => Math.floor((x - bx) / S);
cv.addEventListener('pointermove', e => { if (state !== 'play') return; const c = colAt(e.clientX); if (c >= 0 && c < COLS && c !== sel) { sel = c; if (humanTurn()) sfx('move', c); } });
cv.addEventListener('pointerdown', e => {
  unlock();
  if (state === 'look') { e.preventDefault(); state = 'end'; show('end'); return; }
  const c = colAt(e.clientX);
  if (c < 0 || c >= COLS) return;
  if (state === 'play' && anim && !vsComputer() && !board.over()) { queued = c; return; }
  if (!humanTurn()) return;
  sel = c; startDrop(c);
});
addEventListener('keydown', e => {
  unlock();
  if (e.code === 'Escape' || e.code === 'KeyP') { if (state === 'play') return pause(); if (state === 'paused') return resume(); if (!$('how').hidden) { localStorage.setItem(`${KEY}.seenHow`, '1'); return openMenu(); } }
  if (state === 'look') { state = 'end'; show('end'); return; }
  if (state === 'end' && (e.code === 'Enter' || e.code === 'Space') && document.activeElement === document.body) { e.preventDefault(); newGame(); return; }
  if (state !== 'play') return;
  if (e.code === 'ArrowLeft' || e.code === 'KeyA') { e.preventDefault(); sel = (sel + COLS - 1) % COLS; sfx('move', sel); }
  if (e.code === 'ArrowRight' || e.code === 'KeyD') { e.preventDefault(); sel = (sel + 1) % COLS; sfx('move', sel); }
  const n = /^Digit([1-7])$/.exec(e.code);
  if (n) { sel = Number(n[1]) - 1; if (humanTurn()) startDrop(sel); return; }
  if ((e.code === 'Space' || e.code === 'Enter' || e.code === 'ArrowDown' || e.code === 'KeyS') && !e.repeat) { e.preventDefault(); if (humanTurn()) startDrop(sel); }
  if ((e.code === 'KeyZ' || e.code === 'KeyU') && !e.repeat) undo();
});
addEventListener('blur', pause);
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });

if ('serviceWorker' in navigator && import.meta.env.PROD) navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => {});
(window as unknown as Record<string, unknown>).__four = {
  get state() { return state; }, get board() { return board; }, get redSide() { return redSide; }, get busy() { return !humanTurn(); },
  get layout() { return { S, bx, by }; }, hint: (lvl: Level = 'hard') => bestMove(board, lvl),
};

if (!localStorage.getItem(`${KEY}.seenHow`)) { openMenu(); show('how'); } else openMenu();
requestAnimationFrame(frame);
