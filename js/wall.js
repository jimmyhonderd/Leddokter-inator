// Wall-engine: het poppetje bouwt de ledwall op, gooi-acties en reparaties.
import { TAU, YEL, FONT_IMPACT, FONT_UI, FONT_EMOJI, mulberry32, clamp, lerp, easeOutCubic, easeOutBack, easeInOut, pick } from './util.js';
import { drawDoc, drawBubble, bubbleBox } from './doc.js';
import { sfx } from './audio.js';

export const EMOJIS = [
  { id: 'poep', ch: '💩', kind: 'clean', label: 'Poep' },
  { id: 'tomaat', ch: '🍅', kind: 'clean', label: 'Tomaat' },
  { id: 'ei', ch: '🥚', kind: 'clean', label: 'Ei' },
  { id: 'bier', ch: '🍺', kind: 'beer', label: 'Bier' },
  { id: 'steen', ch: '🧱', kind: 'smash', label: 'Baksteen' },
  { id: 'vuur', ch: '🔥', kind: 'fire', label: 'Vuur' },
  { id: 'bliksem', ch: '⚡', kind: 'zap', label: 'Stroom' },
];
const EMO = Object.fromEntries(EMOJIS.map(e => [e.id, e]));

export const CURSES = {
  poep: ['WIE GOOIT ER NOU MET STRONT?!', 'SHIT. LETTERLIJK.', 'BAH! KUTSTRONT!', 'DIT IS GEEN CONTENT, DIT IS POEP!', 'GODVERDOMME, HET STINKT!', 'WIE HEEFT HIER GESCHETEN?!'],
  tomaat: ['TOMATEN?! WAT IS DIT, 1850?!', 'KUT-TOMAAT!', 'KETCHUP IN MIJN PIXELS!', 'GA EEN SALADE MAKEN, LUL!'],
  ei: ['EIEREN?! KOLERE!', 'GODVERGETEN EIERGOOIERS!', 'OMELET OP MIJN WALL!', 'WIE DOET DIT, TERING!'],
  bier: ['BIER OP DE ELEKTRA?! BEN JE GEK!', 'KORTSLUITING! KUTZUIPERS!', 'ZONDE VAN HET BIER OOK NOG!', 'PROOST, KLOOTZAK!'],
  steen: ['EEN BAKSTEEN?! GODVERDOMME!', 'DAT IS TWEEDUIZEND EURO, LUL!', 'MIJN MODULES! KOLERE!', 'WIE GOOIT ER NOU STENEN?!'],
  vuur: ['BRAND! BRAND! TERINGZOOI!', 'WAAR IS DE BLUSSER?!', 'HET STINKT NAAR GESMOLTEN PRINTPLAAT!', 'DIT IS GEEN PYROSHOW, GODVERDOMME!'],
  bliksem: ['STROOMPIEK! KOLERE!', 'DAAR GAAT MIJN VOEDING!', 'AU! KUTSTROOM!', 'WIE HEEFT DE POWERCON ERUIT GETROKKEN?!'],
  fail: ['DOE HET NOU GEWOON!', 'KUTDING!', 'WERK NOU MEE, TYFUSDING!', 'NOG ÉÉN KEER DAN...', 'GODVERDOMME, KOM OP!'],
  done: ['ZO. GEFIKST.', 'OPGELOST. EIKELS.', 'DE DOKTER HEEFT GESPROKEN.', 'WEER EEN LEVEN GERED.', 'NIET MEER GOOIEN HÈ!', 'EN NU POTEN THUIS!'],
  build: ['HOPPA!', 'DIE ZIT!', 'NEXT!', 'LOCKS DICHT!', 'MIJN RUG...', 'WIE HEEFT DIE CASES ZO NEERGEZET?!', 'NOG EENTJE...', 'STRAK!'],
  cable: ['KABELS TREKKEN...', 'DATA IN, DATA DOOR...', 'WIE HEEFT DEZE KABEL ZO OPGEROLD?!'],
  power: ['EN... AAN!', 'MOMENT VAN DE WAARHEID...', 'DUIMEN!'],
  boot: ['KIJK DAN! PRACHTIG.', 'ALLES BRANDT. GODZIJDANK.', 'WAT EEN PLAATJE.'],
  many: ['HOU NOU OP, GODVERDOMME!!', 'IK STOP ERMEE! KOLERE!', 'IEDEREEN ERUIT!', 'ZIJN JULLIE HELEMAAL GEK GEWORDEN?!', 'SECURITY!!!'],
  idle: ['HMM...', 'WIE HEEFT MIJN GAFFA?', 'KOFFIE...', 'NIET AANKOMEN HÈ.'],
};


CURSES.ladder = ['LADDER ERBIJ...', 'WIE HEEFT DE LADDER?!', 'HOOGTEVREES, KOLERE...'];
CURSES.help = ['AANGEVEN!', 'KOM OP, AANGEVEN DIE HANDEL!', 'SCHIET OP, IK STA HIER NIET VOOR DE LOL!', 'GEEF DAT DING NOU!'];
CURSES.crew = ['ALSJEBLIEFT BAAS.', 'ZWAAR HÈ, DIT DING!', 'PAS OP JE RUG!', 'KOMT IE!', 'JA JA, RUSTIG!', 'NIET IN M\'N HAAR!', 'STA IK ER GOED OP?', 'DIT TILT ZICHZELF NIET, SCHAT.'];
CURSES.assist = ['LEKKER BEZIG, DOK!', 'WEER EENTJE GENEZEN!', 'VOLGENDE PATIËNT!', 'IK HOU DE LADDER WEL VAST.', 'GOED ZO, SCHAT!'];
CURSES.done2 =['ZO. DE WALL STAAT.', 'KLAAR! WIE BETAALT DE PIZZA?', 'STRAK GEBOUWD. ZOALS ALTIJD.'];

export const ROUTES = {
  'bl-h': 'Linksonder, slang horizontaal',
  'tl-h': 'Linksboven, slang horizontaal',
  'bl-v': 'Linksonder, slang verticaal',
  'tl-v': 'Linksboven, slang verticaal',
};

export function routeOrder(cols, rows, route) {
  const out = [];
  if (route.endsWith('h')) {
    for (let k = 0; k < rows; k++) {
      const r = route.startsWith('b') ? rows - 1 - k : k;
      for (let j = 0; j < cols; j++) { const c = k % 2 ? cols - 1 - j : j; out.push(r * cols + c); }
    }
  } else {
    for (let c = 0; c < cols; c++) {
      for (let j = 0; j < rows; j++) {
        const k = c % 2 ? rows - 1 - j : j;
        const r = route.startsWith('b') ? rows - 1 - k : k;
        out.push(r * cols + c);
      }
    }
  }
  return out;
}

// Vrije tegellijst lezen: per regel  naam, x, y, b, h  (scheiding mag , ; // x of spaties)
export function parseTiles(text) {
  const out = [];
  for (const raw of String(text || '').split(/\r?\n/)) {
    const line = raw.trim(); if (!line || line.startsWith('#')) continue;
    const nums = [...line.matchAll(/-?\d+(?:\.\d+)?/g)];
    if (nums.length < 4) continue;
    const last = nums.slice(-4);
    const [x, y, w, h] = last.map(m => Math.round(parseFloat(m[0])));
    if (w <= 0 || h <= 0) continue;
    let name = line.slice(0, last[0].index).replace(/[,;:/|=\-\s]+$/, '').trim();
    if (!name) name = 'T' + (out.length + 1);
    out.push({ name, x, y, w, h });
  }
  return out;
}

// Tegels uit de config (raster of vrij)
export function buildTiles(cfg) {
  let tiles = [], order = null, grid = cfg.mode !== 'free';
  if (grid) {
    const { cols, rows, cw, ch, ox, oy } = cfg;
    order = routeOrder(cols, rows, cfg.route || 'bl-h');
    const idx = new Array(cols * rows); order.forEach((ci, k) => idx[ci] = k);
    for (let i = 0; i < cols * rows; i++) {
      const c = i % cols, r = Math.floor(i / cols);
      tiles.push({ name: String(idx[i] + 1), x: ox + c * cw, y: oy + r * ch, w: cw, h: ch, c, r });
    }
  } else {
    tiles = (cfg.list || []).map(t => ({ ...t }));
  }
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const t of tiles) { x0 = Math.min(x0, t.x); y0 = Math.min(y0, t.y); x1 = Math.max(x1, t.x + t.w); y1 = Math.max(y1, t.y + t.h); }
  if (!tiles.length) { x0 = y0 = 0; x1 = y1 = 1; }
  return { tiles, order, grid, bbox: { x: x0, y: y0, w: Math.max(1, x1 - x0), h: Math.max(1, y1 - y0) } };
}

