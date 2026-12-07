// Leddokter-inator: exact het Bottles-spel (water sort), maar met LED-modules in plaats van vloeistof.
import { sfx } from './audio.js';
import { mulberry32, hexToRgb } from './util.js';

export const COLORS = ['#ff1a1a', '#1f4bff', '#ffd400', '#14ff3c', '#9d2bff', '#ff6200', '#00e8ff', '#ff14d0', '#ffffff', '#ff8ab8'];
export const CAP = 4;

// zelfde levelopbouw als Bottles
export const levelColors = L => L <= 2 ? 3 : L <= 5 ? 4 : L <= 9 ? 5 : L <= 14 ? 6 : L <= 20 ? 7 : L <= 29 ? 8 : L <= 40 ? 9 : 10;
const bKey = st => st.map(b => b.join(',')).sort().join('|');
export function canPour(st, i, j) {
  const a = st[i], b = st[j];
  if (i === j || !a.length || b.length >= CAP) return false;
  const c = a[a.length - 1];
  if (b.length && b[b.length - 1] !== c) return false;
  if (!b.length && a.every(x => x === c)) return false; // zinloze zet
  return true;
}
export function pour(st, i, j) {
  const a = st[i].slice(), b = st[j].slice(), c = a[a.length - 1];
  while (a.length && a[a.length - 1] === c && b.length < CAP) b.push(a.pop());
  const n = st.slice(); n[i] = a; n[j] = b; return n;
}
export const solved = st => st.every(b => !b.length || (b.length === CAP && b.every(x => x === b[0])));
export function solvable(st, limit) {
  const seen = new Set(); let nodes = 0; const stack = [st];
  while (stack.length) {
    const cur = stack.pop(); if (solved(cur)) return true;
    const k = bKey(cur); if (seen.has(k)) continue; seen.add(k); if (++nodes > limit) return false;
    for (let i = 0; i < cur.length; i++) for (let j = 0; j < cur.length; j++) if (canPour(cur, i, j)) stack.push(pour(cur, i, j));
  }
  return false;
}
export function gen(c, seed) {
  const r = mulberry32(seed);
  for (let t = 0; t < 200; t++) {
    const units = []; for (let k = 0; k < c; k++) for (let u = 0; u < CAP; u++) units.push(k);
    for (let i = units.length - 1; i > 0; i--) { const j = (r() * (i + 1)) | 0; [units[i], units[j]] = [units[j], units[i]]; }
    const st = []; for (let k = 0; k < c; k++) st.push(units.slice(k * CAP, k * CAP + CAP)); st.push([], []);
    if (st.some(b => b.length === CAP && b.every(x => x === b[0]))) continue;
    if (solvable(st, 60000)) return st;
  }
  return null;
}
export const levelState = L => gen(levelColors(L), (L * 104729 + 77) >>> 0) || gen(levelColors(L), L * 31 + 1);

// LED-module als plaatje (per kleur één keer gemaakt)
const spriteCache = {};
function moduleSprite(hex) {
  if (spriteCache[hex]) return spriteCache[hex];
  const W = 144, H = 100, cols = 6, rows = 4;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d');
  const [R, G, B] = hexToRgb(hex);
  x.fillStyle = '#07070a'; x.fillRect(0, 0, W, H);
  x.fillStyle = `rgba(${R},${G},${B},.16)`; x.fillRect(0, 0, W, H);
  const px = W / cols, py = H / rows, rr = Math.min(px, py) * .34;
  x.globalCompositeOperation = 'lighter';
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const cx = px * (i + .5), cy = py * (j + .5);
    const g = x.createRadialGradient(cx, cy, rr * .7, cx, cy, rr * 2.1);
    g.addColorStop(0, `rgba(${R},${G},${B},.6)`); g.addColorStop(1, `rgba(${R},${G},${B},0)`);
    x.fillStyle = g; x.fillRect(cx - rr * 2.2, cy - rr * 2.2, rr * 4.4, rr * 4.4);
  }
  x.globalCompositeOperation = 'source-over';
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const cx = px * (i + .5), cy = py * (j + .5);
    x.fillStyle = `rgb(${R},${G},${B})`; x.beginPath(); x.arc(cx, cy, rr, 0, 7); x.fill();
    const h = x.createRadialGradient(cx, cy, 0, cx, cy, rr * .6);
    h.addColorStop(0, 'rgba(255,255,255,.95)'); h.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = h; x.beginPath(); x.arc(cx, cy, rr * .6, 0, 7); x.fill();
  }
  // modulenaad
  x.strokeStyle = 'rgba(0,0,0,.85)'; x.lineWidth = 4; x.strokeRect(0, 0, W, H);
  x.strokeStyle = 'rgba(255,255,255,.12)'; x.lineWidth = 1; x.strokeRect(2.5, 2.5, W - 5, H - 5);
  return (spriteCache[hex] = c.toDataURL('image/png'));
}

