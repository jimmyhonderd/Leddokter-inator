import { readPngMeta } from './wall.js';
// Tegels herkennen in een mapping-PNG.
// Elke tegel heeft een eigen kleur (vaak een dambord in twee tinten van één kleur).
// We kleuren gebieden in op tint (hue), zodat aangrenzende tegels met een andere kleur los blijven.

function hsv(r, g, b) {
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
  let h = 0;
  if (d) {
    if (mx === r) h = ((g - b) / d) % 6;
    else if (mx === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h *= 60; if (h < 0) h += 360;
  }
  return [h, mx ? d / mx : 0, mx / 255];
}
const hueDiff = (a, b) => { const d = Math.abs(a - b) % 360; return d > 180 ? 360 - d : d; };

export function detectTiles(imgData, opts = {}) {
  const { width: W, height: H, data } = imgData;
  const N = W * H;
  const hue = new Float32Array(N);
  const ok = new Uint8Array(N);      // 1 = verzadigde (gekleurde) pixel
  for (let i = 0, p = 0; i < N; i++, p += 4) {
    if (data[p + 3] < 128) continue;
    const [h, s, v] = hsv(data[p], data[p + 1], data[p + 2]);
    if (s > .35 && v > .18) { ok[i] = 1; hue[i] = h; }
  }
  const label = new Int32Array(N);
  const stack = new Int32Array(N);
  const tiles = [];
  let id = 0;
  const NB = opts.neighborTol ?? 9, SB = opts.seedTol ?? 28;
  for (let start = 0; start < N; start++) {
    if (!ok[start] || label[start]) continue;
    id++;
    const sh = hue[start];
    let sp = 0; stack[sp++] = start; label[start] = id;
    let x0 = W, y0 = H, x1 = -1, y1 = -1, count = 0;
    while (sp) {
      const i = stack[--sp];
      const x = i % W, y = (i - x) / W;
      count++;
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      const h = hue[i];
      // 4-buren
      if (x > 0) { const j = i - 1; if (ok[j] && !label[j] && hueDiff(hue[j], h) < NB && hueDiff(hue[j], sh) < SB) { label[j] = id; stack[sp++] = j; } }
      if (x < W - 1) { const j = i + 1; if (ok[j] && !label[j] && hueDiff(hue[j], h) < NB && hueDiff(hue[j], sh) < SB) { label[j] = id; stack[sp++] = j; } }
      if (y > 0) { const j = i - W; if (ok[j] && !label[j] && hueDiff(hue[j], h) < NB && hueDiff(hue[j], sh) < SB) { label[j] = id; stack[sp++] = j; } }
      if (y < H - 1) { const j = i + W; if (ok[j] && !label[j] && hueDiff(hue[j], h) < NB && hueDiff(hue[j], sh) < SB) { label[j] = id; stack[sp++] = j; } }
    }
    const bw = x1 - x0 + 1, bh = y1 - y0 + 1;
    // ruis en kleine labels negeren; een tegel moet het grootste deel van zijn kader vullen
    if (bw >= 12 && bh >= 12 && count >= 300) tiles.push({ x: x0, y: y0, w: bw, h: bh, id, count });
  }
  // robuuste randen: kolommen/rijen met maar een paar pixels (hoekstipjes, labels, ruis) tellen niet mee
  for (const t of tiles) {
    const cols = new Uint32Array(t.w), rows = new Uint32Array(t.h);
    for (let y = 0; y < t.h; y++) { let o = (t.y + y) * W + t.x; for (let x = 0; x < t.w; x++, o++) if (label[o] === t.id) { cols[x]++; rows[y]++; } }
    const cm = Math.max(...cols), rm = Math.max(...rows);
    let a = 0, b = t.w - 1, c = 0, d = t.h - 1;
    while (a < b && cols[a] < cm * .3) a++;
    while (b > a && cols[b] < cm * .3) b--;
    while (c < d && rows[c] < rm * .3) c++;
    while (d > c && rows[d] < rm * .3) d--;
    t.x += a; t.y += c; t.w = b - a + 1; t.h = d - c + 1;
    t.fill = t.count / (t.w * t.h);
  }
  for (let k = tiles.length - 1; k >= 0; k--) { const t = tiles[k]; if (t.w < 12 || t.h < 12 || t.fill < .35) tiles.splice(k, 1); }
  // achtergrondkleur = meest voorkomende onverzadigde kleur langs de rand van het beeld
  const hist = new Map();
  const sample = (x, y) => { const i = y * W + x; if (ok[i]) return; const p = i * 4; const k = (data[p] >> 4) << 8 | (data[p + 1] >> 4) << 4 | (data[p + 2] >> 4); hist.set(k, (hist.get(k) || 0) + 1); };
  for (let x = 0; x < W; x += 2) { sample(x, 0); sample(x, H - 1); }
  for (let y = 0; y < H; y += 2) { sample(0, y); sample(W - 1, y); }
  let bgKey = 0, bgN = -1; for (const [k, n] of hist) if (n > bgN) { bgN = n; bgKey = k; }
  const bg = [((bgKey >> 8) & 15) * 16 + 8, ((bgKey >> 4) & 15) * 16 + 8, (bgKey & 15) * 16 + 8];
  // 1px-rand meetellen: alleen een onverzadigde lijn die NIET de achtergrondkleur heeft (bv. wit kader op zwart)
  const isLine = (x, y) => {
    if (x < 0 || y < 0 || x >= W || y >= H) return false;
    const i = y * W + x; if (ok[i]) return false;
    const p = i * 4;
    return Math.abs(data[p] - bg[0]) + Math.abs(data[p + 1] - bg[1]) + Math.abs(data[p + 2] - bg[2]) > 90;
  };
  const lineFrac = (xa, ya, xb, yb) => {
    let n = 0, t = 0;
    if (xa === xb) for (let y = ya; y <= yb; y++) { t++; if (isLine(xa, y)) n++; }
    else for (let x = xa; x <= xb; x++) { t++; if (isLine(x, ya)) n++; }
    return t ? n / t : 0;
  };
  const inOther = (t, x, y) => tiles.some(o => o !== t && x >= o.x && x < o.x + o.w && y >= o.y && y < o.y + o.h);
  for (const t of tiles) {
    if (opts.border === false) continue;
    const midY = t.y + (t.h >> 1), midX = t.x + (t.w >> 1);
    if (t.x > 0 && !inOther(t, t.x - 1, midY) && lineFrac(t.x - 1, t.y, t.x - 1, t.y + t.h - 1) > .8) { t.x--; t.w++; }
    if (t.y > 0 && !inOther(t, midX, t.y - 1) && lineFrac(t.x, t.y - 1, t.x + t.w - 1, t.y - 1) > .8) { t.y--; t.h++; }
    if (t.x + t.w < W && !inOther(t, t.x + t.w, midY) && lineFrac(t.x + t.w, t.y, t.x + t.w, t.y + t.h - 1) > .8) t.w++;
    if (t.y + t.h < H && !inOther(t, midX, t.y + t.h) && lineFrac(t.x, t.y + t.h, t.x + t.w - 1, t.y + t.h) > .8) t.h++;
  }
  // dubbele/overlappende vondsten samenvoegen (bv. één tegel met een verloop die in stukken viel)
  const merged = [];
  for (const t of tiles.sort((a, b) => b.w * b.h - a.w * a.h)) {
    const inside = merged.find(m => t.x >= m.x - 1 && t.y >= m.y - 1 && t.x + t.w <= m.x + m.w + 1 && t.y + t.h <= m.y + m.h + 1);
    if (!inside) merged.push(t);
  }
  // hoekstipjes (kleine vlekjes precies op de hoek van een grotere tegel) zijn geen tegels
  const big = merged.filter(t => Math.max(t.w, t.h) > 60);
  for (let k = merged.length - 1; k >= 0; k--) {
    const t = merged[k];
    if (Math.max(t.w, t.h) > 60) continue;
    const cx = t.x + t.w / 2, cy = t.y + t.h / 2, r = Math.max(t.w, t.h) / 2 + 3;
    const onCorner = big.some(o => [[o.x, o.y], [o.x + o.w, o.y], [o.x, o.y + o.h], [o.x + o.w, o.y + o.h]].some(([px, py]) => Math.abs(px - cx) <= r && Math.abs(py - cy) <= r));
    if (onCorner) merged.splice(k, 1);
  }
  // sorteren: boven naar beneden (in rijen), dan links naar rechts
  merged.sort((a, b) => (Math.abs(a.y - b.y) < Math.min(a.h, b.h) * .5 ? a.x - b.x : a.y - b.y));
  return merged.map((t, i) => ({ name: 'T' + (i + 1), x: t.x, y: t.y, w: t.w, h: t.h }));
}

export async function detectFromFile(file) {
  // eigen Leddokter-PNG? dan staat de exacte tegellijst in het bestand
  try {
    const meta = readPngMeta(await file.arrayBuffer());
    if (meta && Array.isArray(meta.tiles) && meta.tiles.length) return { tiles: meta.tiles, width: meta.outW, height: meta.outH, exact: true };
  } catch (e) {}
  return detectPixels(file);
}
function detectPixels(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight;
        const x = c.getContext('2d', { willReadFrequently: true });
        x.drawImage(img, 0, 0);
        const tiles = detectTiles(x.getImageData(0, 0, c.width, c.height));
        URL.revokeObjectURL(url);
        resolve({ tiles, width: c.width, height: c.height });
      } catch (e) { URL.revokeObjectURL(url); reject(e); }
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Kan de afbeelding niet lezen')); };
    img.src = url;
  });
}