// Testpatroon / mapping-beeld in Leddokter-stijl. dx,dy = verschuiving (voor het content-canvas).
export function drawMapping(ctx, cfg, dx = 0, dy = 0) {
  const { tiles, order, grid } = buildTiles(cfg);
  ctx.save();
  tiles.forEach((t, i) => {
    const x = t.x + dx, y = t.y + dy, w = t.w, h = t.h;
    const k = grid ? +t.name - 1 : i;
    const hue = (k * 137.508 + 48) % 360;
    const s = Math.min(w, h);
    ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
    // basis: verloop in de eigen kleur
    const g = ctx.createLinearGradient(x, y, x + w, y + h);
    g.addColorStop(0, `hsl(${hue},92%,50%)`); g.addColorStop(1, `hsl(${(hue + 18) % 360},92%,40%)`);
    ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
    // dambord op een vast pixelraster (32/64 px) vanaf de tegelhoek: handig om pixels te tellen
    const sq = s >= 384 ? 64 : s >= 96 ? 32 : 16;
    ctx.fillStyle = 'rgba(0,0,0,.22)';
    for (let yy = 0; yy * sq < h; yy++) for (let xx = 0; xx * sq < w; xx++) if ((xx + yy) % 2) ctx.fillRect(x + xx * sq, y + yy * sq, sq, sq);
    // diagonalen + cirkel + kruis
    ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + w, y + h); ctx.moveTo(x + w, y); ctx.lineTo(x, y + h); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,.75)';
    ctx.beginPath(); ctx.arc(x + w / 2, y + h / 2, s * .42, 0, TAU); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x + w / 2 + .5, y); ctx.lineTo(x + w / 2 + .5, y + h); ctx.moveTo(x, y + h / 2 + .5); ctx.lineTo(x + w, y + h / 2 + .5); ctx.strokeStyle = 'rgba(255,255,255,.28)'; ctx.stroke();
    // pixellineaal langs de randen: kort per 32 px, lang per 128 px
    ctx.fillStyle = 'rgba(255,255,255,.9)';
    const tick = (len, step) => {
      for (let p = step; p < w; p += step) { ctx.fillRect(x + p, y, 1, len); ctx.fillRect(x + p, y + h - len, 1, len); }
      for (let p = step; p < h; p += step) { ctx.fillRect(x, y + p, len, 1); ctx.fillRect(x + w - len, y + p, len, 1); }
    };
    if (s >= 64) { tick(Math.max(3, s * .025), 32); tick(Math.max(6, s * .06), 128); }
    ctx.restore();
    // 1px kader exact op de pixelgrens
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1; ctx.strokeRect(x + .5, y + .5, w - 1, h - 1);
    // gele hoekhaken
    const L = Math.max(4, Math.min(s * .12, 48)), lw = Math.max(2, Math.round(s * .012));
    ctx.fillStyle = YEL;
    for (const [cx, cy, sx, sy] of [[x, y, 1, 1], [x + w, y, -1, 1], [x, y + h, 1, -1], [x + w, y + h, -1, -1]]) {
      ctx.fillRect(sx > 0 ? cx : cx - L, sy > 0 ? cy : cy - lw, L, lw);
      ctx.fillRect(sx > 0 ? cx : cx - lw, sy > 0 ? cy : cy - L, lw, L);
    }
    // naamplaatje
    if (s >= 20) {
      const f1 = clamp(Math.round(Math.min(s * .22, w * .16)), 9, 96);
      const f2 = Math.round(f1 * .42);
      const info1 = `${t.x}, ${t.y}`, info2 = `${t.w} × ${t.h}`;
      ctx.font = `${f1}px ${FONT_IMPACT}`;
      const nw = ctx.measureText(t.name).width;
      ctx.font = `600 ${f2}px ${FONT_UI}`;
      const iw = Math.max(ctx.measureText(info1).width, ctx.measureText(info2).width);
      const showInfo = s >= 70 && f2 >= 8;
      const pw = Math.max(nw, showInfo ? iw : 0) + f1 * .9, ph = showInfo ? f1 * 1.2 + f2 * 2.6 : f1 * 1.35;
      if (pw < w * .96 && ph < h * .96) {
        const px = x + w / 2 - pw / 2, py = y + h / 2 - ph / 2;
        ctx.fillStyle = 'rgba(5,5,5,.86)'; rrect(ctx, px, py, pw, ph, Math.min(ph * .18, 14)); ctx.fill();
        ctx.fillStyle = YEL; ctx.fillRect(px, py + ph * .18, Math.max(2, f1 * .08), ph * .64);
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.font = `${f1}px ${FONT_IMPACT}`; ctx.fillStyle = YEL;
        ctx.fillText(t.name, x + w / 2, py + f1 * .72);
        if (showInfo) {
          ctx.font = `600 ${f2}px ${FONT_UI}`; ctx.fillStyle = '#ffffff';
          ctx.fillText(info1, x + w / 2, py + f1 * 1.32 + f2 * .55);
          ctx.fillStyle = 'rgba(255,255,255,.75)';
          ctx.fillText(info2, x + w / 2, py + f1 * 1.32 + f2 * 1.75);
        }
      } else {
        ctx.font = `${Math.max(8, Math.min(f1, h * .6))}px ${FONT_IMPACT}`; ctx.fillStyle = '#000'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(t.name, x + w / 2, y + h / 2);
      }
    }
    // klein Leddokter-merkje rechtsonder in grote tegels
    if (w >= 300 && h >= 180) {
      const fs = Math.round(clamp(s * .045, 11, 26));
      ctx.font = `${fs}px ${FONT_IMPACT}`; ctx.textAlign = 'right'; ctx.textBaseline = 'alphabetic';
      ctx.fillStyle = 'rgba(255,255,255,.55)';
      ctx.fillText('LEDDOKTER', x + w - fs * .9, y + h - fs * .8);
    }
  });
  // datapad bij een raster
  if (grid && order && tiles.length > 1) {
    const lw = Math.max(1.5, Math.min(cfg.cw, cfg.ch) * .02);
    ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = lw; ctx.setLineDash([lw * 4, lw * 3]);
    ctx.beginPath();
    order.forEach((ci, k) => { const t = tiles[ci]; const px = t.x + dx + t.w / 2, py = t.y + dy + t.h * .82; k ? ctx.lineTo(px, py) : ctx.moveTo(px, py); });
    ctx.stroke(); ctx.setLineDash([]);
  }
  ctx.restore();
}

function rrect(ctx, x, y, w, h, r) {
  ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}

// Leddokter-beeldmerk: geel kader met een kruis van LED-pixels
function drawBrandMark(ctx, x, y, s) {
  ctx.save();
  ctx.fillStyle = YEL; rrect(ctx, x, y, s, s, s * .2); ctx.fill();
  ctx.fillStyle = '#050505'; rrect(ctx, x + s * .1, y + s * .1, s * .8, s * .8, s * .13); ctx.fill();
  const n = 7, c = s * .8 / n;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const on = (i >= 2 && i <= 4) || (j >= 2 && j <= 4);
    const cross = (i >= 2 && i <= 4 && j >= 0 && j <= 6) || (j >= 2 && j <= 4 && i >= 0 && i <= 6);
    const px = x + s * .1 + c * (i + .5), py = y + s * .1 + c * (j + .5);
    ctx.fillStyle = cross ? YEL : 'rgba(233,180,0,.07)';
    ctx.beginPath(); ctx.arc(px, py, c * (cross ? .4 : .26), 0, TAU); ctx.fill();
  }
  ctx.restore();
}

// Grootste lege rechthoek (buiten de tegels) — grof raster, histogram-methode
function largestEmpty(tiles, W, H) {
  const cell = Math.max(8, Math.round(Math.max(W, H) / 240));
  const cols = Math.ceil(W / cell), rows = Math.ceil(H / cell);
  const occ = new Uint8Array(cols * rows);
  for (const t of tiles) {
    const c0 = Math.max(0, Math.floor((t.x - cell * .5) / cell)), c1 = Math.min(cols - 1, Math.floor((t.x + t.w + cell * .5) / cell));
    const r0 = Math.max(0, Math.floor((t.y - cell * .5) / cell)), r1 = Math.min(rows - 1, Math.floor((t.y + t.h + cell * .5) / cell));
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) occ[r * cols + c] = 1;
  }
  const hgt = new Int32Array(cols); let best = { area: 0 };
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) hgt[c] = occ[r * cols + c] ? 0 : hgt[c] + 1;
    const st = [];
    for (let c = 0; c <= cols; c++) {
      const hh = c < cols ? hgt[c] : 0;
      let start = c;
      while (st.length && st[st.length - 1][1] >= hh) {
        const [sc, sh] = st.pop();
        const area = sh * (c - sc) * Math.min(1, (c - sc) / Math.max(1, sh * 1.2)); // liever breed dan hoog
        if (area > best.area) best = { area, x: sc * cell, y: (r - sh + 1) * cell, w: (c - sc) * cell, h: sh * cell };
        start = sc;
      }
      st.push([start, hh]);
    }
  }
  if (!best.area) return null;
  best.w = Math.min(best.w, W - best.x); best.h = Math.min(best.h, H - best.y);
  return best;
}

// Volledig mapping-testbeeld (voor de PNG): achtergrond, branding, tegels
export function drawMappingPNG(ctx, cfg, extra = {}) {
  const logo = extra.logo && extra.logo.naturalWidth ? extra.logo : null;
  const W = cfg.outW, H = cfg.outH;
  const { tiles } = buildTiles(cfg);
  ctx.fillStyle = '#000000'; ctx.fillRect(0, 0, W, H);
  // tegels
  drawMapping(ctx, cfg, 0, 0);
  // brandingplaat op de grootste lege plek (of compact rechtsonder)
  const E = largestEmpty(tiles, W, H);
  const B = tiles.reduce((a, t) => ({ x0: Math.min(a.x0, t.x), y0: Math.min(a.y0, t.y), x1: Math.max(a.x1, t.x + t.w), y1: Math.max(a.y1, t.y + t.h) }), { x0: 1e9, y0: 1e9, x1: -1e9, y1: -1e9 });
  const lines = [
    ['UITGANG', `${W} × ${H}`],
    ['TEGELS', String(tiles.length)],
    ['LED-GEBIED', tiles.length ? `${B.x1 - B.x0} × ${B.y1 - B.y0} @ ${B.x0}, ${B.y0}` : '-'],
    ['DATUM', new Date().toLocaleDateString('nl-NL', { day: 'numeric', month: 'long', year: 'numeric' })],
  ];
  const plate = (x, y, w, h) => {
    const u = Math.min(w / 10, h / 4.2);
    if (u < 10) return false;
    const pw = u * 10, ph = u * 4.2, px = x + (w - pw) / 2, py = y + (h - ph) / 2;
    ctx.save();
    ctx.fillStyle = 'rgba(12,12,14,.92)'; rrect(ctx, px, py, pw, ph, u * .35); ctx.fill();
    ctx.strokeStyle = 'rgba(233,180,0,.55)'; ctx.lineWidth = Math.max(1, u * .04); ctx.stroke();
    ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';
    const sub = extra.title ? `MAPPING-TESTBEELD · ${extra.title.toUpperCase()}` : 'MAPPING-TESTBEELD';
    if (logo) {
      // eigen logo, passend in het bovenvak
      const bw = pw - u * 3.1, bh = u * 1.3, r = Math.min(bw / logo.naturalWidth, bh / logo.naturalHeight);
      const lw = logo.naturalWidth * r, lh = logo.naturalHeight * r;
      ctx.drawImage(logo, px + u * .35, py + u * .3 + (bh - lh) / 2, lw, lh);
      ctx.fillStyle = '#ffffff'; ctx.font = `600 ${u * .36}px ${FONT_UI}`;
      ctx.fillText(sub, px + u * .37, py + u * 1.95, pw - u * .7);
    } else {
      drawBrandMark(ctx, px + u * .35, py + u * .35, u * 1.6);
      ctx.fillStyle = YEL; ctx.font = `${u * 1.05}px ${FONT_IMPACT}`;
      ctx.fillText('LEDDOKTER', px + u * 2.25, py + u * 1.35);
      ctx.fillStyle = '#ffffff'; ctx.font = `600 ${u * .42}px ${FONT_UI}`;
      ctx.fillText(sub, px + u * 2.28, py + u * 1.88, pw - u * 2.6);
    }
    ctx.fillStyle = 'rgba(233,180,0,.5)'; ctx.fillRect(px + u * .35, py + u * 2.2, pw - u * .7, Math.max(1, u * .03));
    lines.forEach(([k2, v], i) => {
      const cx = px + u * .35 + (i % 2) * (pw - u * .7) / 2, cy = py + u * 2.75 + Math.floor(i / 2) * u * .78;
      ctx.fillStyle = 'rgba(255,255,255,.5)'; ctx.font = `600 ${u * .26}px ${FONT_UI}`; ctx.fillText(k2, cx, cy);
      ctx.fillStyle = '#ffffff'; ctx.font = `600 ${u * .36}px ${FONT_UI}`; ctx.fillText(v, cx, cy + u * .36);
    });
    ctx.fillStyle = 'rgba(233,180,0,.8)'; ctx.font = `600 ${u * .26}px ${FONT_UI}`; ctx.textAlign = 'right';
    ctx.fillText(logo ? 'gemaakt met leddokter.nl' : 'spel.leddokter.nl', px + pw - u * .35, py + u * .62);
    ctx.restore();
    return true;
  };
  // alles (plaat + watermerk) binnen de LED: grootste rechthoek die volledig uit tegels bestaat
  const R = largestLedRect(tiles);
  let ws = Math.round(clamp(Math.max(W, H) * .011, 12, 48));
  if (R) {
    const m = Math.max(2, Math.min(R.w, R.h) * .04);
    const ix = R.x + m, iy = R.y + m, iw = R.w - m * 2, ih = R.h - m * 2;
    // watermerk rechtsonder in die rechthoek, zo nodig kleiner
    ws = Math.max(5, Math.min(ws, iw / 8.2, ih / 2.6));
    const wmH = ws * 1.7 + ws * .6;
    // plaat erboven / ernaast, zo groot als past (mag heel klein)
    const ph = ih - wmH;
    if (ph > 20) {
      // niet groter dan nodig: tegelnummers moeten zichtbaar blijven
      const bw = Math.min(iw, Math.max(R.w * .38, 200)), bh = Math.min(ph, Math.max(R.h * .34, 84));
      const u = Math.min(bw / 10, bh / 4.2);
      if (u >= 3) plate(ix + (iw - bw) / 2, iy + (ph - bh) * .03, bw, bh); // bovenin, weg van het tegelmidden
    }
    drawWatermarkAt(ctx, ix + iw, iy + ih, ws);
  }
  // alles wat geen LED is: 100% zwart
  ctx.save();
  ctx.globalCompositeOperation = 'destination-in';
  ctx.fillStyle = '#fff'; ctx.beginPath(); for (const t of tiles) ctx.rect(t.x, t.y, t.w, t.h); ctx.fill();
  ctx.globalCompositeOperation = 'destination-over';
  ctx.fillStyle = '#000000'; ctx.fillRect(0, 0, W, H);
  ctx.restore();
}

