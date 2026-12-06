// De puzzel: sorteer kapotte LED-modules tot elk cabinet één kleur heeft (Bottles-principe).
import { TAU, YEL, FONT_IMPACT, FONT_UI, mulberry32, clamp, lerp, easeOutCubic, easeOutBack, pick, rr, hexToRgb } from './util.js';
import { drawDoc, drawBubble } from './doc.js';
import { sfx } from './audio.js';

export const COLORS = ['#ff1a1a', '#ff6200', '#ffc400', '#14ff3c', '#00e8ff', '#1f4bff', '#9d2bff', '#ff14d0', '#ffffff', '#ff8ab8'];
export const CAP = 4;

const LINES = {
  bad: ['PAST NIET, LUL!', 'VERKEERDE KLEUR, KOLERE!', 'DAT PAST TOCH NIET?!', 'KIJK NOU EENS GOED!', 'GODVERDOMME, OPLETTEN!', 'ZIT AL VOL, SUKKEL!'],
  full: ['DIE DOET HET WEER!', 'HOPPA!', 'PRACHTIG.', 'ZO MOET DAT.', 'STRAK!', 'CABINET OK!'],
  win: ['GEREPAREERD! BIERTJE?', 'DE WALL LEEFT!', 'IK BEN GOED HÈ.', 'KLAAR. FACTUUR VOLGT.'],
  idle: ['KOMT ER NOG WAT VAN?', 'IK WORD NIET PER UUR BETAALD HÈ...', 'HMMM...', 'DE SHOW BEGINT ZO, HÈ!'],
  undo: ['TERUG? OKÉ DAN...', 'FOUTJE? KAN GEBEUREN.'],
  stuck: ['VASTGELOPEN! KOLERE! UNDO OF OPNIEUW.', 'GEEN ZET MEER, GODVERDOMME!'],
  hint: ['LUI HOOR... DEZE DAN.', 'KIJK, DAAR. GRAAG GEDAAN.'],
  extra: ['EXTRA CABINET UIT DE BUS GEHAALD.', 'RESERVE! LAATSTE HÈ.'],
  start: ['AAN DE SLAG!', 'WIE HEEFT DIT ZO ACHTERGELATEN?!', 'OKÉ. REPAREREN MAAR.'],
  hidden: ['DODE PIXELS! WAT ZIT DAARONDER?', 'DONKERE MODULES... SPANNEND.'],
};

// ---------- level-generatie + solver
export function levelParams(L) {
  const nCol = Math.min(10, 3 + Math.floor((L - 1) / 2));
  const hidden = (L >= 8 && L % 3 === 2) || (L > 24 && L % 2 === 0);
  return { nCol, empty: 2, hidden };
}

const isDone = tubes => tubes.every(t => t.length === 0 || (t.length === CAP && t.every(c => c === t[0])));
function legalMoves(tubes) {
  const out = [];
  for (let i = 0; i < tubes.length; i++) {
    const s = tubes[i]; if (!s.length) continue;
    const top = s[s.length - 1];
    const uniform = s.every(c => c === top);
    if (uniform && s.length === CAP) continue;
    let run = 1; while (run < s.length && s[s.length - 1 - run] === top) run++;
    let triedEmpty = false;
    for (let j = 0; j < tubes.length; j++) {
      if (i === j) continue;
      const d = tubes[j];
      if (d.length >= CAP) continue;
      if (d.length && d[d.length - 1] !== top) continue;
      if (!d.length) { if (uniform || triedEmpty) continue; triedEmpty = true; }
      out.push([i, j, Math.min(run, CAP - d.length)]);
    }
  }
  return out;
}
function applyMove(tubes, [i, j, n]) {
  const t = tubes.map(x => x.slice());
  for (let k = 0; k < n; k++) t[j].push(t[i].pop());
  return t;
}
const keyOf = tubes => tubes.map(t => t.join(',')).sort().join('|');