export class Bottles {
  constructor(root, opts) {
    this.root = root; this.o = opts;
    this.B = []; this.sel = -1; this.hist = []; this.moves = 0; this.over = false; this.cur = 1;
    addEventListener('resize', () => { if (this.B.length && this.root.closest('.screen').classList.contains('on')) this.fit(); });
  }
  start(L) {
    this.cur = L; this.over = false; this.sel = -1; this.hist = []; this.moves = 0;
    this.B = levelState(L);
    this.build(); this.emit();
  }
  emit() { if (this.o.onChange) this.o.onChange(this); }
  build() {
    const w = this.root; w.innerHTML = '';
    this.B.forEach((b, i) => {
      const d = document.createElement('div'); d.className = 'bottle'; d.dataset.i = i;
      for (let k = 0; k < CAP; k++) {
        const l = document.createElement('div'); l.className = 'l'; l.style.bottom = (k * 22.5 + 1) + '%';
        // knipperende ledjes (zoals de belletjes in Bottles)
        for (let q = 0; q < 2; q++) {
          const s = document.createElement('i'); s.className = 'b';
          s.style.setProperty('--bx', (12 + Math.random() * 70) + '%'); s.style.setProperty('--by', (15 + Math.random() * 60) + '%');
          s.style.setProperty('--bd', (1.6 + Math.random() * 2.4) + 's'); s.style.setProperty('--bs', (-Math.random() * 4) + 's');
          l.appendChild(s);
        }
        d.appendChild(l);
      }
      d.addEventListener('pointerdown', e => { e.preventDefault(); this.tap(i); });
      w.appendChild(d);
    });
    this.fit(); this.render();
  }
  fit() {
    const m = this.root.parentElement, n = this.B.length;
    const W = m.clientWidth - 20, H = m.clientHeight - 20;
    let best = 40;
    for (let cols = Math.min(n, 8); cols >= 3; cols--) {
      const rows = Math.ceil(n / cols);
      const bw = Math.min((W - (cols - 1) * 14) / cols, (H - (rows - 1) * 26) / rows / 3.1);
      if (bw > best) best = bw;
    }
    this.root.style.setProperty('--bw', Math.floor(Math.min(best, 86)) + 'px');
  }
  render() {
    [...this.root.children].forEach((d, i) => {
      const b = this.B[i];
      d.classList.toggle('sel', i === this.sel);
      d.classList.toggle('done', b.length === CAP && b.every(x => x === b[0]));
      [...d.children].forEach((l, k) => {
        if (k < b.length) {
          const col = COLORS[b[k]];
          l.classList.add('on');
          l.style.backgroundImage = `url(${moduleSprite(col)})`;
          l.style.boxShadow = `inset 0 2px 4px rgba(255,255,255,.12),inset 0 -3px 6px rgba(0,0,0,.35),0 0 12px ${col}88`;
          l.style.setProperty('--c', col);
          l.classList.toggle('top', k === b.length - 1);
        } else l.classList.remove('on', 'top');
      });
    });
    this.emit();
  }
  tap(i) {
    if (this.over) return;
    if (this.sel < 0) { if (this.B[i].length) { this.sel = i; sfx.select(); } this.render(); return; }
    if (this.sel === i) { this.sel = -1; this.render(); return; }
    const B = this.B;
    if (canPour(B, this.sel, i) || (B[i].length === 0 && B[this.sel].length)) {
      this.hist.push(B); this.B = pour(B, this.sel, i); this.moves++;
      const d = this.root.children[this.sel]; d.classList.remove('pour'); void d.offsetWidth; d.classList.add('pour');
      const t = this.root.children[i]; t.classList.remove('slosh'); void t.offsetWidth; t.classList.add('slosh');
      sfx.move(); setTimeout(() => sfx.land(), 180);
      const tb = this.B[i]; if (tb.length === CAP && tb.every(x => x === tb[0])) setTimeout(() => sfx.complete(), 220);
      this.sel = -1; this.render();
      if (solved(this.B)) { this.over = true; setTimeout(() => sfx.win(), 250); if (this.o.onWin) this.o.onWin(this); }
    } else {
      if (this.B[i].length) { this.sel = i; sfx.bad(); } else this.sel = -1;
      this.render();
    }
  }
  undo() { if (this.over || !this.hist.length) return; this.B = this.hist.pop(); this.moves++; this.sel = -1; sfx.undo(); this.render(); }
}