// Grootste as-uitgelijnde rechthoek die helemaal binnen de tegels valt
export function largestLedRect(tiles) {
  if (!tiles.length) return null;
  const xs = [...new Set(tiles.flatMap(t => [t.x, t.x + t.w]))].sort((a, b) => a - b);
  const ys = [...new Set(tiles.flatMap(t => [t.y, t.y + t.h]))].sort((a, b) => a - b);
  const nx = xs.length - 1, ny = ys.length - 1;
  const cov = Array.from({ length: ny }, () => new Uint8Array(nx));
  for (const t of tiles) {
    const x0 = xs.indexOf(t.x), x1 = xs.indexOf(t.x + t.w), y0 = ys.indexOf(t.y), y1 = ys.indexOf(t.y + t.h);
    for (let j = y0; j < y1; j++) for (let i = x0; i < x1; i++) cov[j][i] = 1;
  }
  // per cel: hoogte omhoog in pixels; dan voor elk paar kolommen breedste span (n is klein)
  let best = null, bestA = 0;
  const hgt = new Float64Array(nx);
  for (let j = 0; j < ny; j++) {
    const ch = ys[j + 1] - ys[j];
    for (let i = 0; i < nx; i++) hgt[i] = cov[j][i] ? hgt[i] + ch : 0;
    for (let i = 0; i < nx; i++) {
      let h = Infinity;
      for (let k = i; k < nx && hgt[k] > 0; k++) {
        h = Math.min(h, hgt[k]);
        const w = xs[k + 1] - xs[i];
        // liefst breed-ish: lichte straf voor extreme verhoudingen
        const ar = w / h, sc = w * h * (ar > 6 ? 6 / ar : ar < .4 ? ar / .4 : 1);
        if (sc > bestA) { bestA = sc; best = { x: xs[i], y: ys[j + 1] - h, w, h }; }
      }
    }
  }
  return best;
}

// Altijd aanwezig: klein leddokter.nl-watermerk rechtsonder
export function drawWatermark(ctx, W, H, s) { drawWatermarkAt(ctx, W - s * .6, H - s * .6, s); }
// watermerk met rechteronderhoek op (rx, ry)
export function drawWatermarkAt(ctx, rx, ry, s) {
  ctx.save();
  ctx.font = `600 ${s}px ${FONT_UI}`;
  const tw = ctx.measureText('leddokter.nl').width;
  const bw = tw + s * 2.6, bh = s * 1.7, x = rx - bw, y = ry - bh;
  ctx.fillStyle = 'rgba(5,5,5,.78)'; rrect(ctx, x, y, bw, bh, bh * .3); ctx.fill();
  ctx.strokeStyle = 'rgba(233,180,0,.45)'; ctx.lineWidth = Math.max(1, s * .06); ctx.stroke();
  drawBrandMark(ctx, x + s * .35, y + s * .3, s * 1.1);
  ctx.fillStyle = 'rgba(233,180,0,.95)'; ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
  ctx.fillText('leddokter.nl', x + s * 1.75, y + bh / 2 + s * .04);
  ctx.restore();
}