export function solve(tubes, limit = 120000) {
  const seen = new Set();
  let count = 0;
  const path = [];
  function dfs(t) {
    if (isDone(t)) return true;
    if (++count > limit) return false;
    const k = keyOf(t); if (seen.has(k)) return false; seen.add(k);
    const moves = legalMoves(t);
    // heuristiek: eerst zetten die op een gelijke kleur stapelen
    moves.sort((a, b) => (t[b[1]].length ? 1 : 0) - (t[a[1]].length ? 1 : 0));
    for (const m of moves) {
      path.push(m);
      if (dfs(applyMove(t, m))) return true;
      path.pop();
      if (count > limit) return false;
    }
    return false;
  }
  return dfs(tubes) ? path.slice() : null;
}

export function genLevel(L) {
  const { nCol, empty, hidden } = levelParams(L);
  for (let attempt = 0; attempt < 80; attempt++) {
    const rnd = mulberry32(L * 7919 + 17 + attempt * 104729);
    const items = [];
    for (let c = 0; c < nCol; c++) for (let k = 0; k < CAP; k++) items.push(c);
    for (let i = items.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [items[i], items[j]] = [items[j], items[i]]; }
    const tubes = [];
    for (let t = 0; t < nCol; t++) tubes.push(items.slice(t * CAP, t * CAP + CAP));
    for (let e = 0; e < empty; e++) tubes.push([]);
    if (tubes.some(t => t.length === CAP && t.every(c => c === t[0]))) continue;
    // niet te makkelijk: tel aangrenzende gelijke paren
    let pairs = 0; tubes.forEach(t => { for (let k = 1; k < t.length; k++) if (t[k] === t[k - 1]) pairs++; });
    if (pairs > nCol * .8 && attempt < 40) continue;
    const sol = solve(tubes, 150000);
    if (sol) return { L, nCol, hidden, tubes, par: sol.length };
  }
  // noodgreep
  const tubes = []; for (let c = 0; c < nCol; c++) tubes.push([c, c, c, c]); tubes.push([], []);
  return { L, nCol, hidden: false, tubes, par: 0 };
}

// ---------- sprites
function glowSprite(color, w, h, dpr) {
  const pad = Math.max(w, h) * .35;
  const c = document.createElement('canvas');
  c.width = Math.ceil((w + pad * 2) * dpr); c.height = Math.ceil((h + pad * 2) * dpr);
  const x = c.getContext('2d'); x.scale(dpr, dpr);
  x.shadowColor = color; x.shadowBlur = pad * .8; x.fillStyle = color;
  x.globalAlpha = .85;
  rr(x, pad, pad, w, h, Math.min(w, h) * .12); x.fill();
  x.fill();
  c.pad = pad;
  return c;
}
function moduleSprite(color, w, h, dpr, hidden) {
  const c = document.createElement('canvas');
  c.width = Math.ceil(w * dpr); c.height = Math.ceil(h * dpr);
  const x = c.getContext('2d'); x.scale(dpr, dpr);
  rr(x, 0, 0, w, h, Math.min(w, h) * .12);
  x.fillStyle = '#08080a'; x.fill();
  const cols = 8, rows = 4;
  const px = w / cols, py = h / rows;
  const r = Math.min(px, py) * .3;
  if (hidden) {
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      x.fillStyle = (i * 7 + j * 3) % 11 === 0 ? '#3a3a40' : '#1c1c21';
      x.beginPath(); x.arc(px * (i + .5), py * (j + .5), r, 0, TAU); x.fill();
    }
    x.fillStyle = 'rgba(233,180,0,.55)'; x.font = `${h * .62}px ${FONT_IMPACT}`; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText('?', w / 2, h / 2 + h * .03);
  } else {
    const [R, G, B] = hexToRgb(color);
    // module licht zelf ook op
    x.save(); rr(x, 0, 0, w, h, Math.min(w, h) * .12); x.clip();
    x.fillStyle = `rgba(${R},${G},${B},.10)`; x.fillRect(0, 0, w, h);
    x.globalCompositeOperation = 'lighter';
    const rr2 = Math.min(px, py) * .36;
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const cx = px * (i + .5), cy = py * (j + .5);
      const g = x.createRadialGradient(cx, cy, rr2 * .8, cx, cy, rr2 * 1.9);
      g.addColorStop(0, `rgba(${R},${G},${B},.55)`); g.addColorStop(1, `rgba(${R},${G},${B},0)`);
      x.fillStyle = g; x.fillRect(cx - rr2 * 2, cy - rr2 * 2, rr2 * 4, rr2 * 4);
    }
    x.globalCompositeOperation = 'source-over';
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const cx = px * (i + .5), cy = py * (j + .5);
      x.fillStyle = `rgb(${R},${G},${B})`;
      x.beginPath(); x.arc(cx, cy, rr2, 0, TAU); x.fill();
      const hg = x.createRadialGradient(cx, cy, 0, cx, cy, rr2 * .55);
      hg.addColorStop(0, 'rgba(255,255,255,.9)'); hg.addColorStop(1, `rgba(${Math.min(255, R + 90)},${Math.min(255, G + 90)},${Math.min(255, B + 90)},0)`);
      x.fillStyle = hg; x.beginPath(); x.arc(cx, cy, rr2 * .55, 0, TAU); x.fill();
    }
    x.restore();
  }
  x.strokeStyle = 'rgba(255,255,255,.08)'; x.lineWidth = 1; rr(x, .5, .5, w - 1, h - 1, Math.min(w, h) * .12); x.stroke();
  return c;
}

