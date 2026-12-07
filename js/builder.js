// Mapping-bouwer: panelen op een canvas puzzelen tot je eigen mapping.
import { YEL, FONT_IMPACT, FONT_UI, clamp } from './util.js';

const $ = id => document.getElementById(id);
const hit = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

export class MappingBuilder {
  constructor(opts) {
    this.o = opts;
    this.cv = $('bCanvas'); this.ctx = this.cv.getContext('2d');
    this.tiles = []; this.types = [{ w: 128, h: 128 }, { w: 256, h: 128 }]; this.ti = 0;
    this.sel = new Set(); this.hist = [];
    this.mouse = null; this.drag = null;
    this.bind();
  }
  // ---------- openen / sluiten
  open(tiles, outW, outH) {
    this.outW = outW; this.outH = outH;
    this.tiles = tiles.map(t => ({ ...t }));
    try { const t = JSON.parse(localStorage.getItem('ldi_types') || 'null'); if (Array.isArray(t) && t.length) this.types = t; } catch (e) {}
    this.ti = Math.min(this.ti, this.types.length - 1);
    this.sel.clear(); this.hist = [];
    $('bOw').value = outW; $('bOh').value = outH;
    $('builder').classList.add('on');
    this.renderTypes(); this.resize(); this.syncSel();
  }
  close() { $('builder').classList.remove('on'); }
  // ---------- UI
  bind() {
    addEventListener('resize', () => { if ($('builder').classList.contains('on')) this.resize(); });
    $('bAddType').onclick = () => {
      const w = parseInt($('bTw').value, 10), h = parseInt($('bTh').value, 10);
      if (!(w > 0 && h > 0)) return;
      if (!this.types.some(t => t.w === w && t.h === h)) this.types.push({ w, h });
      this.ti = this.types.findIndex(t => t.w === w && t.h === h);
      this.saveTypes(); this.renderTypes(); this.draw();
    };
    $('bOw').onchange = $('bOh').onchange = () => { this.outW = clamp(parseInt($('bOw').value, 10) || 1920, 64, 16384); this.outH = clamp(parseInt($('bOh').value, 10) || 1080, 64, 16384); this.resize(); };
    ['bCols', 'bRows', 'bSnap', 'bMag'].forEach(id => $(id).onchange = () => this.draw());
    $('bUndo').onclick = () => this.undo();
    $('bClear').onclick = () => { if (!this.tiles.length) return; this.push(); this.tiles = []; this.sel.clear(); this.syncSel(); this.draw(); };
    $('bDel').onclick = () => this.delSel();
    $('bDup').onclick = () => this.dupSel();
    $('bCancel').onclick = () => this.close();
    $('bDone').onclick = () => { this.close(); this.o.onDone(this.tiles.map(t => ({ name: t.name, x: t.x, y: t.y, w: t.w, h: t.h })), this.outW, this.outH); };
    for (const k of ['Name', 'X', 'Y', 'W', 'H']) $('bS' + k).onchange = () => this.editSel();
    this.cv.addEventListener('pointerdown', e => this.down(e));
    this.cv.addEventListener('pointermove', e => this.move(e));
    addEventListener('pointerup', e => this.up(e));
    this.cv.addEventListener('pointerleave', () => { this.mouse = null; this.draw(); });
    addEventListener('keydown', e => {
      if (!$('builder').classList.contains('on')) return;
      if (/INPUT|SELECT|TEXTAREA/.test(document.activeElement?.tagName)) return;
      const k = e.key;
      if ((k === 'Delete' || k === 'Backspace') && this.sel.size) { e.preventDefault(); this.delSel(); }
      else if ((e.ctrlKey || e.metaKey) && k.toLowerCase() === 'z') { e.preventDefault(); this.undo(); }
      else if ((e.ctrlKey || e.metaKey) && k.toLowerCase() === 'd') { e.preventDefault(); this.dupSel(); }
      else if ((e.ctrlKey || e.metaKey) && k.toLowerCase() === 'a') { e.preventDefault(); this.tiles.forEach((t, i) => this.sel.add(i)); this.syncSel(); this.draw(); }
      else if (k === 'Escape') { this.sel.clear(); this.syncSel(); this.draw(); }
      else if (k.startsWith('Arrow') && this.sel.size) {
        e.preventDefault();
        const d = e.shiftKey ? 10 : 1;
        const dx = k === 'ArrowLeft' ? -d : k === 'ArrowRight' ? d : 0, dy = k === 'ArrowUp' ? -d : k === 'ArrowDown' ? d : 0;
        this.push(); for (const i of this.sel) { this.tiles[i].x += dx; this.tiles[i].y += dy; }
        this.syncSel(); this.draw();
      } else if (/^[1-9]$/.test(k) && +k <= this.types.length) { this.ti = +k - 1; this.renderTypes(); this.draw(); }
    });
  }
  saveTypes() { try { localStorage.setItem('ldi_types', JSON.stringify(this.types)); } catch (e) {} }
  renderTypes() {
    const box = $('bTypes'); box.innerHTML = '';
    this.types.forEach((t, i) => {
      const b = document.createElement('button');
      b.className = 'chip' + (i === this.ti ? ' on' : '');
      b.innerHTML = `<b>${t.w} × ${t.h}</b>`;
      b.title = `Paneel ${t.w}×${t.h} px (toets ${i + 1})`;
      b.onclick = () => { this.ti = i; this.renderTypes(); this.draw(); };
      if (this.types.length > 1) {
        const x = document.createElement('span'); x.textContent = '×'; x.className = 'x';
        x.onclick = ev => { ev.stopPropagation(); this.types.splice(i, 1); this.ti = Math.min(this.ti, this.types.length - 1); this.saveTypes(); this.renderTypes(); this.draw(); };
        b.appendChild(x);
      }
      box.appendChild(b);
    });
  }
  // ---------- geschiedenis
  push() { this.hist.push(JSON.stringify(this.tiles)); if (this.hist.length > 100) this.hist.shift(); }
  undo() { if (!this.hist.length) return; this.tiles = JSON.parse(this.hist.pop()); this.sel.clear(); this.syncSel(); this.draw(); }
  // ---------- selectie bewerken
  syncSel() {
    const one = this.sel.size === 1 ? this.tiles[[...this.sel][0]] : null;
    for (const k of ['Name', 'X', 'Y', 'W', 'H']) { const el = $('bS' + k); el.disabled = !one; el.value = one ? one[{ Name: 'name', X: 'x', Y: 'y', W: 'w', H: 'h' }[k]] : ''; }
    $('bDel').disabled = $('bDup').disabled = !this.sel.size;
    $('bSelInfo').textContent = this.sel.size > 1 ? `${this.sel.size} panelen geselecteerd` : one ? '' : 'Niets geselecteerd';
    this.info();
  }
  editSel() {
    if (this.sel.size !== 1) return;
    const t = this.tiles[[...this.sel][0]];
    this.push();
    t.name = $('bSName').value.trim() || t.name;
    t.x = parseInt($('bSX').value, 10) || 0; t.y = parseInt($('bSY').value, 10) || 0;
    t.w = Math.max(1, parseInt($('bSW').value, 10) || t.w); t.h = Math.max(1, parseInt($('bSH').value, 10) || t.h);
    this.draw(); this.info();
  }
  delSel() {
    if (!this.sel.size) return;
    this.push();
    this.tiles = this.tiles.filter((t, i) => !this.sel.has(i));
    this.sel.clear(); this.syncSel(); this.draw();
  }
  dupSel() {
    if (!this.sel.size) return;
    const items = [...this.sel].map(i => this.tiles[i]);
    const minX = Math.min(...items.map(t => t.x)), maxX = Math.max(...items.map(t => t.x + t.w));
    const dx = maxX - minX;
    this.push();
    this.sel.clear();
    for (const t of items) { this.tiles.push({ ...t, x: t.x + dx, name: this.nextName() }); this.sel.add(this.tiles.length - 1); }
    this.syncSel(); this.draw();
  }
  nextName() {
    let n = 0; for (const t of this.tiles) { const m = /^P(\d+)$/.exec(t.name); if (m) n = Math.max(n, +m[1]); }
    return 'P' + (n + 1);
  }
  // ---------- coördinaten
  resize() {
    const r = this.cv.parentElement.getBoundingClientRect();
    const dpr = Math.min(devicePixelRatio || 1, 2);
    this.cv.width = Math.round(r.width * dpr); this.cv.height = Math.round(r.height * dpr);
    this.cv.style.width = r.width + 'px'; this.cv.style.height = r.height + 'px';
    this.dpr = dpr; this.vw = r.width; this.vh = r.height;
    const m = 34;
    this.sc = Math.min((r.width - m * 2) / this.outW, (r.height - m * 2) / this.outH);
    this.ox = (r.width - this.outW * this.sc) / 2; this.oy = (r.height - this.outH * this.sc) / 2;
    this.draw();
  }
  toWorld(e) { const r = this.cv.getBoundingClientRect(); return { x: (e.clientX - r.left - this.ox) / this.sc, y: (e.clientY - r.top - this.oy) / this.sc }; }
  tileAt(p) { for (let i = this.tiles.length - 1; i >= 0; i--) { const t = this.tiles[i]; if (p.x >= t.x && p.x < t.x + t.w && p.y >= t.y && p.y < t.y + t.h) return i; } return -1; }
  // snappen: raster + magnetisch aan randen van andere tegels
  snap(x, y, w, h, gw, gh, skip) {
    const mode = $('bSnap').value;
    if (mode === 'panel') { x = Math.round(x / gw) * gw; y = Math.round(y / gh) * gh; }
    else if (mode === '8') { x = Math.round(x / 8) * 8; y = Math.round(y / 8) * 8; }
    else { x = Math.round(x); y = Math.round(y); }
    if ($('bMag').checked) {
      const tol = 12 / this.sc;
      let bx = null, by = null, dxb = tol, dyb = tol;
      const xs = [0, this.outW], ys = [0, this.outH];
      this.tiles.forEach((t, i) => { if (skip && skip.has(i)) return; xs.push(t.x, t.x + t.w); ys.push(t.y, t.y + t.h); });
      for (const ex of xs) for (const v of [ex - x, ex - (x + w)]) if (Math.abs(v) < dxb) { dxb = Math.abs(v); bx = v; }
      for (const ey of ys) for (const v of [ey - y, ey - (y + h)]) if (Math.abs(v) < dyb) { dyb = Math.abs(v); by = v; }
      if (bx !== null) x += bx; if (by !== null) y += by;
    }
    return { x: Math.round(x), y: Math.round(y) };
  }
  ghost() {
    if (!this.mouse || this.drag) return null;
    if (this.tileAt(this.mouse) >= 0) return null;
    const T = this.types[this.ti]; if (!T) return null;
    const cols = clamp(parseInt($('bCols').value, 10) || 1, 1, 64), rows = clamp(parseInt($('bRows').value, 10) || 1, 1, 64);
    const W = T.w * cols, H = T.h * rows;
    const p = this.snap(this.mouse.x - T.w / 2, this.mouse.y - T.h / 2, W, H, T.w, T.h);
    const rects = [];
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) rects.push({ x: p.x + c * T.w, y: p.y + r * T.h, w: T.w, h: T.h });
    const bad = rects.some(a => this.tiles.some(t => hit(a, t)));
    return { rects, bad };
  }
  // ---------- muis
  down(e) {
    if (e.button !== 0) return;
    const p = this.toWorld(e); this.mouse = p;
    const i = this.tileAt(p);
    if (i >= 0) {
      if (e.shiftKey) { this.sel.has(i) ? this.sel.delete(i) : this.sel.add(i); }
      else if (!this.sel.has(i)) { this.sel.clear(); this.sel.add(i); }
      this.drag = { start: p, orig: [...this.sel].map(k => ({ k, x: this.tiles[k].x, y: this.tiles[k].y })), moved: false, lead: i };
      this.cv.setPointerCapture(e.pointerId);
      this.syncSel(); this.draw();
      return;
    }
    const g = this.ghost();
    if (g && !g.bad) {
      this.push();
      this.sel.clear();
      for (const r of g.rects) { this.tiles.push({ name: this.nextName(), ...r }); this.sel.add(this.tiles.length - 1); }
      this.syncSel(); this.draw();
    } else if (!e.shiftKey) { this.sel.clear(); this.syncSel(); this.draw(); }
  }
  move(e) {
    const p = this.toWorld(e); this.mouse = p;
    if (this.drag) {
      const d = this.drag, lead = this.tiles[d.lead], lo = d.orig.find(o => o.k === d.lead);
      let nx = lo.x + (p.x - d.start.x), ny = lo.y + (p.y - d.start.y);
      const s = this.snap(nx, ny, lead.w, lead.h, lead.w, lead.h, this.sel);
      const dx = s.x - lo.x, dy = s.y - lo.y;
      if (dx || dy) d.moved = true;
      for (const o of d.orig) { this.tiles[o.k].x = o.x + dx; this.tiles[o.k].y = o.y + dy; }
      d.bad = d.orig.some(o => this.tiles.some((t, j) => !this.sel.has(j) && hit(this.tiles[o.k], t)));
      this.syncSel();
    }
    this.draw();
  }
  up() {
    if (!this.drag) return;
    const d = this.drag; this.drag = null;
    if (d.moved) {
      if (d.bad) { for (const o of d.orig) { this.tiles[o.k].x = o.x; this.tiles[o.k].y = o.y; } }
      else { const now = JSON.stringify(this.tiles); for (const o of d.orig) { this.tiles[o.k].x = o.x; this.tiles[o.k].y = o.y; } this.push(); this.tiles = JSON.parse(now); }
    }
    this.syncSel(); this.draw();
  }
  info() {
    const n = this.tiles.length;
    let txt = `${n} panelen`;
    if (n) {
      const x0 = Math.min(...this.tiles.map(t => t.x)), y0 = Math.min(...this.tiles.map(t => t.y));
      const x1 = Math.max(...this.tiles.map(t => t.x + t.w)), y1 = Math.max(...this.tiles.map(t => t.y + t.h));
      const px = this.tiles.reduce((a, t) => a + t.w * t.h, 0);
      txt += ` · gebied ${x1 - x0} × ${y1 - y0} @ ${x0}, ${y0} · ${(px / 1e6).toFixed(2)} MP`;
      if (x0 < 0 || y0 < 0 || x1 > this.outW || y1 > this.outH) txt += ' · ⚠ buiten de uitgang';
    }
    if (this.mouse) txt += ` · cursor ${Math.round(this.mouse.x)}, ${Math.round(this.mouse.y)}`;
    $('bInfo').textContent = txt;
  }
  // ---------- tekenen
  draw() {
    if (this.raf) return;
    this.raf = requestAnimationFrame(() => { this.raf = 0; this.paint(); });
  }
  paint() {
    const x = this.ctx, s = this.sc;
    x.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    x.fillStyle = '#0a0a0c'; x.fillRect(0, 0, this.vw, this.vh);
    x.save(); x.translate(this.ox, this.oy);
    // uitgang
    x.fillStyle = '#000'; x.fillRect(0, 0, this.outW * s, this.outH * s);
    // paneelraster van het gekozen formaat
    const T = this.types[this.ti];
    if (T && T.w * s >= 6 && T.h * s >= 6) {
      x.strokeStyle = 'rgba(233,180,0,.09)'; x.lineWidth = 1;
      x.beginPath();
      for (let gx = 0; gx <= this.outW; gx += T.w) { x.moveTo(Math.round(gx * s) + .5, 0); x.lineTo(Math.round(gx * s) + .5, this.outH * s); }
      for (let gy = 0; gy <= this.outH; gy += T.h) { x.moveTo(0, Math.round(gy * s) + .5); x.lineTo(this.outW * s, Math.round(gy * s) + .5); }
      x.stroke();
    }
    x.strokeStyle = 'rgba(233,180,0,.7)'; x.setLineDash([6, 5]); x.strokeRect(-.5, -.5, this.outW * s + 1, this.outH * s + 1); x.setLineDash([]);
    x.fillStyle = 'rgba(233,180,0,.8)'; x.font = `600 12px ${FONT_UI}`; x.textAlign = 'left'; x.textBaseline = 'bottom';
    x.fillText(`UITGANG ${this.outW} × ${this.outH}`, 0, -6);
    // panelen
    this.tiles.forEach((t, i) => {
      const hue = (i * 137.508 + 48) % 360;
      const rx = t.x * s, ry = t.y * s, rw = t.w * s, rh = t.h * s;
      x.fillStyle = `hsl(${hue},80%,42%)`; x.fillRect(rx, ry, rw, rh);
      x.fillStyle = 'rgba(0,0,0,.18)'; x.fillRect(rx, ry + rh * .5, rw, rh * .5);
      x.strokeStyle = 'rgba(255,255,255,.85)'; x.lineWidth = 1; x.strokeRect(rx + .5, ry + .5, rw - 1, rh - 1);
      const f = clamp(Math.min(rw * .22, rh * .3), 7, 22);
      if (rw > 18 && rh > 12) {
        x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle';
        x.font = `${f}px ${FONT_IMPACT}`; x.fillText(t.name, rx + rw / 2, ry + rh / 2 - (rh > f * 2.6 ? f * .35 : 0));
        if (rh > f * 2.6 && rw > f * 3.2) { x.font = `600 ${Math.max(7, f * .5)}px ${FONT_UI}`; x.fillStyle = 'rgba(255,255,255,.8)'; x.fillText(`${t.w}×${t.h}`, rx + rw / 2, ry + rh / 2 + f * .55); }
      }
    });
    // selectie
    for (const i of this.sel) {
      const t = this.tiles[i]; if (!t) continue;
      x.strokeStyle = this.drag && this.drag.bad ? '#ff3b3b' : YEL; x.lineWidth = 2.5;
      x.strokeRect(t.x * s - 1, t.y * s - 1, t.w * s + 2, t.h * s + 2);
    }
    // spookblok
    const g = this.ghost();
    if (g) {
      for (const r of g.rects) {
        x.fillStyle = g.bad ? 'rgba(255,59,59,.28)' : 'rgba(233,180,0,.28)'; x.fillRect(r.x * s, r.y * s, r.w * s, r.h * s);
        x.strokeStyle = g.bad ? '#ff3b3b' : YEL; x.lineWidth = 1.5; x.strokeRect(r.x * s + .5, r.y * s + .5, r.w * s - 1, r.h * s - 1);
      }
      const r0 = g.rects[0];
      x.fillStyle = g.bad ? '#ff3b3b' : YEL; x.font = `600 12px ${FONT_UI}`; x.textAlign = 'left'; x.textBaseline = 'bottom';
      x.fillText(`${r0.x}, ${r0.y}`, r0.x * s, r0.y * s - 3);
    }
    x.restore();
    this.info();
  }
}
