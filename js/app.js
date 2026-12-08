import { YEL, TAU, clamp, mulberry32, FONT_IMPACT } from './util.js';
import { initAudio, sfx, isMuted, setMuted } from './audio.js';
import { Wall, EMOJIS, ROUTES, drawMapping, drawMappingPNG, pngWithMeta, parseTiles, buildTiles } from './wall.js';
import { detectFromFile } from './detect.js';
import { MappingBuilder } from './builder.js';
import { Bottles } from './bottles.js';

const $ = id => document.getElementById(id);
const store = {
  get(k, d) { try { const v = localStorage.getItem('ldi_' + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('ldi_' + k, JSON.stringify(v)); } catch (e) {} }
};
function toast(t) { const el = $('toast'); el.textContent = t; el.classList.add('on'); clearTimeout(toast.h); toast.h = setTimeout(() => el.classList.remove('on'), 1800); }
document.addEventListener('pointerdown', () => initAudio(), { capture: true });

const params = new URLSearchParams(location.search);
const IS_WALL = params.has('wall');
const CHAN = 'leddokter-inator-wall';
const bc = 'BroadcastChannel' in window ? new BroadcastChannel(CHAN) : null;

const DEFAULT_CFG = { mode: 'grid', cols: 10, rows: 5, cw: 128, ch: 128, ox: 320, oy: 216, outW: 1920, outH: 1080, route: 'bl-h', list: [], listText: '' };
const DEFAULT_OPTS = { tempo: 1, ghost: true, ledLook: false, sound: true, content: 'auto', logo: null };

let active = null;
const hooks = {};
function show(id) {
  document.querySelectorAll('.screen').forEach(s => s.classList.toggle('on', s.id === id));
  active = id;
  if (id === 'home') hooks.home();
  if (id === 'game') requestAnimationFrame(() => puzzle.fit());
  if (id !== 'game') clearInterval(gTimer);
  if (id === 'wallctl') hooks.ctl();
}
function syncSoundBtns() { const t = isMuted() ? '🔇' : '🔊'; ['bSound', 'gSound'].forEach(id => $(id) && ($(id).textContent = t)); }

// =====================================================================
// WALL-OUTPUT (apart venster op het externe scherm)
// =====================================================================
if (IS_WALL) {
  document.title = 'Leddokter-inator · WALL';
  const cv = $('wo'), ctx = cv.getContext('2d');
  const cfg = Object.assign({}, DEFAULT_CFG, store.get('wallcfg', {}));
  const opts = Object.assign({}, DEFAULT_OPTS, store.get('wallopts', {}));
  const wall = new Wall({ ghost: opts.ghost, ledLook: opts.ledLook, tempo: opts.tempo || 1, sound: opts.sound });
  const applyCfg = c => {
    Object.assign(cfg, c);
    wall.setConfig(cfg);
    cv.width = cfg.outW; cv.height = cfg.outH;
    fit();
  };
  const fit = () => {
    const sw = innerWidth, sh = innerHeight, a = cfg.outW / cfg.outH;
    let w = sw, h = sw / a; if (h > sh) { h = sh; w = sh * a; }
    cv.style.width = w + 'px'; cv.style.height = h + 'px';
  };
  addEventListener('resize', fit);
  applyCfg(cfg);
  wall.setContent(opts.content); wall.setLogo(opts.logo || null);
  const applyOpts = o => { Object.assign(opts, o); wall.o.ghost = opts.ghost; wall.o.ledLook = opts.ledLook; wall.setLogo(opts.logo || null); wall.o.tempo = opts.tempo || 1; wall.o.sound = opts.sound; wall.setContent(opts.content); };
  const handle = m => {
    if (m.t === 'cfg') { applyCfg(m.cfg); if (m.opts) applyOpts(m.opts); }
    else if (m.t === 'opts') applyOpts(m.opts);
    else if (m.t === 'build') wall.build();
    else if (m.t === 'done') wall.completeNow();
    else if (m.t === 'reset') wall.reset();
    else if (m.t === 'fire') wall.fire(m.type, m.idx, m.seed);
    else if (m.t === 'content') { opts.content = m.mode; wall.setContent(m.mode); }
  };
  if (bc) { bc.onmessage = e => handle(e.data); bc.postMessage({ t: 'hello' }); }
  const hint = $('woHint'), keys = $('woKeys');
  const goFull = () => { initAudio(); document.documentElement.requestFullscreen?.().catch(() => {}); hint.style.display = 'none'; };
  hint.addEventListener('click', goFull);
  const modes = ['auto', 'plasma', 'logo', 'sweep', 'bars', 'mapping', 'black'];
  addEventListener('keydown', e => {
    initAudio();
    const k = e.key.toLowerCase();
    if (k === 'f') { if (document.fullscreenElement) document.exitFullscreen(); else goFull(); }
    else if (k === 'b') wall.build();
    else if (k === 'r') wall.reset();
    else if (k === 'd') wall.completeNow();
    else if (k === 'm') { opts.content = opts.content === 'mapping' ? 'auto' : 'mapping'; wall.setContent(opts.content); }
    else if (k === 'c') { const i = (modes.indexOf(opts.content) + 1) % modes.length; opts.content = modes[i]; wall.setContent(opts.content); }
    else if (k === 'h') keys.style.display = keys.style.display === 'none' ? '' : 'none';
    else if (k >= '1' && k <= '7') wall.fire(EMOJIS[+k - 1].id);
    else if (k === 'escape') hint.style.display = 'none';
  });
  document.addEventListener('fullscreenchange', () => { keys.style.display = document.fullscreenElement ? 'none' : ''; fit(); });
  // klik op de wall zelf = gooien met poep
  cv.addEventListener('click', e => {
    const r = cv.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width * cfg.outW, y = (e.clientY - r.top) / r.height * cfg.outH;
    const c = wall.cabAt(x, y); wall.fire('poep', c ? c.i : -1);
  });
  document.querySelectorAll('.screen').forEach(s => s.classList.toggle('on', s.id === 'wallout'));
  if (params.has('spout')) { hint.style.display = 'none'; keys.style.display = 'none'; document.body.style.cursor = 'none'; initAudio(); }
  let last = performance.now();
  const loop = now => {
    const dt = (now - last) / 1000; last = now;
    wall.update(dt); wall.draw(ctx);
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}

// =====================================================================
// HOOFD-APP (telefoon + laptop)
// =====================================================================
let puzzle, gT0 = 0, gTimer = 0, homeWall, homeCv, homeCtx, ctlWall, pvCtx;
let level = store.get('level', 1);
let maxLevel = store.get('max', 1);
const WALL_C = 8, WALL_R = 4;

if (!IS_WALL) {
  // ---------- puzzel
  const fmt = ms => { const t = Math.floor(ms / 1000); return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'); };
  const tick = () => { if (!puzzle.over) $('gTime').textContent = fmt(performance.now() - gT0); };
  puzzle = new Bottles($('bottles'), {
    onChange(p) {
      $('gLvl').textContent = p.cur;
      $('gMoves').textContent = p.moves + (p.moves === 1 ? ' zet' : ' zetten');
      $('gUndo').disabled = !p.hist.length;
    },
    onWin(p) {
      clearInterval(gTimer);
      const ms = performance.now() - gT0; $('gTime').textContent = fmt(ms);
      const best = store.get('best', {}); const b = best[p.cur]; let bestTxt;
      if (!b || ms < b) { best[p.cur] = ms; store.set('best', best); bestTxt = b ? 'NIEUW RECORD' : 'LEVEL ' + p.cur + ' GEFIXT'; } else bestTxt = 'BESTE ' + fmt(b);
      const earnedBefore = Math.min(WALL_C * WALL_R, level - 1);
      if (p.cur >= level) { level = p.cur + 1; store.set('level', level); }
      maxLevel = Math.max(maxLevel, level); store.set('max', maxLevel);
      const earned = Math.min(WALL_C * WALL_R, level - 1);
      $('wTtl').textContent = ['GEREPAREERD', 'STRAK GEMAPT', 'GEEN DODE PIXEL', 'LED-GENIE', 'KABELS OPGEROLD'][p.cur % 5];
      $('wTime').textContent = fmt(ms);
      $('wBest').textContent = bestTxt + ' · ' + p.moves + ' ZETTEN';
      $('wMsg').textContent = earned > earnedBefore
        ? `Cabinet ${earned} van ${WALL_C * WALL_R} staat klaar voor je ledwall.` + (earned === WALL_C * WALL_R ? ' JE WALL IS COMPLEET!' : '')
        : 'Opgelost. Op naar de volgende.';
      setTimeout(() => $('ovWin').classList.add('on'), 600);
    }
  });
  window.__bt = puzzle;
  function startLevel(L) {
    $('ovWin').classList.remove('on'); show('game'); puzzle.start(L);
    gT0 = performance.now(); clearInterval(gTimer); gTimer = setInterval(tick, 250); tick();
  }
  addEventListener('resize', () => { if (active === 'game') puzzle.fit(); if (active === 'home') sizeHome(); if (active === 'wallctl') sizePv(); });

  $('bPlay').onclick = () => { initAudio(); startLevel(level); };
  $('gHome').onclick = () => { clearInterval(gTimer); show('home'); };
  $('pResume').onclick = () => $('ovMenu').classList.remove('on');
  $('pHome').onclick = () => { $('ovMenu').classList.remove('on'); show('home'); };
  $('pLevels').onclick = () => { $('ovMenu').classList.remove('on'); openLevels(); };
  $('gUndo').onclick = () => puzzle.undo();
  $('gRestart').onclick = () => startLevel(puzzle.cur);
  $('wNext').onclick = () => startLevel(puzzle.cur + 1);
  $('wHome').onclick = () => { $('ovWin').classList.remove('on'); show('home'); };
  $('bHelp').onclick = () => $('ovHelp').classList.add('on');
  $('hClose').onclick = () => $('ovHelp').classList.remove('on');
  $('lvClose').onclick = () => $('ovLevels').classList.remove('on');
  const toggleSound = () => { initAudio(); setMuted(!isMuted()); syncSoundBtns(); };
  $('bSound').onclick = toggleSound;
  syncSoundBtns();
  $('bWall').onclick = () => show('wallctl');

  function openLevels() {
    const g = $('lvGrid'); g.innerHTML = '';
    const top = Math.max(maxLevel, 1);
    for (let i = 1; i <= Math.max(top, 10); i++) {
      const b = document.createElement('button');
      b.className = 'ib'; b.style.width = '100%'; b.textContent = i;
      b.style.fontFamily = 'Anton,Impact,sans-serif'; b.style.fontSize = '18px';
      if (i > top) { b.disabled = true; } else if (i === top) b.style.borderColor = YEL;
      b.onclick = () => { $('ovLevels').classList.remove('on'); startLevel(i); };
      g.appendChild(b);
    }
    $('ovLevels').classList.add('on');
  }

  // ---------- home: mini-ledwall op een podium
  homeCv = $('stage'); homeCtx = homeCv.getContext('2d');
  homeWall = new Wall({ mini: true, docStays: true, cabling: false, bg: null, ghost: true });
  let selEmo = 'poep';
  const tray = $('homeTray');
  EMOJIS.forEach(e => {
    const b = document.createElement('button'); b.className = 'emo' + (e.id === selEmo ? ' sel' : ''); b.textContent = e.ch; b.title = e.label;
    b.onclick = () => {
      initAudio();
      if (selEmo === e.id) { if (!homeWall.fire(e.id)) toast('EERST EEN CABINET VERDIENEN!'); }
      selEmo = e.id; tray.querySelectorAll('.emo').forEach(x => x.classList.toggle('sel', x === b));
    };
    tray.appendChild(b);
  });
  homeCv.addEventListener('pointerdown', e => {
    const r = homeCv.getBoundingClientRect();
    const x = e.clientX - r.left, y = e.clientY - r.top;
    const c = homeWall.cabAt(x, y);
    if (!homeWall.fire(selEmo, c && homeWall.isOn(c) ? c.i : -1)) toast('EERST EEN LEVEL HALEN!');
  });

  function sizeHome() {
    const dpr = Math.min(devicePixelRatio || 1, 2.5);
    const W = homeCv.clientWidth, H = homeCv.clientHeight;
    if (!W || !H) return;
    homeCv.width = Math.round(W * dpr); homeCv.height = Math.round(H * dpr);
    homeCv._dpr = dpr;
    const cw = Math.floor(Math.min(W * (W < 600 ? .9 : .74) / WALL_C, H * .56 / WALL_R));
    const floor = Math.round(Math.min(H * .8, (H + cw * WALL_R) / 2 + cw * .9));
    homeWall.setConfig({ mode: 'grid', cols: WALL_C, rows: WALL_R, cw, ch: cw, ox: Math.round((W - cw * WALL_C) / 2), oy: floor - cw * WALL_R, outW: W, outH: H, route: 'bl-h' });
    homeWall.doc.y = homeWall.floorY;
    homeStage = null;
  }
  let homeStage = null;
  function enterHome() {
    $('homeLvl').textContent = level;
    requestAnimationFrame(() => {
      sizeHome();
      const earned = Math.min(WALL_C * WALL_R, level - 1);
      const shown = Math.min(store.get('shown', 0), earned);
      homeWall.reset();
      homeWall.doc.x = homeWall.homeX(); homeWall.doc.facing = -1;
      const order = homeWall.buildOrder;
      homeWall.setOn(order.slice(0, shown));
      if (earned > shown) {
        homeWall.buildIndices(order.slice(shown, earned));
        store.set('shown', earned);
      }
      if (earned === 0) homeWall.say('SPEEL EEN LEVEL, DAN BOUWEN WE DE WALL!', 2.4);
      $('wallCount').textContent = `${earned}/${WALL_C * WALL_R}`;
    });
  }
  function drawStageBg(ctx, W, H, w) {
    if (!homeStage || homeStage.width !== homeCv.width) {
      homeStage = document.createElement('canvas'); homeStage.width = homeCv.width; homeStage.height = homeCv.height;
      const s = homeStage.getContext('2d'); s.scale(homeCv._dpr, homeCv._dpr);
      const cfg = w.cfg;
      const g = s.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#0b0b10'); g.addColorStop(1, '#030304');
      s.fillStyle = g; s.fillRect(0, 0, W, H);
      // lichtbundels
      for (let k = 0; k < 5; k++) {
        const x = W * (.1 + k * .2);
        const bg = s.createLinearGradient(x, 0, x, H * .85);
        bg.addColorStop(0, 'rgba(233,180,0,.10)'); bg.addColorStop(1, 'rgba(233,180,0,0)');
        s.fillStyle = bg; s.beginPath(); s.moveTo(x - 6, 0); s.lineTo(x + 6, 0); s.lineTo(x + W * .08, H * .85); s.lineTo(x - W * .08, H * .85); s.fill();
      }
      // truss
      const ty = cfg.oy - cfg.cw * .55, th = Math.max(10, cfg.cw * .32);
      // truss netjes symmetrisch: hele vakken, met eindstijlen aan beide kanten
      const span = cfg.cols * cfg.cw + cfg.cw * 1.6, nSeg = Math.max(2, Math.round(span / th));
      const tx0 = cfg.ox + cfg.cols * cfg.cw / 2 - nSeg * th / 2, tx1 = tx0 + nSeg * th;
      s.strokeStyle = '#8d929c'; s.lineWidth = Math.max(1.5, th * .12);
      s.beginPath(); s.moveTo(tx0, ty); s.lineTo(tx1, ty); s.moveTo(tx0, ty + th); s.lineTo(tx1, ty + th);
      s.moveTo(tx0, ty); s.lineTo(tx0, ty + th); s.moveTo(tx1, ty); s.lineTo(tx1, ty + th); s.stroke();
      s.lineWidth = Math.max(1, th * .07); s.beginPath();
      for (let k = 0; k < nSeg; k++) { const x = tx0 + k * th; s.moveTo(x, k % 2 ? ty : ty + th); s.lineTo(x + th, k % 2 ? ty + th : ty); }
      s.stroke();
      // kettingtakels
      s.strokeStyle = '#444'; s.lineWidth = Math.max(1, th * .08);
      for (const fx of [.15, .5, .85]) { const x = cfg.ox + cfg.cols * cfg.cw * fx; s.setLineDash([3, 2]); s.beginPath(); s.moveTo(x, ty + th); s.lineTo(x, cfg.oy); s.stroke(); s.setLineDash([]); s.fillStyle = '#222'; s.fillRect(x - th * .3, ty + th, th * .6, th * .5); }
      // podiumvloer
      const fy = w.floorY;
      const fg = s.createLinearGradient(0, fy, 0, H); fg.addColorStop(0, '#1a1b20'); fg.addColorStop(1, '#070708');
      s.fillStyle = fg; s.fillRect(0, fy, W, H - fy);
      s.fillStyle = YEL; s.fillRect(0, fy, W, Math.max(1.5, cfg.cw * .04));
      s.strokeStyle = 'rgba(255,255,255,.05)'; s.lineWidth = 1;
      for (let x = 0; x < W; x += cfg.cw * .9) { s.beginPath(); s.moveTo(x, fy); s.lineTo(x + (x - W / 2) * .4, H); s.stroke(); }
    }
    ctx.drawImage(homeStage, 0, 0, W, H);
  }
  function drawCrowd(ctx, W, H, t) {
    const rnd = mulberry32(5);
    const n = Math.ceil(W / 26);
    for (let i = 0; i < n; i++) {
      const x = (i + rnd() * .6) * (W / n), s = 10 + rnd() * 9, bob = Math.sin(t * 6 + i) * (rnd() < .5 ? 2 : 0);
      const y = H - s * .3 + bob;
      ctx.fillStyle = '#000';
      ctx.beginPath(); ctx.arc(x, y - s * 1.6, s * .55, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.ellipse(x, y, s, s * 1.1, 0, Math.PI, 0); ctx.fill();
      const rPhone = rnd(), rArm = rnd();
      if (rPhone < .18) {
        // opgestoken arm met telefoon die filmt
        const px = x + s * .75, py = y - s * 2.75 + bob;
        const pw = s * .42, ph = s * .72;
        const gl = ctx.createRadialGradient(px, py, 0, px, py, s * 1.3);
        gl.addColorStop(0, 'rgba(190,220,255,.28)'); gl.addColorStop(1, 'rgba(190,220,255,0)');
        ctx.fillStyle = gl; ctx.fillRect(px - s * 1.3, py - s * 1.3, s * 2.6, s * 2.6);
        ctx.strokeStyle = '#000'; ctx.lineCap = 'round'; ctx.lineWidth = s * .3;
        ctx.beginPath(); ctx.moveTo(x + s * .45, y - s * .9); ctx.lineTo(px, py + s * .35); ctx.stroke();
        ctx.fillStyle = '#111'; ctx.beginPath(); ctx.roundRect(px - pw / 2, py - ph / 2, pw, ph, s * .07); ctx.fill();
        // scherm toont de wall: geel/oranje beeld
        const sc = ctx.createLinearGradient(px, py - ph / 2, px, py + ph / 2);
        sc.addColorStop(0, '#ffd34d'); sc.addColorStop(1, '#ff7a1a');
        ctx.fillStyle = sc; ctx.fillRect(px - pw / 2 + s * .05, py - ph / 2 + s * .07, pw - s * .1, ph - s * .14);
        ctx.fillStyle = '#ff2b2b'; ctx.beginPath(); ctx.arc(px + pw * .22, py - ph * .3, s * .04, 0, TAU); ctx.fill();
      } else if (rArm < .14) {
        ctx.strokeStyle = '#000'; ctx.lineCap = 'round'; ctx.lineWidth = s * .3; ctx.beginPath(); ctx.moveTo(x - s * .4, y - s); ctx.lineTo(x - s * .7, y - s * 2.6 - bob); ctx.stroke();
      }
    }
  }

  // ---------- wall-bediening
  const cfg = Object.assign({}, DEFAULT_CFG, store.get('wallcfg', {}));
  const opts = Object.assign({}, DEFAULT_OPTS, store.get('wallopts', {}));
  const pv = $('pv'); pvCtx = pv.getContext('2d');
  ctlWall = new Wall({ sound: false, ghost: opts.ghost, ledLook: opts.ledLook, tempo: opts.tempo || 1 });
  const routeSel = $('mRoute');
  for (const [k, v] of Object.entries(ROUTES)) { const o = document.createElement('option'); o.value = k; o.textContent = v; routeSel.appendChild(o); }
  const F = { mCols: 'cols', mRows: 'rows', mCw: 'cw', mCh: 'ch', mOx: 'ox', mOy: 'oy', mOw: 'outW', mOh: 'outH' };
  const send = m => { if (bc) bc.postMessage(m); };
  function readForm() {
    for (const [id, k] of Object.entries(F)) { const v = parseInt($(id).value, 10); if (!isNaN(v)) cfg[k] = clamp(v, +$(id).min || 0, +$(id).max || 99999); }
    cfg.route = routeSel.value;
    cfg.mode = $('mMode').value;
    cfg.listText = $('mList').value; cfg.list = parseTiles(cfg.listText);
    opts.tempo = +$('sTempo').value / 100; opts.content = $('sContent').value;
    opts.ghost = $('sGhost').checked; opts.ledLook = $('sLed').checked; opts.sound = $('sSound').checked;
  }
  function writeForm() {
    for (const [id, k] of Object.entries(F)) $(id).value = cfg[k];
    routeSel.value = cfg.route; $('sTempo').value = Math.round((opts.tempo || 1) * 100); $('sTempoV').textContent = Math.round((opts.tempo || 1) * 100) + '%'; $('sContent').value = opts.content;
    $('mMode').value = cfg.mode || 'grid'; $('mList').value = cfg.listText || '';
    $('gridFields').style.display = cfg.mode === 'free' ? 'none' : ''; $('mCenter').style.display = cfg.mode === 'free' ? 'none' : ''; $('freeFields').style.display = cfg.mode === 'free' ? '' : 'none';
    $('sGhost').checked = opts.ghost; $('sLed').checked = opts.ledLook; $('sSound').checked = opts.sound;
  }
  function updateCalc() {
    const B = buildTiles(cfg), bb = B.bbox;
    const fits = bb.x >= 0 && bb.y >= 0 && bb.x + bb.w <= cfg.outW && bb.y + bb.h <= cfg.outH;
    const head = cfg.mode === 'free' ? `<b>${B.tiles.length} tegels</b> · gebied ${bb.w} × ${bb.h} px @ ${bb.x},${bb.y}` : `Wall: <b>${cfg.cols * cfg.cw} × ${cfg.rows * cfg.ch} px</b> · ${cfg.cols * cfg.rows} cabinets · positie ${cfg.ox},${cfg.oy}`;
    $('mCalc').innerHTML = `${head}<br>Uitgang: ${cfg.outW} × ${cfg.outH}<br>` +
      (!B.tiles.length ? '<span style="color:#ff5a3a">⚠ Geen geldige tegels gevonden</span>' : fits ? '✔ Past binnen de uitgang' : '<span style="color:#ff5a3a">⚠ Valt (deels) buiten de uitgang</span>') + ` · tempo ${Math.round((opts.tempo || 1) * 100)}%`;
  }
  function applyCtl(rebuildPreview) {
    readForm();
    store.set('wallcfg', cfg); store.set('wallopts', opts);
    const wasShow = ctlWall.phase === 'show';
    ctlWall.setConfig(cfg);
    ctlWall.o.ghost = opts.ghost; ctlWall.o.ledLook = opts.ledLook; ctlWall.o.tempo = opts.tempo || 1; ctlWall.setLogo(opts.logo || null);
    ctlWall.setContent(opts.content);
    if (rebuildPreview && wasShow) ctlWall.completeNow();
    sizePv(); updateCalc();
    send({ t: 'cfg', cfg: { ...cfg }, opts: { ...opts } });
    syncSpout();
  }
  document.querySelectorAll('#wallctl input, #wallctl select').forEach(el => el.addEventListener('change', () => { applyCtl(true); writeForm(); }));
  $('sTempo').addEventListener('input', () => { $('sTempoV').textContent = $('sTempo').value + '%'; });
  $('mApply').onclick = () => { applyCtl(true); writeForm(); toast(cfg.list.length + ' TEGELS INGELEZEN'); };
  const builder = new MappingBuilder({
    onDone(tiles, outW, outH) {
      $('mMode').value = 'free';
      $('mList').value = tiles.map(t => `${t.name}, ${t.x}, ${t.y}, ${t.w}, ${t.h}`).join('\n');
      $('mOw').value = outW; $('mOh').value = outH;
      applyCtl(true); writeForm();
      toast(`${tiles.length} PANELEN IN DE MAPPING`);
    }
  });
  $('mBuild').onclick = () => {
    readForm();
    const cur = buildTiles(cfg).tiles.map(t => ({ name: cfg.mode === 'free' ? t.name : 'P' + t.name, x: t.x, y: t.y, w: t.w, h: t.h }));
    builder.open(cur, cfg.outW, cfg.outH);
  };
  $('mPngIn').onclick = () => $('mPngFile').click();
  $('mPngFile').onchange = async e => {
    const file = e.target.files && e.target.files[0]; e.target.value = '';
    if (!file) return;
    const btn = $('mPngIn'); const old = btn.textContent; btn.textContent = 'BEZIG MET SCANNEN…'; btn.disabled = true;
    await new Promise(r => setTimeout(r, 30));
    try {
      const res = await detectFromFile(file);
      if (!res.tiles.length) { toast('GEEN TEGELS GEVONDEN'); return; }
      $('mMode').value = 'free';
      $('mList').value = res.tiles.map(t => `${t.name}, ${t.x}, ${t.y}, ${t.w}, ${t.h}`).join('\n');
      $('mOw').value = res.width; $('mOh').value = res.height;
      applyCtl(true); writeForm();
      toast(res.exact ? `LEDDOKTER-MAPPING: ${res.tiles.length} TEGELS (EXACT)` : `${res.tiles.length} TEGELS GEVONDEN · ${res.width}×${res.height}`);
    } catch (err) { toast('PNG KON NIET WORDEN GELEZEN'); }
    finally { btn.textContent = old; btn.disabled = false; }
  };
  $('mCenter').onclick = () => { readForm(); cfg.ox = Math.max(0, Math.round((cfg.outW - cfg.cols * cfg.cw) / 2)); cfg.oy = Math.max(0, Math.round((cfg.outH - cfg.rows * cfg.ch) / 2)); writeForm(); applyCtl(true); };
  $('mScreen').onclick = async () => {
    let w = Math.round(screen.width * devicePixelRatio), h = Math.round(screen.height * devicePixelRatio);
    try {
      if ('getScreenDetails' in window) {
        const sd = await window.getScreenDetails();
        const ext = sd.screens.find(s => s !== sd.currentScreen) || sd.currentScreen;
        w = Math.round(ext.width * (ext.devicePixelRatio || 1)); h = Math.round(ext.height * (ext.devicePixelRatio || 1));
        toast(`${ext.label || 'SCHERM'}: ${w}×${h}`);
      }
    } catch (e) {}
    $('mOw').value = w; $('mOh').value = h; applyCtl(true);
  };
  $('mPng').onclick = async () => {
    readForm();
    try { await document.fonts.load(`40px Anton`); await document.fonts.load(`600 40px "Barlow Condensed"`); } catch (e) {}
    const c = document.createElement('canvas'); c.width = cfg.outW; c.height = cfg.outH;
    let logoImg = null;
    if (opts.logo) { logoImg = new Image(); logoImg.src = opts.logo; try { await logoImg.decode(); } catch (e) { logoImg = null; } }
    drawMappingPNG(c.getContext('2d'), cfg, { logo: logoImg, title: ($('pName') && $('pName').value.trim()) || '' });
    const tiles = buildTiles(cfg).tiles.map(t => ({ name: t.name, x: t.x, y: t.y, w: t.w, h: t.h }));
    const raw = await new Promise(r => c.toBlob(r, 'image/png'));
    const blob = await pngWithMeta(raw, { v: 1, app: 'Leddokter-inator', outW: cfg.outW, outH: cfg.outH, tiles });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
    a.download = cfg.mode === 'free' ? `leddokter-mapping_${tiles.length}tegels_${cfg.outW}x${cfg.outH}.png` : `leddokter-mapping_${cfg.cols}x${cfg.rows}_${cfg.cw}x${cfg.ch}_${cfg.outW}x${cfg.outH}.png`;
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    toast('MAPPING PNG OPGESLAGEN');
  };
  let wallWin = null;
  $('wOpen').onclick = async () => {
    initAudio();
    let feat = 'popup,width=1280,height=720';
    try {
      if ('getScreenDetails' in window) {
        const sd = await window.getScreenDetails();
        const ext = sd.screens.find(s => s !== sd.currentScreen);
        if (ext) feat = `popup,left=${ext.availLeft},top=${ext.availTop},width=${ext.availWidth},height=${ext.availHeight}`;
      }
    } catch (e) {}
    wallWin = window.open(location.pathname + '?wall=1', 'ldi_wall', feat);
    if (!wallWin) toast('POP-UP GEBLOKKEERD — STA POP-UPS TOE');
  };
  // ---------- Spout-uitgang (alleen in de Windows-app)
  const desk = window.ldiDesktop;
  function syncSpout() {
    if (!desk) return;
    const sp = store.get('spout', { on: false, name: 'Leddokter-inator' });
    sp.on = $('spOn').checked; sp.name = $('spName').value.trim() || 'Leddokter-inator';
    store.set('spout', sp);
    desk.spout({ on: sp.on, name: sp.name, w: cfg.outW, h: cfg.outH }).then(showSpout);
  }
  function showSpout(st) {
    if (!st) return;
    const el = $('spStat');
    if (st.err) { el.innerHTML = `<b style="color:#ff5a4a">${st.err}</b>`; $('spOn').checked = false; return; }
    if (!st.on) { el.textContent = 'Uit. Vink aan om de wall als Spout-bron naar Resolume te sturen.'; return; }
    el.innerHTML = `<b style="color:#14ff3c">● LIVE</b> · sender <b>${st.name}</b> · ${st.size || st.w + '×' + st.h} · ${st.fps} fps` + (st.ok || !st.fps ? '' : ' · <b style="color:#ff5a4a">versturen mislukt</b>');
  }
  if (desk) {
    $('spoutBox').hidden = false; $('spoutWeb').hidden = true;
    const sp = store.get('spout', { on: false, name: 'Leddokter-inator' });
    $('spOn').checked = !!sp.on; $('spName').value = sp.name || 'Leddokter-inator';
    setInterval(() => { if (active === 'wallctl') desk.status().then(showSpout); }, 1000);
    if (sp.on) setTimeout(syncSpout, 300);
  }
  const cmd = m => {
    if (m.t === 'build') ctlWall.build();
    else if (m.t === 'done') ctlWall.completeNow();
    else if (m.t === 'reset') ctlWall.reset();
    else if (m.t === 'fire') ctlWall.fire(m.type, m.idx, m.seed);
    send(m);
  };
  $('wBuild').onclick = () => { initAudio(); cmd({ t: 'build' }); };
  $('wDone').onclick = () => cmd({ t: 'done' });
  $('wReset').onclick = () => cmd({ t: 'reset' });
  let ctlEmo = 'poep';
  const wtray = $('wcTray');
  EMOJIS.forEach((e, i) => {
    const b = document.createElement('button'); b.className = 'emo' + (e.id === ctlEmo ? ' sel' : ''); b.textContent = e.ch; b.title = `${e.label} (${i + 1})`;
    b.onclick = () => {
      if (ctlEmo === e.id) cmd({ t: 'fire', type: e.id, idx: -1, seed: Math.floor(Math.random() * 1e9) });
      ctlEmo = e.id; wtray.querySelectorAll('.emo').forEach(x => x.classList.toggle('sel', x === b));
    };
    wtray.appendChild(b);
  });
  pv.addEventListener('pointerdown', e => {
    const r = pv.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width * cfg.outW, y = (e.clientY - r.top) / r.height * cfg.outH;
    const c = ctlWall.cabAt(x, y);
    cmd({ t: 'fire', type: ctlEmo, idx: c ? c.i : -1, seed: Math.floor(Math.random() * 1e9) });
  });
  if (bc) bc.onmessage = e => {
    if (e.data.t === 'hello') {
      send({ t: 'cfg', cfg: { ...cfg }, opts: { ...opts } });
      if (ctlWall.phase === 'show') send({ t: 'done' });
    }
  };
  function sizePv() {
    const w = pv.clientWidth || 800;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    pv.width = Math.round(w * dpr); pv.height = Math.round(w * dpr * cfg.outH / cfg.outW);
    pv.style.height = (w * cfg.outH / cfg.outW) + 'px';
  }
  function enterCtl() {
    writeForm();
    requestAnimationFrame(() => { applyCtl(false); });
  }
  // ---------- eigen logo
  const showLogo = () => {
    const box = $('logoBox');
    if (opts.logo) { box.style.backgroundImage = `url("${opts.logo}")`; box.textContent = ''; box.style.borderStyle = 'solid'; }
    else { box.style.backgroundImage = ''; box.textContent = 'geen logo'; box.style.borderStyle = 'dashed'; }
  };
  $('logoPick').onclick = () => $('logoFile').click();
  $('logoDel').onclick = () => { opts.logo = null; store.set('wallopts', opts); showLogo(); applyCtl(false); toast('LOGO VERWIJDERD'); };
  $('logoFile').onchange = async e => {
    const f = e.target.files && e.target.files[0]; e.target.value = '';
    if (!f) return;
    try {
      const url = URL.createObjectURL(f);
      const im = new Image(); im.src = url; await im.decode();
      // verkleinen tot max 1200 px (licht genoeg voor opslag en het wall-venster)
      let w = im.naturalWidth || 800, h = im.naturalHeight || 400;
      const k = Math.min(1, 1200 / Math.max(w, h)); w = Math.round(w * k); h = Math.round(h * k);
      const c = document.createElement('canvas'); c.width = w; c.height = h;
      c.getContext('2d').drawImage(im, 0, 0, w, h);
      URL.revokeObjectURL(url);
      opts.logo = c.toDataURL('image/png');
      store.set('wallopts', opts); showLogo(); applyCtl(false);
      toast('LOGO INGESTELD');
    } catch (err) { toast('LOGO KON NIET WORDEN GELEZEN'); }
  };
  showLogo();

  // ---------- projecten opslaan / laden
  const projKey = 'projects';
  const getProjects = () => { const p = store.get(projKey, []); return Array.isArray(p) ? p : []; };
  const projName = () => ($('pName').value.trim() || 'Naamloos project').slice(0, 60);
  const makeProject = () => {
    readForm();
    let types = null; try { types = JSON.parse(localStorage.getItem('ldi_types') || 'null'); } catch (e) {}
    return { app: 'Leddokter-inator', type: 'project', v: 1, name: projName(), savedAt: new Date().toISOString(), cfg: { ...cfg, list: cfg.list.map(t => ({ ...t })) }, opts: { ...opts }, types };
  };
  const loadProject = p => {
    if (!p || p.type !== 'project' || !p.cfg) { toast('GEEN GELDIG PROJECT'); return; }
    Object.assign(cfg, DEFAULT_CFG, p.cfg);
    if (cfg.mode === 'free' && !cfg.listText && Array.isArray(cfg.list)) cfg.listText = cfg.list.map(t => `${t.name}, ${t.x}, ${t.y}, ${t.w}, ${t.h}`).join('\n');
    Object.assign(opts, DEFAULT_OPTS, p.opts || {});
    if (Array.isArray(p.types) && p.types.length) { try { localStorage.setItem('ldi_types', JSON.stringify(p.types)); } catch (e) {} }
    $('pName').value = p.name || '';
    writeForm(); applyCtl(true); writeForm(); showLogo();
    store.set('projName', p.name || '');
    toast(`PROJECT "${(p.name || '').toUpperCase()}" GELADEN`);
  };
  const fmtDate = iso => { try { return new Date(iso).toLocaleString('nl-NL', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }); } catch (e) { return ''; } };
  const renderProjects = () => {
    const box = $('pList'); box.innerHTML = '';
    const list = getProjects();
    if (!list.length) { const e = document.createElement('div'); e.className = 'empty'; e.textContent = 'Nog geen opgeslagen projecten in deze browser.'; box.appendChild(e); return; }
    list.forEach((p, i) => {
      const it = document.createElement('div'); it.className = 'it'; it.title = 'Klik om te laden';
      const b = document.createElement('b'); b.textContent = p.name;
      const sp = document.createElement('span'); sp.textContent = `${p.cfg.mode === 'free' ? (p.cfg.list || []).length + ' tegels' : p.cfg.cols + '×' + p.cfg.rows} · ${fmtDate(p.savedAt)}`;
      const x = document.createElement('button'); x.className = 'x'; x.textContent = '×'; x.title = 'Verwijderen';
      x.onclick = ev => { ev.stopPropagation(); const l = getProjects(); l.splice(i, 1); store.set(projKey, l); renderProjects(); toast('PROJECT VERWIJDERD'); };
      it.onclick = () => loadProject(p);
      it.append(b, sp, x); box.appendChild(it);
    });
  };
  $('pName').value = store.get('projName', '');
  $('pName').addEventListener('change', () => store.set('projName', $('pName').value.trim()));
  $('pSave').onclick = () => {
    const p = makeProject();
    const list = getProjects().filter(q => q.name.toLowerCase() !== p.name.toLowerCase());
    list.unshift(p); store.set(projKey, list.slice(0, 40));
    store.set('projName', p.name); renderProjects();
    toast(`OPGESLAGEN: ${p.name.toUpperCase()}`);
  };
  $('pExport').onclick = () => {
    const p = makeProject();
    const blob = new Blob([JSON.stringify(p, null, 2)], { type: 'application/octet-stream' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
    a.download = `${p.name.replace(/[^\p{L}\p{N} _-]+/gu, '').trim().replace(/\s+/g, '_') || 'project'}.leddokter`;
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    toast('PROJECTBESTAND GEDOWNLOAD');
  };
  $('pOpen').onclick = () => $('pFile').click();
  $('pFile').onchange = async e => {
    const f = e.target.files && e.target.files[0]; e.target.value = '';
    if (!f) return;
    try { loadProject(JSON.parse(await f.text())); } catch (err) { toast('BESTAND KON NIET WORDEN GELEZEN'); }
  };
  renderProjects();
  $('wcBack').onclick = () => show('home');
  hooks.home = enterHome; hooks.ctl = enterCtl;
  writeForm(); ctlWall.setConfig(cfg); ctlWall.setContent(opts.content);

  // ---------- hoofdloop
  let last = performance.now();
  const loop = now => {
    const dt = Math.min(.05, (now - last) / 1000); last = now;
    if (active === 'home' && homeCv.width) {
      const dpr = homeCv._dpr || 1, W = homeCv.width / dpr, H = homeCv.height / dpr;
      homeWall.update(dt);
      homeCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      drawStageBg(homeCtx, W, H, homeWall);
      homeWall.draw(homeCtx);
      drawCrowd(homeCtx, W, H, homeWall.time);
    } else if (active === 'wallctl') {
      ctlWall.update(dt);
      const s = pv.width / cfg.outW;
      pvCtx.setTransform(s, 0, 0, s, 0, 0);
      ctlWall.draw(pvCtx);
    }
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
  show(params.has('ctl') ? 'wallctl' : 'home');
  if (!store.get('seenHelp', false)) { $('ovHelp').classList.add('on'); store.set('seenHelp', true); }
}

// service worker (offline + installeerbaar)
if ('serviceWorker' in navigator && location.protocol === 'https:') {
  addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}