// --- PNG-metadata: de tegellijst gaat onzichtbaar mee in het bestand (tEXt-chunk) ---
const CRC_T = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
function crc32(bytes) { let c = 0xFFFFFFFF; for (let i = 0; i < bytes.length; i++) c = CRC_T[(c ^ bytes[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
export const PNG_KEY = 'leddokter-mapping';
export async function pngWithMeta(blob, obj) {
  const ab = new Uint8Array(await blob.arrayBuffer());
  const json = JSON.stringify(obj).replace(/[\u0080-￿]/g, ch => '\\u' + ch.charCodeAt(0).toString(16).padStart(4, '0'));
  const data = new TextEncoder().encode(PNG_KEY + '\0' + json);
  const type = new TextEncoder().encode('tEXt');
  const chunk = new Uint8Array(12 + data.length);
  const dv = new DataView(chunk.buffer);
  dv.setUint32(0, data.length); chunk.set(type, 4); chunk.set(data, 8);
  const crcIn = new Uint8Array(4 + data.length); crcIn.set(type, 0); crcIn.set(data, 4);
  dv.setUint32(8 + data.length, crc32(crcIn));
  // invoegen vóór IEND (laatste 12 bytes)
  const out = new Uint8Array(ab.length + chunk.length);
  out.set(ab.subarray(0, ab.length - 12), 0); out.set(chunk, ab.length - 12); out.set(ab.subarray(ab.length - 12), ab.length - 12 + chunk.length);
  return new Blob([out], { type: 'image/png' });
}
export function readPngMeta(buf) {
  const b = new Uint8Array(buf);
  if (b.length < 8 || b[0] !== 0x89 || b[1] !== 0x50) return null;
  const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
  let p = 8;
  while (p + 8 <= b.length) {
    const len = dv.getUint32(p), type = String.fromCharCode(b[p + 4], b[p + 5], b[p + 6], b[p + 7]);
    if (type === 'tEXt') {
      const d = b.subarray(p + 8, p + 8 + len); const z = d.indexOf(0);
      const key = new TextDecoder('latin1').decode(d.subarray(0, z));
      if (key === PNG_KEY) { try { return JSON.parse(new TextDecoder('latin1').decode(d.subarray(z + 1))); } catch (e) { return null; } }
    }
    if (type === 'IEND') break;
    p += 12 + len;
  }
  return null;
}

function makeSplat(type, x, y, R, rnd) {
  const pts = [];
  const n = 16;
  for (let i = 0; i < n; i++) pts.push(R * (0.6 + rnd() * 0.55) * (i % 3 === 0 ? 1.35 : 1));
  const drops = [];
  for (let i = 0; i < 9; i++) { const a = rnd() * TAU, d = R * (1.2 + rnd() * 1.1); drops.push([Math.cos(a) * d, Math.sin(a) * d, R * (0.08 + rnd() * 0.18)]); }
  const drips = [];
  for (let i = 0; i < 4; i++) drips.push([(rnd() - .5) * R * 1.3, R * (0.5 + rnd() * 1.5), R * (0.08 + rnd() * .08), 0.3 + rnd() * .6]);
  const cracks = [];
  if (type === 'steen') {
    for (let i = 0; i < 9; i++) {
      const a = rnd() * TAU; const seg = []; let cx = 0, cy = 0;
      const L = R * (1.5 + rnd() * 2.5);
      for (let s = 0; s < 5; s++) { cx += Math.cos(a + (rnd() - .5) * .8) * L / 5; cy += Math.sin(a + (rnd() - .5) * .8) * L / 5; seg.push([cx, cy]); }
      cracks.push(seg);
    }
  }
  return { type, x, y, R, pts, drops, drips, cracks, rot: rnd() * TAU, age: 0 };
}

const SPLAT_COL = {
  poep: ['#4b2a10', '#6e4018'], tomaat: ['#c3140f', '#ff3a2a'], ei: ['#f4efe2', '#ffffff'],
  bier: ['rgba(242,168,29,.75)', 'rgba(255,248,225,.95)'], vuur: ['rgba(10,6,4,.85)', '#2a1408'], bliksem: ['rgba(5,5,10,.85)', '#151530'], steen: ['', '']
};



export class Wall {
  constructor(opts = {}) {
    this.o = Object.assign({ mini: false, ghost: true, ledLook: false, tempo: 1, docStays: false, sound: true, bg: '#000', helperChance: .4 }, opts);
    this.cfg = { mode: 'grid', cols: 8, rows: 4, cw: 128, ch: 128, ox: 0, oy: 0, outW: 1920, outH: 1080, route: 'bl-h', list: [] };
    this.particles = []; this.projectiles = []; this.time = 0; this.shake = 0;
    this.content = 'auto'; this.contentT = 0; this.showMappingT = 0;
    this.cc = document.createElement('canvas'); this.ccx = this.cc.getContext('2d');
    this.pc = document.createElement('canvas'); this.pcx = this.pc.getContext('2d');
    this.offCache = new Map();
    this.layout(true);
    this.reset();
  }
  snd(name, ...a) { if (this.o.sound && sfx[name]) sfx[name](...a); }
  setConfig(c) {
    const before = JSON.stringify(buildTiles(this.cfg).tiles);
    Object.assign(this.cfg, c);
    const after = JSON.stringify(buildTiles(this.cfg).tiles);
    this.layout(before !== after);
  }
  layout(rebuild) {
    const { outW, outH } = this.cfg;
    const B = buildTiles(this.cfg);
    this.grid = B.grid; this.bbox = B.bbox;
    if (rebuild || !this.cabs || this.cabs.length !== B.tiles.length) {
      this.cabs = B.tiles.map((t, i) => ({ i, state: 'absent', splats: [], broken: null }));
    }
    B.tiles.forEach((t, i) => Object.assign(this.cabs[i], { name: t.name, x: t.x, y: t.y, w: t.w, h: t.h, c: t.c, r: t.r }));
    this.order = B.order || this.cabs.map((c, i) => i);
    // bouwvolgorde: laagste tegels eerst, dan van links naar rechts
    this.buildOrder = this.cabs.map((c, i) => i).sort((a, b) => {
      const A = this.cabs[a], C = this.cabs[b];
      const ba = A.y + A.h, bb = C.y + C.h;
      if (Math.abs(ba - bb) > 2) return bb - ba;
      return A.x - C.x;
    });
    // vloer + lengte: het poppetje moet in de LED-tegels passen
    if (this.grid) {
      const { rows, ch, oy } = this.cfg;
      this.floorY = Math.min(oy + rows * ch, outH);
      const wallH = rows * ch;
      this.docH = this.o.mini ? Math.min(Math.max(40, ch * 2.3), wallH * .95) : Math.min(clamp(ch * 2.4, outH * .14, outH * .5), wallH * .92);
    } else if (this.cabs.length) {
      const maxB = Math.max(...this.cabs.map(c => c.y + c.h));
      let best = null, bs = -1;
      for (const c of this.cabs) { const sc = c.w * Math.pow((c.y + c.h) / maxB, 4); if (sc > bs) { bs = sc; best = c; } }
      this.floorTile = best;
      this.floorY = best.y + best.h;
      this.docH = clamp(best.h * .92, 30, outH * .35);
    } else { this.floorY = outH; this.docH = outH * .2; }
    this.docH = Math.max(24, this.docH);
    const W = this.bbox.w, H = this.bbox.h;
    const sc = Math.min(1, 4096 / Math.max(W, H));
    this.cc.width = Math.max(1, Math.round(W * sc)); this.cc.height = Math.max(1, Math.round(H * sc));
    this.ccScaleX = this.cc.width / W; this.ccScaleY = this.cc.height / H;
    this.pc.width = clamp(Math.ceil(W / 10), 8, 240); this.pc.height = clamp(Math.ceil(H / 10), 8, 140);
    this.pimg = this.pcx.createImageData(this.pc.width, this.pc.height);
    this.mapCanvas = null; this.offCache.clear(); this.ledPattern = null;
    if (this.doc) { if (!this.doc.onLadder) this.doc.y = this.floorY; if (this.helper) this.helper.y = this.floorY; }
  }
  newActor(x) { return { x, y: this.floorY, facing: 1, pose: null, poseT: 0, walk: 0, t: Math.random() * 10, mood: 0, talk: 0, speech: null, tool: null, carry: null, target: null, blinkT: 2, onLadder: false }; }
  reset() {
    for (const c of this.cabs) { c.state = 'absent'; c.splats = []; c.broken = null; c.boot = null; c.place = null; c.land = 0; c.hand = null; }
    this.phase = 'empty';
    this.buildQueue = []; this.repairQueue = [];
    this.projectiles = []; this.particles = [];
    this.ladder = null; this.building = false;
    this.doc = this.newActor(this.offLeft());
    this.helper = this.newActor(this.offLeft() - this.docH); this.helper.variant = 'crew'; this.helper.home = null;
    this.co = this.main(); this.wait = null;
  }
  offLeft() { return -this.docH * .7; }
  offRight() { return this.cfg.outW + this.docH * .7; }
  onScreen(a) { return a.x > -this.docH * .4 && a.x < this.cfg.outW + this.docH * .4; }
  isOn(c) { return c.state === 'on' || c.state === 'booting'; }

  // ---------- commando's
  build() {
    this.reset();
    this.buildQueue = this.buildOrder.slice();
    this.phase = 'building'; this.building = true;
  }
  buildIndices(list) {
    for (const i of list) if (this.cabs[i] && this.cabs[i].state === 'absent' && !this.buildQueue.includes(i)) this.buildQueue.push(i);
    if (this.buildQueue.length) this.building = true;
    if (this.phase === 'empty') this.phase = 'show';
  }
  setOn(list) { for (const i of list) if (this.cabs[i]) this.cabs[i].state = 'on'; if (list.length) this.phase = 'show'; }
  completeNow() {
    this.reset();
    for (const c of this.cabs) c.state = 'on';
    this.phase = 'show'; this.contentT = 0;
    this.doc.x = this.o.docStays ? this.homeX() : this.offRight();
  }
  setContent(mode) { this.content = mode; this.contentT = 0; }
  setLogo(url) {
    if (!url) { this.logoImg = null; this.logoUrl = null; return; }
    if (url === this.logoUrl) return;
    this.logoUrl = url; const im = new Image(); im.src = url; this.logoImg = im;
  }

  fire(type, idx = -1, seed = 0) {
    const rnd = seed ? mulberry32(seed) : Math.random;
    const cand = this.cabs.filter(c => c.state === 'placed' || c.state === 'on' || c.state === 'booting');
    if (!cand.length) return false;
    let c = this.cabs[idx];
    if (!c || !cand.includes(c)) c = cand[Math.floor(rnd() * cand.length)];
    const e = EMO[type] || EMOJIS[0];
    const tx = c.x + c.w * (.3 + rnd() * .4), ty = c.y + c.h * (.3 + rnd() * .4);
    const { outW, outH } = this.cfg;
    const sz = clamp(Math.min(Math.max(c.w, c.h) * .62, Math.min(c.w, c.h) * 1.4), 18, outH * .22);
    this.projectiles.push({
      type: e.id, ch: e.ch, idx: c.i,
      sx: clamp(tx + (rnd() - .5) * outW * .6, 0, outW), sy: outH + sz,
      tx, ty, t: 0, dur: .6 + rnd() * .25, spin: (rnd() - .5) * 14,
      size: sz, arc: outH * (.15 + rnd() * .15), seed: Math.floor(rnd() * 1e9)
    });
    this.snd('thrown');
    return true;
  }

  hit(p) {
    const c = this.cabs[p.idx]; if (!c) return;
    const rnd = mulberry32(p.seed || 1);
    const R = Math.min(c.w, c.h) * (.22 + rnd() * .12);
    if (!c.broken) c.broken = { type: p.type, t: 0, clean: 0, fire: 1 };
    else { c.broken.type = p.type; c.broken.clean = 0; c.broken.fire = 1; }
    c.splats.push(makeSplat(p.type, p.tx - c.x, p.ty - c.y, R, rnd));
    if (c.splats.length > 6) c.splats.shift();
    if (!this.repairQueue.includes(c.i)) this.repairQueue.push(c.i);
    const kind = EMO[p.type].kind;
    const col = { poep: '#5a3415', tomaat: '#e3241c', ei: '#fff7d6', bier: '#f2b42a', steen: '#c9c9c9', vuur: '#ff8a1a', bliksem: '#9fd8ff' }[p.type];
    const s = Math.min(c.w, c.h) / 100;
    for (let i = 0; i < (this.o.mini ? 14 : 30); i++) {
      const a = rnd() * TAU, sp = (60 + rnd() * 340) * s;
      this.particles.push({ x: p.tx, y: p.ty, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 40 * s, g: 900 * s, life: .5 + rnd() * .6, max: 1.1, size: R * (.06 + rnd() * .12), color: col, type: kind === 'zap' ? 'spark' : 'dot' });
    }
    if (p.type === 'steen') for (let i = 0; i < 10; i++) this.particles.push({ x: p.tx, y: p.ty, vx: (rnd() - .5) * 300 * s, vy: -rnd() * 200 * s, g: 1400 * s, life: 1.2, max: 1.2, size: R * .18, color: rnd() < .5 ? '#b5502e' : '#8b8b8b', type: 'chunk', rot: rnd() * 6 });
    this.shake = Math.max(this.shake, Math.min(c.w, c.h) * (kind === 'smash' ? .1 : .05));
    this.snd({ clean: 'splat', beer: 'splat', smash: 'smash', fire: 'fire', zap: 'zap' }[kind]);
    this.doc.mood = Math.min(1, this.doc.mood + .18);
    if (this.repairQueue.length >= 4 && this.onScreen(this.doc) && Math.random() < .5) this.say(pick(CURSES.many), 1.6, true);
  }

  say(text, dur = 1.6, angry = false, who = this.doc) {
    who.speech = { text, t: 0, dur: dur + text.length * .03, angry };
    this.snd('babble', Math.round(text.length / 3), angry ? Math.max(.6, who.mood) : (who === this.helper ? .1 : .2));
  }

  // ---------- script-hulpjes (generators)
  speedOf(a) { return this.docH * (a.carry !== null && a.carry !== undefined ? .68 : .9); }
  *walkTo(x, a = this.doc) {
    if (a.onLadder) yield* this.climb(this.floorY, a);
    a.target = x; yield () => a.target === null;
  }
  *frames(sec, fn) { let t = 0; while (t < sec) { const dt = this.sdt; t += dt; if (fn) fn(clamp(t / sec, 0, 1), dt); yield 0; } }
  homeX() {
    if (this.grid) return Math.min(this.cfg.ox + this.cfg.cols * this.cfg.cw + this.docH * .35, this.cfg.outW - this.docH * .25);
    const f = this.floorTile; return f ? f.x + f.w - this.docH * .3 : this.cfg.outW * .8;
  }
  // stapel cases net naast het LED-vlak (buiten de tegels = onzichtbaar op de echte wall)
  sideFor(x) {
    const bb = this.bbox, m = this.docH * .5;
    const L = Math.max(bb.x - m, this.offLeft()), R = Math.min(bb.x + bb.w + m, this.offRight());
    return Math.abs(x - L) <= Math.abs(x - R) ? L : R;
  }
  standX(c) { return clamp(c.x + c.w / 2, this.docH * .3, this.cfg.outW - this.docH * .3); }
  // voeten-hoogte die nodig is om tegel c te plaatsen (null = vanaf de vloer)
  feetFor(c) {
    const reach = this.docH * .98;
    const need = (this.floorY - (c.y + c.h)) - reach;
    return need > this.docH * .04 ? this.floorY - need : null;
  }

  *main() {
    while (true) {
      if (this.buildQueue.length) {
        yield* this.buildOne(this.buildQueue.shift());
        if (!this.buildQueue.length) yield* this.finishBuild();
        continue;
      }
      if (this.repairQueue.length) { yield* this.repair(this.repairQueue.shift()); continue; }
      yield* this.idle();
    }
  }

  *ensureLadder(x, feetY) {
    const d = this.doc;
    const top = feetY - this.docH * .55;
    if (this.ladder && Math.abs(this.ladder.x - x) < this.docH * .08) { this.ladder.top = Math.min(this.ladder.top, top); this.ladder.top = top; return; }
    if (this.ladder) {
      yield* this.walkTo(this.ladder.x);
      this.ladder = null; d.carry = 'ladder';
    } else {
      if (Math.random() < .5) this.say(pick(CURSES.ladder), 1.2);
      yield* this.walkTo(this.sideFor(x));
      d.carry = 'ladder';
    }
    yield* this.walkTo(x);
    d.carry = null; d.facing = 1;
    this.ladder = { x, top, a: 0 };
    yield* this.frames(.35, p => { if (this.ladder) this.ladder.a = easeOutCubic(p); });
    this.snd('clunk');
  }

  *placeFromHands(c) {
    const d = this.doc;
    d.pose = 'carry';
    const sx = d.x - c.w / 2, sy = d.y - this.docH * 1.0 - c.h;
    c.place = { t: 0, dur: .55, sx, sy };
    c.state = 'placing'; d.carry = null;
    yield () => c.state !== 'placing';
    d.pose = null;
    if (Math.random() < .18) this.say(pick(CURSES.build), 1);
  }

  *buildOne(i) {
    const c = this.cabs[i], d = this.doc, hp = this.helper;
    if (!c || c.state !== 'absent') return;
    const x = this.standX(c);
    const feetY = this.feetFor(c);
    if (feetY === null) {
      // direct vanaf de vloer
      yield* this.walkTo(this.sideFor(x));
      d.carry = i; c.state = 'carried';
      yield* this.walkTo(x);
      d.facing = c.x + c.w / 2 >= d.x ? 1 : -1;
      yield .15;
      yield* this.placeFromHands(c);
      return;
    }
    // hoger: ladder
    const lx = x - this.docH * .05;
    const useHelper = Math.random() < this.o.helperChance || c.w > this.docH * 1.4;
    if (useHelper) {
      yield* this.ensureLadder(lx, feetY);
      yield* this.climb(feetY);
      // crew haalt de tegel en geeft hem aan
      if (!this.onScreen(hp)) hp.x = this.sideFor(x);
      const side = this.sideFor(x);
      hp.target = side;
      yield () => hp.target === null;
      hp.carry = i; c.state = 'carried';
      const hx = lx + (lx < this.cfg.outW / 2 ? 1 : -1) * this.docH * .38;
      hp.target = clamp(hx, this.docH * .2, this.cfg.outW - this.docH * .2);
      let waited = 0;
      yield () => { waited += this.sdt; if (waited > 2.5 && !d.speech && Math.random() < .02) this.say(pick(CURSES.help), 1.3, true); return hp.target === null; };
      hp.facing = lx > hp.x ? 1 : -1; d.facing = hp.x > d.x ? 1 : -1;
      this.say(pick(CURSES.help.slice(0, 2)), 1);
      yield .3;
      // overdracht: van boven het hoofd van de crew naar de handen van de dokter
      c.hand = { t: 0, dur: .7, sx: hp.x - c.w / 2, sy: hp.y - this.docH * 1.0 - c.h };
      hp.carry = null; c.state = 'handoff';
      yield () => c.state !== 'handoff';
      d.carry = i; c.state = 'carried';
      if (Math.random() < .6) this.say(pick(CURSES.crew), 1.2, false, hp);
      hp.pose = 'thumb'; hp.poseT = 0;
      d.facing = 1;
      yield .2;
      yield* this.placeFromHands(c);
      hp.pose = null;
      hp.target = clamp(lx + (lx < this.cfg.outW / 2 ? 1 : -1) * this.docH * .9, this.docH * .2, this.cfg.outW - this.docH * .2);
    } else {
      yield* this.ensureLadder(lx, feetY);
      yield* this.walkTo(this.sideFor(x));
      d.carry = i; c.state = 'carried';
      yield* this.walkTo(lx);
      d.facing = 1;
      yield* this.climb(feetY);
      yield .15;
      yield* this.placeFromHands(c);
    }
  }

  *finishBuild() {
    const d = this.doc, hp = this.helper;
    this.building = false;
    if (d.onLadder) yield* this.climb(this.floorY);
    if (this.ladder) { yield* this.walkTo(this.ladder.x); this.ladder = null; d.carry = 'ladder'; yield* this.walkTo(this.sideFor(d.x)); d.carry = null; }
    if (this.onScreen(hp)) hp.target = this.sideFor(hp.x);
    if (!this.o.mini || this.cabs.every(c => c.state !== 'absent')) {
      yield* this.walkTo(this.homeX());
      d.facing = -1; d.pose = 'cheer'; d.poseT = 0;
      this.say(pick(CURSES.done2), 1.8);
      yield 2;
      d.pose = null;
    }
    this.phase = 'show';
  }

  *repair(i) {
    const c = this.cabs[i], d = this.doc;
    if (!c || !c.broken) return;
    const type = c.broken.type, kind = EMO[type].kind;
    const cx = this.standX(c), cy = c.y + c.h / 2;
    const reach = this.docH * .86;
    const need = (this.floorY - cy) - reach;
    const feetY = need > this.docH * .04 ? this.floorY - need : null;
    if (!this.onScreen(d)) d.x = this.sideFor(cx);
    this.say(pick(CURSES[type] || CURSES.poep), 1.6, true);
    d.mood = Math.min(1, d.mood + .2);
    const standX = cx - this.docH * .2;
    // Staan er meer reparaties te wachten, dan loopt de assistent alvast mee en blijft ze bij de dokter.
    const hp = this.helper;
    if (this.repairQueue.length >= 1) hp.follow = true;
    if (hp.follow) {
      if (!this.onScreen(hp)) hp.x = this.sideFor(cx);
      const lo = this.docH * .2, hi = this.cfg.outW - this.docH * .2;
      let hx = standX - this.docH * .55;
      if (hx < lo) hx = standX + this.docH * .65;
      hp.pose = null; hp.target = clamp(hx, lo, hi);
    }
    if (feetY !== null) { yield* this.ensureLadder(standX, feetY); yield* this.climb(feetY); }
    else yield* this.walkTo(standX);
    d.facing = 1;
    if (hp.follow && hp.target === null) hp.facing = d.x >= hp.x ? 1 : -1;
    if (kind === 'clean' || kind === 'beer') {
      d.tool = 'cloth'; d.pose = 'wipe';
      let wt = 0;
      yield* this.frames(1.8, (p, dt) => { if (c.broken) c.broken.clean = p; wt += dt; if (wt > .22) { wt = 0; this.snd('wipe'); } });
      if (kind === 'beer') yield* this.smack(c, true);
    } else if (kind === 'fire') {
      d.tool = 'ext'; d.pose = 'spray';
      this.snd('spray');
      yield* this.frames(1.6, () => {
        if (c.broken) c.broken.fire = Math.max(0, c.broken.fire - this.sdt / 1.6);
        for (let k = 0; k < 3; k++) {
          const a = (Math.random() - .5) * .5;
          this.particles.push({ x: d.hand ? d.hand.hx : d.x, y: d.hand ? d.hand.hy : d.y - this.docH * .6, vx: Math.cos(a) * this.docH * 2.2, vy: Math.sin(a) * this.docH * 2.2 - 20, g: -30, life: .6, max: .6, size: this.docH * (.03 + Math.random() * .05), color: '#ffffff', type: 'smoke' });
        }
      });
      if (c.broken) c.broken.clean = 1;
      yield* this.smack(c, false);
    } else {
      yield* this.smack(c, false);
      if (c.broken) c.broken.clean = 1;
    }
    c.broken = null; c.splats = [];
    if (c.state === 'on') { c.state = 'booting'; c.boot = { t: 0 }; }
    this.snd('complete');
    d.tool = null; d.pose = 'thumb';
    this.say(pick(CURSES.done), 1.4);
    const juicht = hp.follow && hp.target === null;
    if (juicht) { hp.facing = d.x >= hp.x ? 1 : -1; hp.pose = 'cheer'; hp.poseT = 0; }
    yield .45;
    if (juicht && Math.random() < .5) this.say(pick(CURSES.assist), 1.2, false, hp);
    yield .35;
    d.pose = null;
    if (hp.follow) {
      hp.pose = null;
      // laatste reparatie gedaan: de assistent loopt weer het beeld uit
      if (!this.repairQueue.length) { hp.follow = false; hp.target = this.sideFor(hp.x); }
    }
    d.mood = Math.max(0, d.mood - .3);
  }

  *smack(c, light) {
    const d = this.doc;
    d.tool = 'wrench';
    const fails = light ? 0 : (Math.random() < .55 ? 1 : 0) + (d.mood > .85 ? 1 : 0);
    for (let k = 0; k <= fails; k++) {
      d.pose = 'work';
      let st = 0;
      yield* this.frames(.7, (p, dt) => {
        st += dt; if (st > .16) { st = 0; this.snd('smack'); this.sparks(c.x + c.w / 2 + (Math.random() - .5) * c.w * .3, c.y + c.h / 2 + (Math.random() - .5) * c.h * .3, 6); }
      });
      if (k < fails) { d.pose = 'fist'; this.say(pick(CURSES.fail), 1.1, true); d.mood = Math.min(1, d.mood + .15); yield .9; }
    }
  }

  sparks(x, y, n) {
    const s = this.docH / 250;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU, sp = (100 + Math.random() * 300) * s;
      this.particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 80 * s, g: 700 * s, life: .3 + Math.random() * .3, max: .6, size: Math.max(1.5, 3 * s), color: Math.random() < .5 ? '#fff6b0' : YEL, type: 'spark' });
    }
  }

  *climb(targetY, a = this.doc) {
    a.climbing = true;
    const sp = this.docH * .5;
    while (Math.abs(a.y - targetY) > 1) {
      const step = sp * this.sdt;
      a.y += clamp(targetY - a.y, -step, step);
      a.walk += this.sdt * 6;
      yield 0;
    }
    a.y = targetY; a.climbing = false;
    a.onLadder = targetY < this.floorY - 1;
  }

  *idle() {
    const d = this.doc;
    if (this.ladder && !this.building) {
      if (d.onLadder) yield* this.climb(this.floorY);
      yield* this.walkTo(this.ladder.x); this.ladder = null; d.carry = 'ladder';
      yield* this.walkTo(this.sideFor(d.x)); d.carry = null;
    }
    if (this.o.docStays) {
      const hx = this.homeX();
      if (Math.abs(d.x - hx) > 2) yield* this.walkTo(hx);
      d.facing = -1;
      let t = 0; const wait = 4 + Math.random() * 6;
      yield () => { t += this.sdt; return this.buildQueue.length || this.repairQueue.length || t > wait; };
      if (!this.buildQueue.length && !this.repairQueue.length && Math.random() < .3) this.say(pick(CURSES.idle), 1.2);
    } else {
      if (this.onScreen(d)) yield* this.walkTo(this.sideFor(d.x));
      yield () => this.buildQueue.length || this.repairQueue.length;
    }
  }

  // ---------- update
  updateActor(a, dt, dtReal) {
    a.t += dt; a.poseT += dt; a.moving = false;
    if (a.target !== null) {
      const sp = this.speedOf(a);
      const dx = a.target - a.x;
      if (Math.abs(dx) < sp * dt + .5) { a.x = a.target; a.target = null; }
      else { a.x += Math.sign(dx) * sp * dt; a.facing = Math.sign(dx); a.moving = true; a.walk += dt * sp / (this.docH * .26); }
    }
    a.blinkT -= dt; a.blink = a.blinkT < 0; if (a.blinkT < -.12) a.blinkT = 2 + Math.random() * 3;
    if (a.speech) { a.speech.t += dtReal; a.talk = a.speech.t < a.speech.dur * .6 ? Math.abs(Math.sin(a.speech.t * 18)) : 0; if (a.speech.t > a.speech.dur) a.speech = null; } else a.talk = 0;
    a.mood = Math.max(0, a.mood - dt * .02);
  }
  update(dtReal) {
    const dt = Math.min(dtReal, .05) * this.o.tempo;
    this.time += dt; this.sdt = dt;
    this.stepScript(dt);
    this.updateActor(this.doc, dt, dtReal);
    this.updateActor(this.helper, dt, dtReal);
    for (const c of this.cabs) {
      if (c.state === 'placing') {
        c.place.t += dt;
        if (c.place.t >= c.place.dur) {
          c.state = 'booting'; c.boot = { t: 0 }; c.place = null; c.land = 1;
          this.snd('clunk');
          this.shake = Math.max(this.shake, Math.min(c.w, c.h, this.docH) * .04);
          for (let k = 0; k < 8; k++) this.particles.push({ x: c.x + Math.random() * c.w, y: c.y + c.h, vx: (Math.random() - .5) * this.docH, vy: -Math.random() * this.docH * .3, g: this.docH * 2, life: .5, max: .5, size: this.docH * (.02 + Math.random() * .03), color: 'rgba(200,200,200,.5)', type: 'smoke' });
        }
      }
      if (c.state === 'handoff') { c.hand.t += dt; if (c.hand.t >= c.hand.dur) { c.state = 'carried'; c.hand = null; } }
      if (c.land > 0) c.land = Math.max(0, c.land - dt * 4);
      if (c.state === 'booting') {
        c.boot.t += dt;
        if (c.boot.t > 0 && c.boot.t - dt <= 0) this.snd('boot');
        if (c.boot.t > .7) { c.state = 'on'; c.boot = null; }
      }
      if (c.broken) {
        c.broken.t += dt;
        for (const s of c.splats) s.age += dt;
        if (c.broken.type === 'vuur' && c.broken.fire > .05 && Math.random() < .5 * c.broken.fire) {
          const s = Math.min(c.w, c.h);
          this.particles.push({ x: c.x + c.w * (.2 + Math.random() * .6), y: c.y + c.h * (.5 + Math.random() * .4), vx: (Math.random() - .5) * 20, vy: -s * (.6 + Math.random() * .6), g: 0, life: .6 + Math.random() * .4, max: 1, size: s * (.06 + Math.random() * .08), color: '#ff8a1a', type: 'flame' });
        }
        if (c.broken.type === 'bliksem' && Math.random() < .12) this.sparks(c.x + Math.random() * c.w, c.y + Math.random() * c.h, 3);
      }
    }
    for (const p of this.projectiles) { p.t += dt / p.dur; if (p.t >= 1 && !p.hit) { p.hit = true; this.hit(p); } }
    this.projectiles = this.projectiles.filter(p => !p.hit);
    for (const p of this.particles) {
      p.life -= dt; p.vy += (p.g || 0) * dt; p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.type === 'smoke') { p.vx *= .94; p.vy *= .94; p.size *= 1 + dt * 1.5; }
      if (p.type === 'flame') p.size *= 1 - dt * 1.2;
      if (p.rot !== undefined) p.rot += dt * 8;
    }
    this.particles = this.particles.filter(p => p.life > 0);
    if (this.particles.length > 900) this.particles.splice(0, this.particles.length - 900);
    this.shake *= Math.pow(.02, dtReal);
    this.contentT += dtReal;
    if (this.showMappingT > 0) this.showMappingT -= dtReal;
  }

  stepScript(dt) {
    let guard = 0;
    while (guard++ < 30) {
      if (this.wait !== null) {
        if (typeof this.wait === 'number') { this.wait -= dt; dt = 0; if (this.wait > 0) return; }
        else if (!this.wait()) return;
        this.wait = null;
      }
      const r = this.co.next();
      if (r.done) { this.co = this.main(); return; }
      const v = r.value;
      this.wait = (v === undefined || v === 0) ? 1e-6 : v;
      if (typeof this.wait === 'number' && dt === 0) return;
    }
  }

  // ---------- content
  currentMode() {
    if (this.showMappingT > 0) return 'mapping';
    if (this.content !== 'auto') return this.content;
    const modes = this.o.mini ? ['plasma', 'sweep'] : ['plasma', 'logo', 'sweep', 'bars'];
    return modes[Math.floor(this.contentT / 12) % modes.length];
  }
  renderContent() {
    const cx = this.ccx, W = this.cc.width, H = this.cc.height, t = this.time;
    const mode = this.currentMode();
    cx.save();
    if (mode === 'mapping') {
      if (!this.mapCanvas) {
        this.mapCanvas = document.createElement('canvas');
        this.mapCanvas.width = W; this.mapCanvas.height = H;
        const m = this.mapCanvas.getContext('2d');
        m.scale(this.ccScaleX, this.ccScaleY);
        drawMapping(m, this.cfg, -this.bbox.x, -this.bbox.y);
      }
      cx.drawImage(this.mapCanvas, 0, 0);
    } else if (mode === 'plasma') {
      const pw = this.pc.width, ph = this.pc.height, d = this.pimg.data;
      for (let y = 0; y < ph; y++) for (let x = 0; x < pw; x++) {
        const u = x / pw * 6, v = y / ph * 6 * ph / pw * 1.6;
        const val = Math.sin(u + t) + Math.sin(v * 1.3 - t * 1.2) + Math.sin((u + v) * .7 + t * .8) + Math.sin(Math.hypot(u - 3, v - 2) * 1.5 - t * 1.6);
        const k = (val + 4) / 8;
        const i = (y * pw + x) * 4;
        // levendige LEDJOCKEY-kleuren: geel, magenta, cyaan, diepblauw
        const a = k * TAU * 1.4 + t * .5;
        const s1 = .5 + .5 * Math.sin(a), s2 = .5 + .5 * Math.sin(a + 2.2), s3 = .5 + .5 * Math.sin(a + 4.1);
        const yel = Math.pow(s1, 3);
        d[i] = Math.min(255, 233 * yel + 255 * Math.pow(s3, 4) + 40);
        d[i + 1] = Math.min(255, 180 * yel + 200 * Math.pow(s2, 5));
        d[i + 2] = Math.min(255, 255 * Math.pow(s2, 2) * .9 + 120 * Math.pow(s3, 4));
        d[i + 3] = 255;
      }
      this.pcx.putImageData(this.pimg, 0, 0);
      cx.imageSmoothingEnabled = true;
      cx.drawImage(this.pc, 0, 0, W, H);
    } else if (mode === 'sweep') {
      cx.fillStyle = '#000'; cx.fillRect(0, 0, W, H);
      const bw = Math.max(W, H) * .12;
      cx.translate(W / 2, H / 2); cx.rotate(-.5);
      const L = Math.hypot(W, H);
      const off = (t * bw * 2.2) % (bw * 2);
      for (let x = -L - bw * 2; x < L; x += bw * 2) {
        const g = cx.createLinearGradient(x + off, 0, x + off + bw, 0);
        g.addColorStop(0, 'rgba(233,180,0,0)'); g.addColorStop(.8, YEL); g.addColorStop(1, '#fff6c8');
        cx.fillStyle = g; cx.fillRect(x + off, -L, bw, L * 2);
      }
      cx.setTransform(1, 0, 0, 1, 0, 0);
      const sy = ((t * .5) % 1) * H;
      cx.fillStyle = 'rgba(255,255,255,.8)'; cx.fillRect(0, sy, W, Math.max(2, H * .01));
    } else if (mode === 'bars') {
      const cols = ['#ffffff', '#E9B400', '#00e5ff', '#1fff5a', '#ff2bd6', '#ff2b2b', '#2b5bff', '#000000'];
      const bw = W / cols.length;
      const off = (t * bw * .6) % W;
      const shift = Math.floor(off / bw), frac = off % bw, n = cols.length;
      for (let k = -1; k <= n; k++) { cx.fillStyle = cols[(((k - shift) % n) + n) % n]; cx.fillRect(Math.floor(k * bw + frac), 0, Math.ceil(bw) + 1, H * .75); }
      const g = cx.createLinearGradient(0, 0, W, 0); g.addColorStop(0, '#000'); g.addColorStop(1, '#fff');
      cx.fillStyle = g; cx.fillRect(0, H * .75, W, H * .25);
    } else if (mode === 'logo') {
      cx.fillStyle = '#000'; cx.fillRect(0, 0, W, H);
      // printplaatsporen
      cx.strokeStyle = 'rgba(233,180,0,.35)'; cx.lineWidth = Math.max(1, H * .006);
      const rnd = mulberry32(7);
      for (let k = 0; k < 26; k++) {
        const y0 = rnd() * H, x0 = rnd() * W * .2;
        cx.beginPath(); cx.moveTo(x0, y0); const x1 = x0 + W * (.2 + rnd() * .3); cx.lineTo(x1, y0); cx.lineTo(x1 + H * .1, y0 + (rnd() < .5 ? -1 : 1) * H * .1); cx.lineTo(W, y0 + (rnd() < .5 ? -1 : 1) * H * .1); cx.stroke();
        const pp = ((t * .3 + k * .13) % 1);
        cx.fillStyle = YEL; cx.beginPath(); cx.arc(x0 + (W - x0) * pp, y0, Math.max(1.5, H * .01), 0, TAU); cx.fill();
      }
      const L = this.logoImg && this.logoImg.complete && this.logoImg.naturalWidth ? this.logoImg : null;
      if (L) {
        // eigen logo met lichtsweep
        const pulse = 1 + Math.sin(t * 4) * .02;
        const r = Math.min(W * .72 / L.naturalWidth, H * .62 / L.naturalHeight) * pulse;
        const lw = Math.max(1, Math.round(L.naturalWidth * r)), lh = Math.max(1, Math.round(L.naturalHeight * r));
        if (!this.lc) { this.lc = document.createElement('canvas'); this.lcx = this.lc.getContext('2d'); }
        if (this.lc.width !== lw || this.lc.height !== lh) { this.lc.width = lw; this.lc.height = lh; }
        const lx = this.lcx;
        lx.globalCompositeOperation = 'source-over'; lx.clearRect(0, 0, lw, lh); lx.drawImage(L, 0, 0, lw, lh);
        const sx = ((t * .4) % 1.4 - .2) * lw;
        const g = lx.createLinearGradient(sx - lw * .12, 0, sx + lw * .12, 0);
        g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(.5, 'rgba(255,255,255,.6)'); g.addColorStop(1, 'rgba(255,255,255,0)');
        lx.globalCompositeOperation = 'source-atop'; lx.fillStyle = g; lx.fillRect(0, 0, lw, lh);
        cx.drawImage(this.lc, (W - lw) / 2, (H - lh) / 2);
        drawWatermark(cx, W, H, Math.round(clamp(H * .035, 9, 40)));
      } else {
        const s = Math.min(W / 6.5, H * .45) * (1 + Math.sin(t * 4) * .03);
        cx.font = `${s}px ${FONT_IMPACT}`; cx.textAlign = 'center'; cx.textBaseline = 'middle';
        const sx = ((t * .4) % 1.4 - .2) * W;
        const g = cx.createLinearGradient(sx - W * .08, 0, sx + W * .08, 0);
        g.addColorStop(0, YEL); g.addColorStop(.5, '#fff8d8'); g.addColorStop(1, YEL);
        cx.fillStyle = g; cx.fillText('LEDDOKTER', W / 2, H / 2);
      }
    } else {
      cx.fillStyle = '#000'; cx.fillRect(0, 0, W, H);
    }
    cx.restore();
  }


  // ---------- tekenen
  offSprite(w, h) {
    const key = w + 'x' + h;
    let c = this.offCache.get(key);
    if (c) return c;
    c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h));
    const x = c.getContext('2d');
    // metalen behuizing met diepte
    const bg = x.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0, '#1a1b20'); bg.addColorStop(.5, '#0c0c0f'); bg.addColorStop(1, '#060608');
    x.fillStyle = bg; x.fillRect(0, 0, w, h);
    // ledjes-textuur (kleine SMD's met een glimpje)
    const pitch = Math.max(3, Math.min(w, h) / 24);
    for (let yy = pitch / 2; yy < h; yy += pitch) for (let xx = pitch / 2; xx < w; xx += pitch) {
      x.fillStyle = '#16161b'; x.fillRect(xx - pitch * .22, yy - pitch * .22, pitch * .44, pitch * .44);
      x.fillStyle = '#2a2a31'; x.fillRect(xx - pitch * .12, yy - pitch * .12, pitch * .16, pitch * .16);
    }
    // modules met schaduwnaden
    const mx = w >= h * 1.5 ? 4 : 2, my = h >= w * 1.5 ? 4 : 2;
    const lw = Math.max(1, Math.min(w, h) * .014);
    for (let k = 1; k < mx; k++) { x.fillStyle = '#000'; x.fillRect(k * w / mx - lw, 0, lw * 2, h); x.fillStyle = 'rgba(255,255,255,.06)'; x.fillRect(k * w / mx + lw, 0, lw * .6, h); }
    for (let k = 1; k < my; k++) { x.fillStyle = '#000'; x.fillRect(0, k * h / my - lw, w, lw * 2); x.fillStyle = 'rgba(255,255,255,.06)'; x.fillRect(0, k * h / my + lw, w, lw * .6); }
    // afgeschuinde rand: licht boven/links, donker onder/rechts
    const b = Math.max(1.5, Math.min(w, h) * .03);
    x.fillStyle = 'rgba(255,255,255,.16)'; x.fillRect(0, 0, w, b * .6); x.fillRect(0, 0, b * .6, h);
    x.fillStyle = 'rgba(0,0,0,.7)'; x.fillRect(0, h - b * .7, w, b * .7); x.fillRect(w - b * .7, 0, b * .7, h);
    x.strokeStyle = '#3a3b43'; x.lineWidth = Math.max(1, b * .4); x.strokeRect(b * .8, b * .8, w - b * 1.6, h - b * 1.6);
    // hoeklocks met bout
    const m = Math.min(w, h) * .08;
    for (const [lx, ly] of [[0, 0], [w - m, 0], [0, h - m], [w - m, h - m]]) {
      const lg = x.createLinearGradient(lx, ly, lx + m, ly + m); lg.addColorStop(0, '#6a6c76'); lg.addColorStop(1, '#2c2d33');
      x.fillStyle = lg; x.fillRect(lx, ly, m, m);
      x.fillStyle = '#15161a'; x.beginPath(); x.arc(lx + m / 2, ly + m / 2, m * .22, 0, TAU); x.fill();
    }
    // spiegeling over het masker
    const sg = x.createLinearGradient(0, 0, w * .6, h);
    sg.addColorStop(0, 'rgba(255,255,255,.07)'); sg.addColorStop(.4, 'rgba(255,255,255,0)');
    x.fillStyle = sg; x.fillRect(0, 0, w, h);
    this.offCache.set(key, c);
    return c;
  }

  drawCabOff(ctx, x, y, w, h, rot = 0, squash = 0) {
    ctx.save();
    ctx.translate(x + w / 2, y + h);
    ctx.rotate(rot);
    ctx.scale(1 + squash * .08, 1 - squash * .08);
    ctx.drawImage(this.offSprite(w, h), -w / 2, -h, w, h);
    if (false) {
      ctx.fillStyle = (Math.floor(this.time * 3) % 2) ? '#1fff5a' : '#0a5a20';
      const s = Math.max(2, Math.min(w, h) * .03);
      ctx.fillRect(w / 2 - s * 3, -s * 3, s, s);
    }
    ctx.restore();
  }


  draw(ctx) {
    const { outW, outH } = this.cfg;
    const d = this.doc, hp = this.helper;
    ctx.save();
    if (this.o.bg) { ctx.fillStyle = this.o.bg; ctx.fillRect(0, 0, outW, outH); }
    if (this.shake > .3) ctx.translate((Math.random() - .5) * this.shake, (Math.random() - .5) * this.shake);
    const anyOn = this.cabs.some(c => this.isOn(c));
    if (anyOn) this.renderContent();

    for (const c of this.cabs) {
      if (c.state === 'absent' || c.state === 'carried' || c.state === 'handoff' || c.state === 'placing') {
        if (this.o.ghost) {
          ctx.strokeStyle = 'rgba(233,180,0,.18)'; ctx.lineWidth = 1;
          const dsh = Math.max(2, Math.min(c.w, c.h) * .06);
          ctx.setLineDash([dsh, dsh]); ctx.strokeRect(c.x + .5, c.y + .5, c.w - 1, c.h - 1); ctx.setLineDash([]);
        }
        continue;
      }
      if (c.state === 'placed') this.drawCabOff(ctx, c.x, c.y, c.w, c.h, 0, c.land);
      else if (c.state === 'booting') {
        const bt = c.boot.t;
        if (bt < 0) this.drawCabOff(ctx, c.x, c.y, c.w, c.h);
        else if (bt < .1) { ctx.fillStyle = '#fff'; ctx.fillRect(c.x, c.y, c.w, c.h); }
        else if (bt < .4) {
          const nx = Math.max(2, Math.round(c.w / Math.min(c.w, c.h) * 4)), ny = Math.max(2, Math.round(c.h / Math.min(c.w, c.h) * 4));
          for (let yy = 0; yy < ny; yy++) for (let xx = 0; xx < nx; xx++) {
            ctx.fillStyle = `hsl(${Math.random() * 360},100%,${35 + Math.random() * 30}%)`;
            ctx.fillRect(c.x + xx * c.w / nx, c.y + yy * c.h / ny, Math.ceil(c.w / nx), Math.ceil(c.h / ny));
          }
        } else this.drawCabContent(ctx, c, (bt - .4) / .3);
      } else if (c.state === 'on') this.drawCabContent(ctx, c, 1);
      if (c.broken || c.splats.length) this.drawDamage(ctx, c);
    }
    if (this.o.ledLook && anyOn) this.drawLedLook(ctx);

    if (this.ladder) this.drawLadder(ctx, this.ladder);

    // tegels onderweg
    for (const c of this.cabs) {
      if (c.state === 'placing') {
        const p = easeInOut(clamp(c.place.t / c.place.dur, 0, 1));
        this.drawCabOff(ctx, lerp(c.place.sx, c.x, p), lerp(c.place.sy, c.y, p) - Math.sin(p * Math.PI) * Math.min(c.h, this.docH) * .15, c.w, c.h);
      }
    }
    const actors = [hp, d];
    for (const a of actors) {
      if (!this.onScreen(a) && !(a.x > -this.docH && a.x < outW + this.docH)) continue;
      const carryingCab = typeof a.carry === 'number';
      let pose = a.pose;
      if (a.carry === 'ladder') pose = 'carryLadder';
      else if (carryingCab) pose = a.climbing ? 'carry' : (a.pose === 'throw' ? 'throw' : 'carry');
      else if (!pose && a.climbing) pose = 'climb';
      else if (!pose && a.moving) pose = 'walk';
      const st = { x: a.x, y: a.y, h: this.docH, facing: a.facing, pose, poseT: a.poseT, walk: a.walk, t: a.t, mood: a.mood, talk: a.talk, blink: a.blink, tool: a.tool, moving: a.moving && !a.climbing, climbing: a.climbing || a.onLadder, variant: a.variant };
      if (a.carry === 'ladder') this.drawLadderCarried(ctx, a);
      a.hand = drawDoc(ctx, st);
      if (carryingCab) {
        const c = this.cabs[a.carry];
        const bob = a.moving ? -Math.abs(Math.sin(a.walk)) * this.docH * .018 : 0;
        this.drawCabOff(ctx, a.x - c.w / 2, a.y - this.docH * 1.0 - c.h + bob, c.w, c.h);
      }
    }
    for (const c of this.cabs) if (c.state === 'handoff') {
      const p = easeInOut(clamp(c.hand.t / c.hand.dur, 0, 1));
      const ex = d.x - c.w / 2, ey = d.y - this.docH * 1.0 - c.h;
      this.drawCabOff(ctx, lerp(c.hand.sx, ex, p), lerp(c.hand.sy, ey, p) - Math.sin(p * Math.PI) * this.docH * .2, c.w, c.h);
    }

    for (const p of this.projectiles) {
      const t = clamp(p.t, 0, 1);
      const x = lerp(p.sx, p.tx, t), y = lerp(p.sy, p.ty, t) - Math.sin(t * Math.PI) * p.arc;
      const s = p.size * lerp(1.7, 1, t);
      ctx.save(); ctx.translate(x, y); ctx.rotate(p.spin * t);
      ctx.font = `${s}px ${FONT_EMOJI}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(p.ch, 0, 0);
      ctx.restore();
    }
    for (const p of this.particles) this.drawParticle(ctx, p);

    // Tekstwolken: eerst voor iedereen de plek bepalen, dan overlap wegwerken, dan pas tekenen.
    const wolken = [];
    for (const a of actors) {
      if (!a.speech || !this.onScreen(a)) continue;
      const sp = a.speech;
      const pop = sp.t < .15 ? easeOutBack(sp.t / .15) : 1;
      const al = sp.t > sp.dur - .25 ? clamp((sp.dur - sp.t) / .25, 0, 1) : 1;
      let size = this.o.mini ? clamp(this.docH * .1, 11, outH * .045) : clamp(this.docH * .17, 12, outH * .06);
      const extra = typeof a.carry === 'number' ? this.cabs[a.carry].h : 0;
      const ax = a.x, ay = a.y - this.docH * 1.0 - extra;
      const w = { a, sp, al, pop, size, tx: ax, ty: ay, tailX: ax, B: [0, 0, outW, outH], strict: false };
      wolken.push(w);
      if (this.o.mini) continue;
      // op een echte ledwall is zwart = geen beeld: de wolk moet binnen een LED-vlak vallen
      const bb = bubbleBox(ctx, sp.text, size, sp.angry);
      const R = this.bubbleRegion(ax, ay, bb);
      if (R) {
        const f = Math.min(1, (R[2] - R[0] - 6) / bb.ew, (R[3] - R[1] - 6) / bb.eh);
        if (f < 1) size = Math.max(8, size * f * .97);
        const k = size / clamp(this.docH * .17, 12, outH * .06);
        const ew = bb.ew * k, eh = bb.eh * k, bh = bb.bh * k;
        let tx = ax, ty = ay;
        // geen ruimte boven het hoofd binnen dit vlak? dan naast het poppetje
        const headTop = a.y - this.docH * 1.02;
        if (headTop - eh < R[1] && a.x > R[0] - this.docH && a.x < R[2] + this.docH) {
          const side = a.x + this.docH * .3 + ew <= R[2] ? 1 : (a.x - this.docH * .3 - ew >= R[0] ? -1 : (a.facing || 1));
          tx = a.x + side * (this.docH * .32 + ew / 2);
          ty = (R[1] + R[3]) / 2 + bh / 2 + size * .9;
        }
        w.size = size; w.tx = w.tailX = tx; w.ty = ty; w.B = R; w.strict = true;
      }
    }
    // actors = [assistent, dokter]: praten ze tegelijk, dan wijkt de wolk van de assistent uit
    if (wolken.length === 2) this.ontwijk(ctx, wolken[0], wolken[1]);
    for (let i = wolken.length - 1; i >= 0; i--) {
      const w = wolken[i];
      drawBubble(ctx, w.tx, w.ty, w.sp.text, w.size, w.sp.angry, w.al, w.pop, w.B, w.strict, w.tailX);
    }
    ctx.restore();
  }

  // Het vlak dat een tekstwolk inneemt, zoals drawBubble hem neerzet (inclusief punten en staartje).
  wolkVlak(ctx, w) {
    const { bw, bh, ew, eh } = bubbleBox(ctx, w.sp.text, w.size, w.sp.angry), B = w.B, s = w.size;
    let cx, cy;
    if (w.strict) {
      const offY = w.sp.angry ? 0 : -s * .35;
      cx = ew >= B[2] - B[0] ? (B[0] + B[2]) / 2 : clamp(w.tx, B[0] + ew / 2, B[2] - ew / 2);
      cy = eh >= B[3] - B[1] ? (B[1] + B[3]) / 2 + offY : clamp(w.ty - s * .9 - bh / 2, B[1] + eh / 2 + offY, B[3] - eh / 2 + offY);
    } else {
      cx = clamp(w.tx - bw / 2, B[0] + 4, B[2] - bw - 4) + bw / 2;
      cy = Math.max(w.ty - bh - s * .9, B[1] + 4) + bh / 2;
    }
    const t = w.sp.angry ? cy - eh / 2 : cy - bh / 2 - 2;
    return { l: cx - ew / 2, r: cx + ew / 2, t, b: t + eh };
  }

  // Twee wolken die elkaar raken uit elkaar zetten, zo dat elke wolk aan de kant van zijn eigen
  // spreker blijft: eerst de ene opzij, anders de andere opzij, anders boven elkaar; past dat
  // nergens, dan hetzelfde met kleinere letters.
  ontwijk(ctx, w, vast) {
    const raakt = (p, q, g) => p.l < q.r + g && p.r > q.l - g && p.t < q.b + g && p.b > q.t - g;
    if (!raakt(this.wolkVlak(ctx, w), this.wolkVlak(ctx, vast), 0)) return;
    // wolk m verplaatsen ten opzichte van de stilstaande wolk o; lukt het niet, dan terugzetten
    const probeer = (m, o, hoe, f) => {
      const oud = [m.tx, m.ty, m.size, m.tailX], v = this.wolkVlak(ctx, o);
      const size = Math.max(8, m.size * f), bb = bubbleBox(ctx, m.sp.text, size, m.sp.angry), gap = size * .35;
      if (hoe === 'boven') m.ty = m.sp.angry ? v.t - gap + size * .9 + bb.bh / 2 - bb.eh / 2 : v.t - gap + size * .15 - 2;
      else m.tx = hoe < 0 ? v.l - gap - bb.ew / 2 : v.r + gap + bb.ew / 2;
      m.size = size; m.tailX = m.a.x;
      if (!raakt(this.wolkVlak(ctx, m), v, size * .15)) return true;
      [m.tx, m.ty, m.size, m.tailX] = oud; return false;
    };
    const kant = w.a.x <= vast.a.x ? -1 : 1;
    for (const f of [1, .8, .62]) {
      if (probeer(w, vast, kant, f) || probeer(vast, w, -kant, f) || probeer(w, vast, 'boven', f) || probeer(vast, w, 'boven', f)) return;
    }
  }

  drawCabContent(ctx, c, alpha) {
    const sx = (c.x - this.bbox.x) * this.ccScaleX, sy = (c.y - this.bbox.y) * this.ccScaleY;
    const b = c.broken;
    ctx.save();
    ctx.beginPath(); ctx.rect(c.x, c.y, c.w, c.h); ctx.clip();
    ctx.globalAlpha = clamp(alpha, 0, 1);
    if (b && b.type === 'bier' && b.clean < 1) {
      const n = 6;
      for (let k = 0; k < n; k++) {
        const off = (Math.random() - .5) * c.w * .15 * (1 - b.clean);
        ctx.drawImage(this.cc, sx, sy + k * c.h / n * this.ccScaleY, c.w * this.ccScaleX, c.h / n * this.ccScaleY, c.x + off, c.y + k * c.h / n, c.w, c.h / n + 1);
      }
      ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = 'rgba(255,170,40,.6)'; ctx.fillRect(c.x, c.y, c.w, c.h);
      ctx.globalCompositeOperation = 'source-over';
    } else {
      ctx.drawImage(this.cc, sx, sy, c.w * this.ccScaleX, c.h * this.ccScaleY, c.x, c.y, c.w, c.h);
    }
    if (b) {
      const k = 1 - b.clean;
      if (b.type === 'vuur') { ctx.fillStyle = `rgba(0,0,0,${.75 * b.fire})`; ctx.fillRect(c.x, c.y, c.w, c.h); if (Math.random() < .3) { ctx.fillStyle = `rgba(255,120,0,${.25 * b.fire})`; ctx.fillRect(c.x, c.y, c.w, c.h); } }
      if (b.type === 'bliksem' && k > 0) {
        ctx.fillStyle = Math.random() < .2 ? 'rgba(160,210,255,.4)' : 'rgba(0,0,0,.95)'; ctx.fillRect(c.x, c.y, c.w, c.h);
        ctx.fillStyle = '#fff';
        const rr = mulberry32(c.i * 31 + 7); for (let i = 0; i < 40; i++) ctx.fillRect(c.x + rr() * c.w, c.y + rr() * c.h, Math.max(1, c.w / 64), Math.max(1, c.w / 64));
        this.drawArc(ctx, c);
      }
      if (b.type === 'steen' && k > 0) {
        const s = c.splats[c.splats.length - 1];
        if (s) {
          const qx = s.x < c.w / 2 ? c.x : c.x + c.w / 2, qy = s.y < c.h / 2 ? c.y : c.y + c.h / 2;
          ctx.fillStyle = 'rgba(0,0,0,.92)'; ctx.fillRect(qx, qy, c.w / 2, c.h / 2);
          if (Math.random() < .15) { ctx.fillStyle = 'rgba(255,0,180,.5)'; ctx.fillRect(qx, qy + Math.random() * c.h / 2, c.w / 2, c.h * .06); }
        }
      }
      if ((b.type === 'tomaat' || b.type === 'ei' || b.type === 'poep') && k > .3 && Math.random() < .05) { ctx.fillStyle = 'rgba(0,0,0,.6)'; ctx.fillRect(c.x, c.y, c.w, c.h); }
    }
    ctx.restore();
  }

  drawArc(ctx, c) {
    ctx.strokeStyle = 'rgba(170,220,255,.9)'; ctx.lineWidth = Math.max(1, c.w * .015);
    ctx.beginPath();
    let x = c.x + Math.random() * c.w, y = c.y;
    ctx.moveTo(x, y);
    while (y < c.y + c.h) { x += (Math.random() - .5) * c.w * .25; y += c.h * .12; ctx.lineTo(clamp(x, c.x, c.x + c.w), y); }
    ctx.stroke();
  }

  drawDamage(ctx, c) {
    const b = c.broken;
    const k = b ? 1 - b.clean : 0;
    if (k <= 0.01) return;
    ctx.save();
    ctx.beginPath(); ctx.rect(c.x, c.y, c.w, c.h); ctx.clip();
    for (const s of c.splats) {
      ctx.save();
      ctx.translate(c.x + s.x, c.y + s.y);
      ctx.globalAlpha = k;
      const [c1, c2] = SPLAT_COL[s.type] || SPLAT_COL.poep;
      if (s.type === 'steen') {
        ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = Math.max(1, s.R * .05);
        for (const seg of s.cracks) { ctx.beginPath(); ctx.moveTo(0, 0); for (const [x, y] of seg) ctx.lineTo(x, y); ctx.stroke(); }
        ctx.strokeStyle = 'rgba(0,0,0,.7)'; ctx.lineWidth = Math.max(1, s.R * .025);
        for (const seg of s.cracks) { ctx.beginPath(); ctx.moveTo(1, 1); for (const [x, y] of seg) ctx.lineTo(x + 1, y + 1); ctx.stroke(); }
        ctx.restore(); continue;
      }
      // druipers
      ctx.fillStyle = c1;
      for (const [dx, len, w, sp] of s.drips) {
        const L = Math.min(len, s.age * s.R * sp * 1.4);
        ctx.beginPath(); ctx.moveTo(dx - w, 0); ctx.lineTo(dx - w * .7, L); ctx.arc(dx, L, w * .9, Math.PI, 0, true); ctx.lineTo(dx + w, 0); ctx.fill();
      }
      ctx.rotate(s.rot);
      ctx.beginPath();
      s.pts.forEach((r, i) => { const a = i / s.pts.length * TAU; const x = Math.cos(a) * r, y = Math.sin(a) * r; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); });
      ctx.closePath(); ctx.fill();
      for (const [x, y, r] of s.drops) { ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); }
      if (s.type === 'ei') { ctx.fillStyle = '#ffb000'; ctx.beginPath(); ctx.arc(s.R * .1, -s.R * .1, s.R * .42, 0, TAU); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.6)'; ctx.beginPath(); ctx.arc(0, -s.R * .25, s.R * .12, 0, TAU); ctx.fill(); }
      else if (s.type === 'tomaat') { ctx.fillStyle = '#ffd36b'; for (let i = 0; i < 7; i++) { ctx.beginPath(); ctx.ellipse(Math.cos(i * 2.1) * s.R * .5, Math.sin(i * 2.1) * s.R * .5, s.R * .07, s.R * .045, i, 0, TAU); ctx.fill(); } ctx.fillStyle = '#3e9b2a'; ctx.beginPath(); ctx.arc(-s.R * .2, s.R * .1, s.R * .12, 0, TAU); ctx.fill(); }
      else if (s.type === 'bier') { ctx.fillStyle = c2; for (let i = 0; i < 8; i++) { ctx.beginPath(); ctx.arc(Math.cos(i) * s.R * .6, Math.sin(i * 1.7) * s.R * .4 - s.R * .3, s.R * (.15 + (i % 3) * .06), 0, TAU); ctx.fill(); } }
      else if (s.type === 'poep') {
        ctx.fillStyle = c2; ctx.beginPath(); ctx.arc(-s.R * .2, -s.R * .25, s.R * .3, 0, TAU); ctx.fill();
        ctx.rotate(-s.rot);
        ctx.font = `${s.R * 1.3}px ${FONT_EMOJI}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('💩', 0, Math.min(s.R * 1.5, s.age * s.R * .12));
      }
      else if (s.type === 'vuur' || s.type === 'bliksem') { const g = ctx.createRadialGradient(0, 0, 0, 0, 0, s.R * 1.5); g.addColorStop(0, c1); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, s.R * 1.5, 0, TAU); ctx.fill(); }
      ctx.restore();
    }
    ctx.restore();
  }


  // Kies het LED-vlak waar de tekstwolk in moet: bij een raster de hele wall, anders de beste tegel bij het poppetje.
  bubbleRegion(ax, ay, bb) {
    if (!this.cabs.length) return null;
    // alleen tegels die al branden geven beeld; zolang er niets brandt nemen we alle tegels
    const lit = this.cabs.filter(c => this.isOn(c));
    if (this.grid && (!lit.length || lit.length === this.cabs.length)) { const b = this.bbox; return [b.x, b.y, b.x + b.w, b.y + b.h]; }
    const pool = lit.length ? lit : this.cabs;
    let best = null, bs = -Infinity;
    for (const c of pool) {
      const dx = Math.max(c.x - ax, 0, ax - (c.x + c.w)), dy = Math.max(c.y - ay, 0, ay - (c.y + c.h));
      const dist = Math.hypot(dx, dy) / this.docH;               // in poppetje-lengtes
      const fit = Math.min(1, (c.w - 6) / bb.ew, (c.h - 6) / bb.eh); // hoe groot de tekst blijft
      const score = fit - dist * .35;
      if (score > bs) { bs = score; best = c; }
    }
    return best ? [best.x, best.y, best.x + best.w, best.y + best.h] : null;
  }

  drawLedLook(ctx) {
    const pitch = Math.max(2, Math.round(this.docH / 70));
    if (!this.ledPattern || this.ledPitch !== pitch) {
      const t = document.createElement('canvas'); t.width = t.height = pitch;
      const x = t.getContext('2d');
      x.fillStyle = 'rgba(0,0,0,.72)'; x.fillRect(0, 0, pitch, pitch);
      x.globalCompositeOperation = 'destination-out';
      x.beginPath(); x.arc(pitch / 2, pitch / 2, pitch * .36, 0, TAU); x.fill();
      this.ledPattern = ctx.createPattern(t, 'repeat'); this.ledPitch = pitch;
    }
    ctx.save(); ctx.fillStyle = this.ledPattern;
    for (const c of this.cabs) if (this.isOn(c)) ctx.fillRect(c.x, c.y, c.w, c.h);
    ctx.restore();
  }

  drawLadder(ctx, L) {
    const h = this.docH, w = h * .24;
    const bot = this.floorY, len = (bot - L.top) * L.a;
    const x0 = L.x - w / 2, x1 = L.x + w / 2, y0 = bot - len;
    ctx.save();
    ctx.globalAlpha = Math.min(1, L.a * 1.5);
    ctx.lineCap = 'round';
    const rail = (col, lw) => {
      ctx.strokeStyle = col; ctx.lineWidth = lw;
      ctx.beginPath(); ctx.moveTo(x0, bot); ctx.lineTo(x0 + w * .1, y0); ctx.moveTo(x1, bot); ctx.lineTo(x1 - w * .1, y0); ctx.stroke();
      const step = h * .12;
      ctx.beginPath(); for (let y = bot - step * .6; y > y0; y -= step) { const k = (bot - y) / Math.max(1, bot - y0) * w * .1; ctx.moveTo(x0 + k, y); ctx.lineTo(x1 - k, y); } ctx.stroke();
    };
    rail('#111', h * .032); rail('#c6cbd3', h * .018);
    ctx.fillStyle = YEL; ctx.fillRect(x0 - h * .02, bot - h * .03, w + h * .04, h * .03);
    ctx.restore();
  }

  drawLadderCarried(ctx, d) {
    const h = this.docH, len = h * 1.1;
    ctx.save();
    ctx.translate(d.x, d.y - h * .62);
    ctx.rotate(d.facing * -.12);
    ctx.strokeStyle = '#111'; ctx.lineWidth = h * .03; ctx.lineCap = 'round';
    const draw = (col, lw) => {
      ctx.strokeStyle = col; ctx.lineWidth = lw;
      ctx.beginPath(); ctx.moveTo(-len / 2, -h * .04); ctx.lineTo(len / 2, -h * .04); ctx.moveTo(-len / 2, h * .04); ctx.lineTo(len / 2, h * .04); ctx.stroke();
      ctx.beginPath(); for (let x = -len / 2 + h * .06; x < len / 2; x += h * .12) { ctx.moveTo(x, -h * .04); ctx.lineTo(x, h * .04); } ctx.stroke();
    };
    draw('#111', h * .03); draw('#c6cbd3', h * .016);
    ctx.restore();
  }


  drawParticle(ctx, p) {
    const a = clamp(p.life / p.max, 0, 1);
    ctx.globalAlpha = p.type === 'smoke' ? a * .5 : a;
    if (p.type === 'spark') {
      ctx.strokeStyle = p.color; ctx.lineWidth = p.size;
      ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - p.vx * .03, p.y - p.vy * .03); ctx.stroke();
    } else if (p.type === 'flame') {
      const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.size);
      g.addColorStop(0, '#fff2a0'); g.addColorStop(.4, '#ff8a1a'); g.addColorStop(1, 'rgba(255,40,0,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, TAU); ctx.fill();
    } else if (p.type === 'chunk') {
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.fillStyle = p.color; ctx.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * .66); ctx.restore();
    } else {
      ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, TAU); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  cabAt(x, y) { return this.cabs.find(c => x >= c.x && x < c.x + c.w && y >= c.y && y < c.y + c.h); }
}