export class Puzzle {
  constructor(canvas, opts = {}) {
    this.cv = canvas; this.ctx = canvas.getContext('2d');
    this.o = opts;
    this.time = 0; this.particles = []; this.flying = []; this.sel = -1; this.liftT = 0;
    this.doc = { pose: null, poseT: 0, mood: 0, speech: null, t: 0, talk: 0, blinkT: 2, cheerT: 0 };
    this.idleT = 0;
    canvas.addEventListener('pointerdown', e => this.onPointer(e));
  }
  start(level) {
    const lv = genLevel(level);
    this.level = level; this.lv = lv;
    this.tubes = lv.tubes.map(t => t.map((c, k) => ({ c, h: lv.hidden && k < t.length - 1, flash: 0 })));
    this.history = []; this.moves = 0; this.extraUsed = false; this.won = false;
    this.sel = -1; this.flying = []; this.particles = []; this.completeT = this.tubes.map(() => -1);
    this.pending = this.tubes.map(() => 0);
    this.hintMove = null;
    this.resize();
    this.say(lv.hidden ? pick(LINES.hidden) : pick(LINES.start), 1.5);
    this.emit('change');
  }
  emit(ev, data) { if (this.o.on) this.o.on(ev, data); }
  say(text, dur = 1.6, angry = false) {
    this.doc.speech = { text, t: 0, dur: dur + text.length * .03, angry };
    sfx.babble(Math.round(text.length / 3), angry ? .8 : .2);
    this.idleT = 0;
  }

  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    const W = this.cv.clientWidth, H = this.cv.clientHeight;
    if (!W || !H) return;
    this.cv.width = Math.round(W * dpr); this.cv.height = Math.round(H * dpr);
    this.dpr = dpr; this.W = W; this.H = H;
    const portrait = H > W * 1.05;
    this.portrait = portrait;
    // zone voor de dokter
    if (portrait) {
      this.docZone = { x: 0, y: H - Math.min(H * .24, 210), w: W, h: Math.min(H * .24, 210) };
      this.area = { x: 8, y: 8, w: W - 16, h: this.docZone.y - 8 };
    } else {
      const zw = Math.min(W * .22, 260);
      this.docZone = { x: 0, y: 0, w: zw, h: H };
      this.area = { x: zw, y: 8, w: W - zw - 12, h: H - 16 };
    }
    this.layoutTubes();
  }
  layoutTubes() {
    if (!this.tubes) return;
    const n = this.tubes.length, A = this.area;
    const ratio = 2.75; // hoogte/breedte cabinet
    let best = null;
    for (let rows = 1; rows <= 3; rows++) {
      const per = Math.ceil(n / rows);
      const cellW = A.w / per, cellH = A.h / rows;
      const w = Math.min(cellW * .74, (cellH * .80) / ratio, 120);
      if (!best || w > best.w) best = { rows, per, w, cellW, cellH };
    }
    const { rows, per, w } = best;
    const h = w * ratio;
    this.tw = w; this.th = h;
    const gapX = Math.min((A.w - per * w) / (per + 1), w * .6);
    const rowH = h * 1.22;
    const totalH = rows * rowH;
    const y0 = A.y + (A.h - totalH) / 2 + h * .2;
    this.rects = [];
    for (let i = 0; i < n; i++) {
      const r = Math.floor(i / per), k = i % per;
      const inRow = Math.min(per, n - r * per);
      const rowW = inRow * w + (inRow - 1) * gapX;
      const x = A.x + (A.w - rowW) / 2 + k * (w + gapX);
      this.rects.push({ x, y: y0 + r * rowH, w, h });
    }
    const pad = w * .1;
    this.mw = w - pad * 2;
    this.top = h * .1;
    this.mh = (h - this.top - pad) / CAP;
    this.pad = pad;
    this.sprites = COLORS.map(c => moduleSprite(c, this.mw, this.mh * .92, this.dpr, false));
    this.hiddenSprite = moduleSprite('#000', this.mw, this.mh * .92, this.dpr, true);
    this.glows = COLORS.map(c => glowSprite(c, this.mw, this.mh * .92, this.dpr));
    // achtergrond met printplaatsporen
    this.bg = document.createElement('canvas'); this.bg.width = this.cv.width; this.bg.height = this.cv.height;
    const b = this.bg.getContext('2d'); b.scale(this.dpr, this.dpr);
    b.fillStyle = '#050505'; b.fillRect(0, 0, this.W, this.H);
    const rnd = mulberry32(42);
    b.lineWidth = 1.2; b.strokeStyle = 'rgba(233,180,0,.07)';
    for (let k = 0; k < 40; k++) {
      let x = rnd() * this.W, y = rnd() * this.H; b.beginPath(); b.moveTo(x, y);
      for (let s = 0; s < 4; s++) { if (rnd() < .5) x += (rnd() - .5) * 300; else y += (rnd() - .5) * 300; const dg = (rnd() - .5) * 60; x += dg; y += Math.abs(dg); b.lineTo(x, y); }
      b.stroke(); b.fillStyle = 'rgba(233,180,0,.1)'; b.beginPath(); b.arc(x, y, 3, 0, TAU); b.fill();
    }
    const vg = b.createRadialGradient(this.W / 2, this.H / 2, 0, this.W / 2, this.H / 2, Math.max(this.W, this.H) * .7);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.6)');
    b.fillStyle = vg; b.fillRect(0, 0, this.W, this.H);
  }
  slotPos(i, k) {
    const R = this.rects[i];
    return { x: R.x + this.pad, y: R.y + R.h - this.pad - (k + 1) * this.mh + this.mh * .04 };
  }

  // ---------- input
  onPointer(e) {
    if (this.won || !this.rects) return;
    const r = this.cv.getBoundingClientRect();
    const x = e.clientX - r.left, y = e.clientY - r.top;
    // tik op de dokter = hij vloekt
    const dz = this.docRect;
    if (dz && x > dz.x && x < dz.x + dz.w && y > dz.y && y < dz.y + dz.h) { this.say(pick(['AU! NIET PORREN!', 'HÉ! HANDEN THUIS!', 'IK BEN AAN HET WERK, KOLERE!', 'WAT MOET JE?!']), 1.2, true); this.doc.pose = 'fist'; this.doc.poseT = 0; return; }
    let hit = -1;
    this.rects.forEach((R, i) => { if (x > R.x - this.tw * .2 && x < R.x + R.w + this.tw * .2 && y > R.y - this.th * .35 && y < R.y + R.h + 6) hit = i; });
    if (hit < 0) { this.sel = -1; return; }
    this.tap(hit);
  }
  tap(i) {
    const t = this.tubes[i];
    if (this.flying.length) return;
    if (this.sel < 0) {
      if (!t.length || this.completeT[i] >= 0) return;
      this.sel = i; this.liftT = 0; sfx.select(); return;
    }
    if (this.sel === i) { this.sel = -1; return; }
    const s = this.tubes[this.sel];
    const top = s[s.length - 1];
    if (t.length >= CAP || (t.length && t[t.length - 1].c !== top.c)) {
      sfx.bad();
      this.doc.mood = Math.min(1, this.doc.mood + .25);
      this.doc.pose = 'fist'; this.doc.poseT = 0;
      this.say(pick(LINES.bad), 1.1, true);
      this.shakeTube = { i, t: 0 };
      // wissel selectie naar nieuwe tube als die een top heeft
      if (t.length && this.completeT[i] < 0) { this.sel = i; this.liftT = 0; } else this.sel = -1;
      return;
    }
    this.doMove(this.sel, i);
    this.sel = -1;
  }
  doMove(i, j) {
    const s = this.tubes[i], d = this.tubes[j];
    const top = s[s.length - 1];
    let run = 1; while (run < s.length && s[s.length - 1 - run].c === top.c && !s[s.length - 1 - run].h) run++;
    const n = Math.min(run, CAP - d.length);
    this.history.push(this.tubes.map(t => t.map(m => ({ ...m }))));
    this.hintMove = null;
    const lift = this.th * .3;
    for (let k = 0; k < n; k++) {
      const m = s.pop();
      const from = this.slotPos(i, s.length); from.y -= lift;
      d.push(m);
      const to = this.slotPos(j, d.length - 1);
      this.flying.push({ m, j, from, to, t: -k * .07, dur: .34 });
      this.pending[j]++;
    }
    // onthul nieuwe top
    if (s.length && s[s.length - 1].h) { s[s.length - 1].h = false; s[s.length - 1].flash = 1; sfx.pop(); }
    this.moves++;
    sfx.move();
    this.emit('change');
  }
  undo() {
    if (!this.history.length || this.flying.length || this.won) return;
    this.tubes = this.history.pop();
    this.completeT = this.tubes.map((t, i) => this.isFull(t) ? 0 : -1);
    while (this.completeT.length < this.tubes.length) this.completeT.push(-1);
    this.pending = this.tubes.map(() => 0);
    this.sel = -1; this.moves++;
    sfx.undo();
    if (Math.random() < .4) this.say(pick(LINES.undo), 1);
    this.layoutTubes();
    this.emit('change');
  }
  addExtra() {
    if (this.extraUsed || this.won) return false;
    this.extraUsed = true;
    this.history.push(this.tubes.map(t => t.map(m => ({ ...m }))));
    this.tubes.push([]); this.completeT.push(-1); this.pending.push(0);
    this.layoutTubes();
    this.say(pick(LINES.extra), 1.2);
    sfx.clunk();
    this.emit('change');
    return true;
  }
  hint() {
    if (this.won || this.flying.length) return;
    const plain = this.tubes.map(t => t.map(m => m.c));
    const sol = solve(plain, 60000);
    if (sol && sol.length) { this.hintMove = { i: sol[0][0], j: sol[0][1], t: 0 }; this.say(pick(LINES.hint), 1.2); }
    else this.say(pick(LINES.stuck), 1.6, true);
  }
  isFull(t) { return t.length === CAP && t.every(m => m.c === t[0].c && !m.h); }
  checkState() {
    let all = true;
    this.tubes.forEach((t, i) => {
      if (this.isFull(t)) {
        if (this.completeT[i] < 0) {
          this.completeT[i] = 0; sfx.complete();
          const R = this.rects[i];
          for (let k = 0; k < 26; k++) this.particles.push({ x: R.x + R.w / 2, y: R.y + R.h * .5, vx: (Math.random() - .5) * 260, vy: -Math.random() * 320 - 60, life: .9, max: .9, c: COLORS[t[0].c], s: 2 + Math.random() * 3 });
          if (!this.tubes.every(tt => !tt.length || this.isFull(tt))) { this.doc.pose = 'thumb'; this.doc.poseT = 0; if (Math.random() < .6) this.say(pick(LINES.full), 1); }
        }
      } else if (t.length) all = false;
    });
    if (all && !this.won) {
      this.won = true;
      this.doc.pose = 'cheer'; this.doc.poseT = 0; this.doc.mood = 0;
      this.say(pick(LINES.win), 2.4);
      sfx.win();
      for (let k = 0; k < 140; k++) this.particles.push({ x: this.W / 2, y: this.H * .4, vx: (Math.random() - .5) * 900, vy: -Math.random() * 700 - 100, life: 1.6 + Math.random(), max: 2.6, c: COLORS[k % COLORS.length], s: 3 + Math.random() * 4, sq: true });
      setTimeout(() => this.emit('win', { moves: this.moves, level: this.level }), 1300);
      return;
    }
    // vastgelopen?
    if (!this.won && !this.flying.length) {
      const plain = this.tubes.map(t => t.map(m => m.c));
      if (!legalMoves(plain).length) { this.say(pick(LINES.stuck), 2, true); this.doc.mood = 1; }
    }
  }

  // ---------- loop
  update(dt) {
    this.time += dt; this.liftT = Math.min(1, this.liftT + dt * 8);
    const d = this.doc;
    d.t += dt; d.poseT += dt;
    if (d.pose && d.pose !== 'cheer' && d.poseT > 1.2) d.pose = null;
    if (d.pose === 'cheer' && !this.won && d.poseT > 2) d.pose = null;
    d.mood = Math.max(0, d.mood - dt * .12);
    d.blinkT -= dt; d.blink = d.blinkT < 0; if (d.blinkT < -.12) d.blinkT = 2 + Math.random() * 3;
    if (d.speech) { d.speech.t += dt; d.talk = d.speech.t < d.speech.dur * .6 ? Math.abs(Math.sin(d.speech.t * 18)) : 0; if (d.speech.t > d.speech.dur) d.speech = null; } else d.talk = 0;
    this.idleT += dt;
    if (this.idleT > 18 && !this.won) this.say(pick(LINES.idle), 1.4);
    let landed = false;
    for (const f of this.flying) {
      f.t += dt / f.dur;
      if (f.t >= 1 && !f.done) { f.done = true; this.pending[f.j]--; landed = true; sfx.land(); }
    }
    if (this.flying.length && this.flying.every(f => f.done)) { this.flying = []; this.checkState(); }
    for (let i = 0; i < this.completeT.length; i++) if (this.completeT[i] >= 0) this.completeT[i] += dt;
    for (const t of this.tubes) for (const m of t) if (m.flash > 0) m.flash = Math.max(0, m.flash - dt * 2);
    for (const p of this.particles) { p.life -= dt; p.vy += 600 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= .99; }
    this.particles = this.particles.filter(p => p.life > 0);
    if (this.shakeTube) { this.shakeTube.t += dt; if (this.shakeTube.t > .35) this.shakeTube = null; }
    if (this.hintMove) this.hintMove.t += dt;
  }

  drawTube(ctx, i) {
    const R = this.rects[i], t = this.tubes[i];
    let ox = 0;
    if (this.shakeTube && this.shakeTube.i === i) ox = Math.sin(this.shakeTube.t * 60) * 5 * (1 - this.shakeTube.t / .35);
    const done = this.completeT[i] >= 0;
    const x = R.x + ox, y = R.y, w = R.w, h = R.h;
    // frame
    const g = ctx.createLinearGradient(x, 0, x + w, 0);
    g.addColorStop(0, '#2c2e35'); g.addColorStop(.18, '#181a1f'); g.addColorStop(.82, '#15171b'); g.addColorStop(1, '#2a2c33');
    rr(ctx, x - w * .06, y - h * .02, w * 1.12, h * 1.04, w * .1);
    ctx.fillStyle = g; ctx.fill();
    ctx.strokeStyle = done ? YEL : (this.sel === i ? '#ffffff' : '#3b3e46'); ctx.lineWidth = done || this.sel === i ? 2 : 1.2; ctx.stroke();
    // binnenbak
    rr(ctx, x + this.pad * .6, y + this.top * .9, w - this.pad * 1.2, h - this.top * .9 - this.pad * .4, w * .05);
    ctx.fillStyle = '#030304'; ctx.fill();
    // kop met status-led en handgreep
    ctx.fillStyle = '#0b0b0d'; rr(ctx, x + w * .3, y + h * .015, w * .4, h * .03, 3); ctx.fill();
    ctx.fillStyle = done ? '#1fff5a' : (t.length ? '#ff2b2b' : '#333');
    if (done || Math.floor(this.time * 2 + i) % 2) { ctx.beginPath(); ctx.arc(x + w * .85, y + this.top * .5, Math.max(2, w * .035), 0, TAU); ctx.fill(); }
    // boutjes
    ctx.fillStyle = '#4a4d56';
    for (const [bx, by] of [[x - w * .02, y + h * .03], [x + w * 1.02, y + h * .03], [x - w * .02, y + h * .97], [x + w * 1.02, y + h * .97]]) { ctx.beginPath(); ctx.arc(bx, by, Math.max(1.5, w * .03), 0, TAU); ctx.fill(); }
    // modules
    const show = t.length - this.pending[i];
    for (let k = 0; k < show; k++) {
      const m = t[k];
      let p = this.slotPos(i, k); let px = p.x + ox, py = p.y;
      if (this.sel === i && k === t.length - 1) py -= this.th * .3 * easeOutBack(this.liftT);
      else if (this.sel === i) {
        // hele run optillen
        const top = t[t.length - 1]; let run = 1; while (run < t.length && t[t.length - 1 - run].c === top.c && !t[t.length - 1 - run].h) run++;
        if (k >= t.length - run) py -= this.th * .3 * easeOutBack(this.liftT);
      }
      this.drawModule(ctx, m, px, py);
    }
    // voltooid: lichtsweep
    if (done) {
      const ct = this.completeT[i];
      if (ct < 1) {
        const sy = y + h - ct * h * 1.2;
        const gg = ctx.createLinearGradient(0, sy - h * .15, 0, sy + h * .15);
        gg.addColorStop(0, 'rgba(255,255,255,0)'); gg.addColorStop(.5, 'rgba(255,255,255,.6)'); gg.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = gg; ctx.fillRect(x, y, w, h);
      }
      ctx.fillStyle = YEL; ctx.font = `${Math.max(9, w * .16)}px ${FONT_IMPACT}`; ctx.textAlign = 'center';
      ctx.fillText('OK', x + w * .2, y + this.top * .72);
    }
    // hint
    if (this.hintMove && (this.hintMove.i === i || this.hintMove.j === i) && this.hintMove.t < 4) {
      const a = .5 + .5 * Math.sin(this.hintMove.t * 10);
      ctx.strokeStyle = `rgba(233,180,0,${a})`; ctx.lineWidth = 3;
      rr(ctx, x - w * .12, y - h * .06, w * 1.24, h * 1.12, w * .14); ctx.stroke();
      ctx.fillStyle = YEL; ctx.font = `${w * .3}px ${FONT_IMPACT}`; ctx.textAlign = 'center';
      ctx.fillText(this.hintMove.i === i ? '1' : '2', x + w / 2, y - h * .08);
    }
  }
  drawModule(ctx, m, x, y) {
    const spr = m.h ? this.hiddenSprite : this.sprites[m.c];
    if (!m.h && this.glows) {
      const g = this.glows[m.c], p = g.pad;
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = .55;
      ctx.drawImage(g, x - p, y - p, this.mw + p * 2, this.mh * .92 + p * 2);
      ctx.restore();
    }
    ctx.drawImage(spr, x, y, this.mw, this.mh * .92);
    if (m.flash > 0) { ctx.fillStyle = `rgba(255,255,255,${m.flash * .8})`; rr(ctx, x, y, this.mw, this.mh * .92, 4); ctx.fill(); }
  }

  draw() {
    const ctx = this.ctx;
    if (!this.rects) return;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.drawImage(this.bg, 0, 0, this.W, this.H);
    for (let i = 0; i < this.tubes.length; i++) this.drawTube(ctx, i);
    // vliegende modules
    for (const f of this.flying) {
      if (f.done) continue;
      const p = clamp(f.t, 0, 1);
      if (f.t < 0) { this.drawModule(ctx, f.m, f.from.x, f.from.y); continue; }
      const e = easeOutCubic(p);
      const x = lerp(f.from.x, f.to.x, e), y = lerp(f.from.y, f.to.y, e) - Math.sin(p * Math.PI) * this.th * .35;
      ctx.save(); ctx.shadowColor = COLORS[f.m.c]; ctx.shadowBlur = 18;
      this.drawModule(ctx, f.m, x, y); ctx.restore();
    }
    for (const p of this.particles) {
      ctx.globalAlpha = clamp(p.life / p.max, 0, 1); ctx.fillStyle = p.c;
      if (p.sq) ctx.fillRect(p.x, p.y, p.s, p.s); else { ctx.beginPath(); ctx.arc(p.x, p.y, p.s, 0, TAU); ctx.fill(); }
    }
    ctx.globalAlpha = 1;
    // dokter
    const Z = this.docZone, d = this.doc;
    const h = this.portrait ? Math.min(Z.h * .95, 200) : Math.min(Z.w * 1.1, Z.h * .42, 260);
    const dx = this.portrait ? Z.x + h * .32 : Z.x + Z.w * .45, dy = Z.y + Z.h - 4;
    this.docRect = { x: dx - h * .25, y: dy - h * 1.05, w: h * .5, h: h * 1.05 };
    drawDoc(ctx, { x: dx, y: dy, h, facing: 1, pose: d.pose, poseT: d.poseT, t: d.t, mood: d.mood, talk: d.talk, blink: d.blink, tool: d.pose === 'thumb' ? null : null });
    if (d.speech) {
      const sp = d.speech;
      const pop = sp.t < .15 ? easeOutBack(sp.t / .15) : 1;
      const a = sp.t > sp.dur - .25 ? clamp((sp.dur - sp.t) / .25, 0, 1) : 1;
      const size = clamp(h * .095, 12, 22);
      if (this.portrait) drawBubble(ctx, dx + h * .9, dy - h * .45, sp.text, size, sp.angry, a, pop, [dx + h * .3, Z.y - 40, this.W, this.H]);
      else drawBubble(ctx, dx, dy - h * 1.02, sp.text, size, sp.angry, a, pop, [0, 0, Math.max(Z.w + 160, 320), this.H]);
    }
  }
}
