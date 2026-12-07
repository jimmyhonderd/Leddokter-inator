// De Leddokter — volledig vector getekend, schaalbaar van 60px tot full-HD.
import { YEL, TAU, FONT_IMPACT, mix, clamp } from './util.js';

const INK = '#121216';
const SKIN = '#f2c29b';
const SKIN_RED = '#e4472f';
const COAT = '#f3f3f0';
const COAT_SH = '#c9cbd0';
const PANTS = '#2a3346';
const HAIR = '#c3c7ce';

function limb(ctx, ax, ay, a, e, l1, l2) {
  const kx = ax + Math.sin(a) * l1, ky = ay + Math.cos(a) * l1;
  const a2 = a + e;
  const hx = kx + Math.sin(a2) * l2, hy = ky + Math.cos(a2) * l2;
  ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(kx, ky); ctx.lineTo(hx, hy);
  return [hx, hy, a2, kx, ky];
}

function poseArms(s) {
  const t = s.t || 0, ph = s.walk || 0;
  switch (s.pose) {
    case 'walk': return [Math.sin(ph) * .55, .3 + Math.max(0, Math.sin(ph)) * .35, -Math.sin(ph) * .6, .3 + Math.max(0, -Math.sin(ph)) * .35];
    case 'carry': return [2.6, .35, -2.75, .05];
    case 'throw': { const p = clamp(s.poseT * 6, 0, 1); return [2.6 - p * .9, .35 - p * .3, -2.75 + p * 4.6, .05 + p * .1]; }
    case 'carryLadder': return [Math.sin(ph) * .4, .3 + Math.max(0, Math.sin(ph)) * .3, 1.1, 1.6];
    case 'spool': return [Math.sin(ph) * .3, .3 + Math.max(0, Math.sin(ph)) * .25, .9, 1.0];
    case 'work': return [.5, .9, 1.65 + Math.sin(t * 22) * .5, .45 + Math.sin(t * 22) * .3];
    case 'wipe': return [.7, 1.1, 1.95 + Math.sin(t * 11) * .35, .5 + Math.cos(t * 11) * .3];
    case 'spray': return [1.25, .6, 1.5, .35];
    case 'cheer': return [2.5 + Math.sin(t * 12) * .2, .35, -2.6 - Math.sin(t * 12) * .2, .05];
    case 'climb': return [2.75 + Math.sin(ph) * .25, .2, -2.85 + Math.sin(ph) * .25, .05];
    case 'fist': return [.25, .5, 1.75 + Math.sin(t * 24) * .2, 1.25];
    case 'pull': { const p = clamp(s.poseT * 4, 0, 1); return [.3, .5, 1.9 - p * 1.0, .2]; }
    case 'point': return [.2, .4, 2.0, .05];
    case 'thumb': return [.1, .25, 1.25, 1.65];
    case 'shrug': return [.25, 1.45, -.15, 1.65];
    default: return [.1 + Math.sin(t * 1.6) * .03, .14, -.06 - Math.sin(t * 1.6) * .03, .22];
  }
}

function drawTool(ctx, tool, x, y, a, t) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(-a);
  ctx.lineWidth = 1.1; ctx.strokeStyle = INK;
  if (tool === 'wrench') {
    ctx.fillStyle = '#9aa1ab';
    ctx.beginPath(); ctx.rect(-1.6, -2, 3.2, 17); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 16.5, 4.2, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#050505'; ctx.beginPath(); ctx.rect(-1.6, 15, 3.2, 6); ctx.fill();
  } else if (tool === 'cloth') {
    ctx.fillStyle = YEL;
    ctx.beginPath(); ctx.moveTo(-5, 0); ctx.quadraticCurveTo(0, 4, 6, 1); ctx.lineTo(5, 9); ctx.quadraticCurveTo(0, 12 + Math.sin(t * 20) * 1.5, -6, 8); ctx.closePath(); ctx.fill(); ctx.stroke();
  } else if (tool === 'ext') {
    ctx.fillStyle = '#d42020';
    ctx.beginPath(); ctx.rect(-4, -2, 8, 15); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#222'; ctx.beginPath(); ctx.rect(-1.5, 13, 3, 4); ctx.fill();
    ctx.strokeStyle = '#222'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(0, 17); ctx.lineTo(0, 22); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.fillRect(-4, 3, 8, 3);
  } else if (tool === 'spool') {
    ctx.fillStyle = '#2a2a30';
    ctx.beginPath(); ctx.arc(0, 6, 7, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = YEL; ctx.lineWidth = 2.2;
    for (let r = 2.5; r < 6.5; r += 1.6) { ctx.beginPath(); ctx.arc(0, 6, r, 0, TAU); ctx.stroke(); }
  }
  ctx.restore();
}

// Tapse arm (mouw) met elleboog. Geeft [handX, handY, onderarmhoek, elleboogX, elleboogY].
function arm(ctx, ax, ay, a, e, l1, l2, o) {
  const ex = ax + Math.sin(a) * l1, ey = ay + Math.cos(a) * l1;
  const a2 = a + e;
  const hx = ex + Math.sin(a2) * l2, hy = ey + Math.cos(a2) * l2;
  const seg = (x0, y0, x1, y1, w0, w1, col, noStart) => {
    // taps segment als polygoon met ronde uiteinden
    const ang = Math.atan2(y1 - y0, x1 - x0), nx = -Math.sin(ang), ny = Math.cos(ang);
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(x0 + nx * w0 / 2, y0 + ny * w0 / 2);
    ctx.lineTo(x1 + nx * w1 / 2, y1 + ny * w1 / 2);
    ctx.arc(x1, y1, w1 / 2, ang + Math.PI / 2, ang - Math.PI / 2, true);
    ctx.lineTo(x0 - nx * w0 / 2, y0 - ny * w0 / 2);
    if (!noStart) ctx.arc(x0, y0, w0 / 2, ang - Math.PI / 2, ang + Math.PI / 2, true);
    ctx.closePath(); ctx.fill();
  };
  const k = 1.5; // dikte omlijning
  // omlijning
  // mouw komt naadloos uit de jas: geen ronde kop bij de schouder
  const ns = !!o.seamless;
  const sx0 = ns ? ax - Math.sin(a) * 2.5 : ax, sy0 = ns ? ay - Math.cos(a) * 2.5 : ay;
  seg(sx0, sy0, ex, ey, o.w0 + k * 2, o.w1 + k * 2, INK, ns);
  seg(ex, ey, hx, hy, o.w1 + k * 2, o.w2 + k * 2, INK);
  // stof
  seg(sx0, sy0, ex, ey, o.w0, o.w1, o.col, ns);
  seg(ex, ey, hx, hy, o.w1, o.w2, o.col2 || o.col);
  // schaduwkant + lichtkant
  if (o.shade) {
    ctx.save(); ctx.globalAlpha = .5;
    const sh = (x0, y0, x1, y1, w0, w1) => {
      const ang = Math.atan2(y1 - y0, x1 - x0), nx = -Math.sin(ang), ny = Math.cos(ang);
      ctx.strokeStyle = o.shade; ctx.lineWidth = Math.max(.8, w0 * .22); ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(x0 - nx * w0 * .3, y0 - ny * w0 * .3); ctx.lineTo(x1 - nx * w1 * .3, y1 - ny * w1 * .3); ctx.stroke();
    };
    sh(ax, ay, ex, ey, o.w0, o.w1); sh(ex, ey, hx, hy, o.w1, o.w2);
    ctx.restore();
  }
  if (o.light) {
    ctx.save(); ctx.globalAlpha = .7;
    const ang = Math.atan2(hy - ey, hx - ex), nx = -Math.sin(ang), ny = Math.cos(ang);
    ctx.strokeStyle = o.light; ctx.lineWidth = Math.max(.6, o.w1 * .16); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(ex + nx * o.w1 * .25, ey + ny * o.w1 * .25); ctx.lineTo(hx + nx * o.w2 * .25, hy + ny * o.w2 * .25); ctx.stroke();
    ctx.restore();
  }
  // elleboogplooi
  ctx.strokeStyle = 'rgba(40,45,60,.35)'; ctx.lineWidth = .7;
  ctx.beginPath(); ctx.arc(ex, ey, o.w1 * .35, a2 - 1.2, a2 - .2); ctx.stroke();
  return [hx, hy, a2, ex, ey];
}
function hand(ctx, x, y, ang, f, thumbUp) {
  // ang = richting onderarm (0 = recht naar beneden)
  ctx.save(); ctx.translate(x, y); ctx.rotate(-ang);
  const g = ctx.createRadialGradient(.8, -1, .3, 0, 1, 4.6); g.addColorStop(0, '#ffdcbf'); g.addColorStop(1, '#d4936b');
  ctx.fillStyle = g; ctx.strokeStyle = INK; ctx.lineWidth = 1.1;
  // handpalm (wantvorm)
  ctx.beginPath(); ctx.moveTo(-2.6, -.5); ctx.quadraticCurveTo(-3.2, 4.2, -.4, 4.8); ctx.quadraticCurveTo(2.9, 5, 2.8, 1.2); ctx.lineTo(2.6, -.6); ctx.closePath(); ctx.fill(); ctx.stroke();
  // duim
  ctx.beginPath(); ctx.ellipse(thumbUp ? 1.2 : 2.9, thumbUp ? -2.8 : 1.6, 1.15, thumbUp ? 2.2 : 1.8, thumbUp ? 0 : -.5, 0, TAU); ctx.fill(); ctx.stroke();
  // vingerlijntjes
  ctx.strokeStyle = 'rgba(120,60,40,.5)'; ctx.lineWidth = .5;
  ctx.beginPath(); ctx.moveTo(-1.2, 3.2); ctx.lineTo(-1, 4.6); ctx.moveTo(.6, 3.4); ctx.lineTo(.8, 4.8); ctx.stroke();
  ctx.restore();
}

/**
 * s: {x,y,h,facing,pose,poseT,walk,t,mood,talk,blink,tool,climbing}
 */
export function drawDoc(ctx, s) {
  const u = s.h / 100;
  const f = s.facing < 0 ? -1 : 1;
  const t = s.t || 0, ph = s.walk || 0;
  const mood = clamp(s.mood || 0, 0, 1);
  const moving = s.moving;
  const crew = s.variant === 'crew';
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.scale(u, u);
  if (!s.noShadow && !s.climbing) {
    ctx.fillStyle = 'rgba(0,0,0,.45)';
    ctx.beginPath(); ctx.ellipse(0, 0, 17, 3.2, 0, 0, TAU); ctx.fill();
  }
  ctx.scale(f, 1);
  let bob = moving ? -Math.abs(Math.sin(ph)) * 1.8 : Math.sin(t * 2) * .35;
  if (s.pose === 'cheer') bob = -Math.abs(Math.sin(t * 6)) * 6;
  if (mood > .75 && !moving) bob += Math.sin(t * 40) * .5; // trillen van woede
  ctx.translate(0, bob);
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';

  // ---- benen
  let la1 = 0, la2 = 0, kb1 = 0, kb2 = 0;
  if (moving) { la1 = Math.sin(ph) * .55; la2 = -la1; kb1 = Math.max(0, -Math.cos(ph)) * -.7; kb2 = Math.max(0, Math.cos(ph)) * -.7; }
  if (s.pose === 'climb' || s.climbing) { const a = (Math.sin(ph) + 1) / 2; la1 = .9 * a; kb1 = -1.6 * a; la2 = .9 * (1 - a); kb2 = -1.6 * (1 - a); }
  const legs = crew ? [[-2, la2, kb2, '#1a1a1c'], [2.5, la1, kb1, '#2a2b2e']] : [[-2, la2, kb2, '#222a3a'], [2.5, la1, kb1, PANTS]];
  for (const [hx, la, kb, col] of legs) {
    ctx.strokeStyle = INK; ctx.lineWidth = 7.6;
    const [fx, fy, fa] = limb(ctx, hx, -31, la, kb, 15, 15); ctx.stroke();
    ctx.strokeStyle = col; ctx.lineWidth = 5.4; limb(ctx, hx, -31, la, kb, 15, 15); ctx.stroke();
    ctx.save(); ctx.translate(1.2, 0); ctx.strokeStyle = 'rgba(160,185,230,.22)'; ctx.lineWidth = 1.6; limb(ctx, hx, -31, la, kb, 15, 15); ctx.stroke(); ctx.restore();
    ctx.save(); ctx.translate(-1.6, 0); ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.lineWidth = 1.8; limb(ctx, hx, -31, la, kb, 15, 15); ctx.stroke(); ctx.restore();
    // schoen
    ctx.save(); ctx.translate(fx, fy); ctx.rotate(-(la + kb) * .4);
    const sg = ctx.createLinearGradient(0, -3.2, 0, 1.6); if (crew) { sg.addColorStop(0, '#3a3530'); sg.addColorStop(1, '#151210'); } else { sg.addColorStop(0, '#ffffff'); sg.addColorStop(1, '#b9bcc4'); }
    ctx.fillStyle = sg; ctx.strokeStyle = INK; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(-4, -2.5); ctx.quadraticCurveTo(-4.5, 1.5, -2, 1.6); ctx.lineTo(8, 1.6); ctx.quadraticCurveTo(9, -2.2, 3.5, -3.2); ctx.closePath(); ctx.fill(); ctx.stroke();
    if (!crew) { ctx.fillStyle = YEL; ctx.fillRect(-1.5, -1.2, 7, 1.2); } ctx.fillStyle = '#111'; ctx.fillRect(-3.8, .6, 12, 1.1);
    ctx.restore();
  }

  const [aB, eB, aF, eF] = poseArms(s);
  const LA = ['carry', 'throw', 'cheer', 'climb'].includes(s.pose) ? 15.5 : 13, LB = LA === 13 ? 12 : 15;
  // ---- verre arm (rechts, half achter het lijf)
  const SBX = 9.5, SBY = -60.5, SFX = -6, SFY = -60.5;
  const hb = crew
    ? arm(ctx, SBX, SBY, aB, eB, LA, LB, { w0: 5.6, w1: 4.6, w2: 3.8, col: '#111114', col2: '#b9845f' })
    : arm(ctx, SBX, SBY, aB, eB, LA, LB, { w0: 7, w1: 5.8, w2: 5, col: '#b4b7be', shade: '#6d717c' });
  if (!crew) { const cx = hb[3] + (hb[0] - hb[3]) * .86, cy = hb[4] + (hb[1] - hb[4]) * .86; ctx.fillStyle = '#9fa3ab'; ctx.beginPath(); ctx.arc(cx, cy, 2.6, 0, TAU); ctx.fill(); }
  hand(ctx, hb[0], hb[1], hb[2], f, false);

  if (!crew) {
  // ---- labjas als één geheel (schouders dicht), alleen van voren open
  const g = ctx.createLinearGradient(-14, -60, 16, -30);
  g.addColorStop(0, '#9ea2ab'); g.addColorStop(.25, '#d5d7dc'); g.addColorStop(.55, '#fbfbfa'); g.addColorStop(.85, '#e9eaed'); g.addColorStop(1, '#b8bbc2');
  ctx.fillStyle = g; ctx.strokeStyle = INK; ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(-10, -63); ctx.quadraticCurveTo(1, -67, 11, -63);
  ctx.quadraticCurveTo(15, -60, 14.5, -50);
  ctx.lineTo(16, -21); ctx.quadraticCurveTo(1, -19, -14.5, -21);
  ctx.lineTo(-13, -50); ctx.quadraticCurveTo(-13.5, -60, -10, -63);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  // plooien en schaduw in de jas
  ctx.save(); ctx.clip();
  ctx.fillStyle = 'rgba(40,45,60,.16)';
  ctx.beginPath(); ctx.moveTo(-13, -50); ctx.quadraticCurveTo(-8, -38, -11, -21); ctx.lineTo(-15, -21); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(12, -50); ctx.quadraticCurveTo(10, -36, 13, -21); ctx.lineTo(16.5, -21); ctx.lineTo(15, -50); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(40,45,60,.22)'; ctx.lineWidth = .7;
  for (const [x0, y0, x1, y1] of [[-9, -40, -10.5, -23], [-6, -34, -6.5, -22], [11.5, -38, 12.8, -23], [13.5, -32, 14.5, -22]]) { ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo(x0 + 1.2, (y0 + y1) / 2, x1, y1); ctx.stroke(); }
  // schaduw van het hoofd op de schouders
  const sh = ctx.createRadialGradient(2, -64, 1, 2, -62, 12); sh.addColorStop(0, 'rgba(0,0,0,.28)'); sh.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = sh; ctx.fillRect(-14, -70, 30, 16);
  ctx.strokeStyle = 'rgba(40,45,60,.3)'; ctx.lineWidth = .8; ctx.beginPath(); ctx.moveTo(-11, -58); ctx.quadraticCurveTo(-12.5, -40, -12.5, -21); ctx.stroke();
  // zoom onderaan
  ctx.fillStyle = 'rgba(0,0,0,.08)'; ctx.fillRect(-16, -23.5, 34, 2.5);
  ctx.restore();
  // zwarte hoodie zichtbaar in de opening (V vanaf de hals)
  { const hg = ctx.createLinearGradient(-3, 0, 10, 0); hg.addColorStop(0, '#0b0b0e'); hg.addColorStop(.55, '#25252c'); hg.addColorStop(1, '#0e0e12'); ctx.fillStyle = hg; }
  ctx.beginPath();
  ctx.moveTo(3.5, -65); ctx.lineTo(10.5, -64.5); ctx.lineTo(11.2, -46); ctx.lineTo(12.6, -20.6);
  ctx.quadraticCurveTo(8.5, -19.8, 4.6, -20.4); ctx.lineTo(4.2, -46); ctx.closePath(); ctx.fill(); ctx.stroke();
  // hoodie-print: geel pixelkruis
  ctx.fillStyle = YEL;
  for (const [px, py] of [[7.4, -52], [7.4, -50.2], [7.4, -48.4], [5.6, -50.2], [9.2, -50.2]]) ctx.fillRect(px, py, 1.7, 1.7);
  ctx.strokeStyle = '#d9d9d9'; ctx.lineWidth = .8;
  ctx.beginPath(); ctx.moveTo(6, -63); ctx.lineTo(5.8, -56); ctx.moveTo(9.4, -63); ctx.lineTo(9.8, -56.5); ctx.stroke();
  // revers
  ctx.fillStyle = '#e8e9ec'; ctx.strokeStyle = INK; ctx.lineWidth = 1.1;
  ctx.beginPath(); ctx.moveTo(3.5, -65); ctx.lineTo(4.2, -48); ctx.lineTo(.2, -55.5); ctx.lineTo(-.5, -64); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(10.5, -64.5); ctx.lineTo(11.2, -48); ctx.lineTo(13.6, -55); ctx.lineTo(13, -63); ctx.closePath(); ctx.fill(); ctx.stroke();
  // borstzak met stiften + badge
  ctx.fillStyle = YEL; ctx.fillRect(-4.6, -52.5, 1.3, 4.6); ctx.fillStyle = '#ff2bd6'; ctx.fillRect(-2.7, -52, 1.3, 4);
  ctx.strokeStyle = '#9ea2a9'; ctx.lineWidth = .9; ctx.strokeRect(-5.7, -49, 6, 5.5);
  ctx.strokeStyle = '#9ea2a9'; ctx.strokeRect(-9.5, -34, 7, 6);
  // riem + gaffa
  ctx.fillStyle = '#17171c'; ctx.fillRect(4.4, -31.5, 7.8, 3);

  } else {
  // ---- crew: zwart shirt
  { const tg = ctx.createLinearGradient(-14, 0, 16, 0); tg.addColorStop(0, '#08080a'); tg.addColorStop(.55, '#26262c'); tg.addColorStop(1, '#0c0c0f');
    ctx.fillStyle = tg; ctx.strokeStyle = INK; ctx.lineWidth = 1.3;
    ctx.beginPath(); ctx.moveTo(-10, -63); ctx.quadraticCurveTo(1, -67, 12, -63); ctx.quadraticCurveTo(15.5, -59, 14.5, -48);
    ctx.lineTo(14, -29); ctx.quadraticCurveTo(1, -26.5, -12, -29); ctx.lineTo(-12.5, -48); ctx.quadraticCurveTo(-13.5, -59, -10, -63); ctx.closePath(); ctx.fill(); ctx.stroke(); }
  ctx.fillStyle = YEL; ctx.fillRect(-11.5, -45, 25, 3.2);
  ctx.fillStyle = '#111'; for (let k = 0; k < 6; k++) ctx.fillRect(-10.5 + k * 4.2, -44.4, 2.2, 2);
  ctx.strokeStyle = '#3a3a42'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(-3, -64); ctx.quadraticCurveTo(2, -60.5, 7, -64); ctx.stroke();
  // werkbroek-riem met walkie
  ctx.fillStyle = '#0d0d10'; ctx.fillRect(-12, -31, 26, 3);
  ctx.fillStyle = '#222'; ctx.strokeStyle = INK; ctx.lineWidth = .8; ctx.fillRect(-12.5, -33, 4, 7); ctx.strokeRect(-12.5, -33, 4, 7);
  ctx.strokeStyle = '#222'; ctx.lineWidth = .9; ctx.beginPath(); ctx.moveTo(-11.5, -33); ctx.lineTo(-11.5, -37); ctx.stroke();
  }
  // ---- hoofd
  const skin = mix(SKIN, SKIN_RED, mood * .85);
  ctx.fillStyle = skin; ctx.strokeStyle = INK; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.rect(-1, -68, 6, 6); ctx.fill(); ctx.stroke();
  ctx.fillStyle = 'rgba(90,40,25,.45)'; ctx.fillRect(-.5, -68, 5, 3);
  const HX = 2.5, HY = -78;
  ctx.beginPath(); ctx.ellipse(HX - 8.8, HY + 1.5, 2.5, 3.5, 0, 0, TAU); ctx.fill(); ctx.stroke();
  // gezicht: iets hoekiger kaak, met volume-belichting
  { const fg = ctx.createRadialGradient(HX + 6, HY - 5, 1, HX + 2, HY + 1, 17);
    fg.addColorStop(0, mix(skin.startsWith('#') ? skin : SKIN, '#ffffff', .25)); fg.addColorStop(.55, skin); fg.addColorStop(1, mix(SKIN, '#9c5a3a', .55 + mood * .2));
    ctx.fillStyle = fg; }
  ctx.beginPath();
  ctx.moveTo(HX - 10, HY - 6);
  ctx.quadraticCurveTo(HX - 11, HY + 6, HX - 4, HY + 11.5);
  ctx.quadraticCurveTo(HX + 4, HY + 15, HX + 11, HY + 11);
  ctx.quadraticCurveTo(HX + 14.5, HY + 6, HX + 13, HY - 3);
  ctx.quadraticCurveTo(HX + 11, HY - 13, HX + 1, HY - 13);
  ctx.quadraticCurveTo(HX - 9, HY - 13, HX - 10, HY - 6);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  // kort baardje / stoppels
  ctx.fillStyle = crew ? 'rgba(120,90,60,.18)' : 'rgba(40,28,22,.55)';
  ctx.beginPath();
  ctx.moveTo(HX - 7.5, HY + 2); ctx.quadraticCurveTo(HX - 7, HY + 9.5, HX - 3, HY + 11.5);
  ctx.quadraticCurveTo(HX + 4, HY + 15, HX + 11, HY + 11); ctx.quadraticCurveTo(HX + 13.5, HY + 7.5, HX + 13.2, HY + 4);
  ctx.quadraticCurveTo(HX + 10, HY + 8.5, HX + 8, HY + 7); ctx.quadraticCurveTo(HX + 4, HY + 9, HX - 1, HY + 7);
  ctx.quadraticCurveTo(HX - 5, HY + 6.5, HX - 7.5, HY + 2); ctx.closePath(); ctx.fill();
  // wangen + schaduw onder de pony
  ctx.fillStyle = `rgba(230,110,90,${.18 + mood * .2})`;
  ctx.beginPath(); ctx.ellipse(HX + 12, HY + 3.5, 2.6, 1.8, 0, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.ellipse(HX + 1, HY + 3.5, 2.8, 1.8, 0, 0, TAU); ctx.fill();
  { const fs = ctx.createLinearGradient(0, HY - 8, 0, HY - 2); fs.addColorStop(0, 'rgba(60,30,20,.45)'); fs.addColorStop(1, 'rgba(60,30,20,0)');
    ctx.fillStyle = fs; ctx.fillRect(HX - 9, HY - 9, 23, 7); }
  let sw = 0;
  if (!crew) {
  // wild haar: piekerige plukken, bewegen een beetje mee
  sw = Math.sin(t * 3) * .6 + (moving ? Math.sin(ph * 2) * .8 : 0);
  { const hg = ctx.createLinearGradient(HX - 12, HY - 24, HX + 14, HY - 2); hg.addColorStop(0, '#5a4234'); hg.addColorStop(.45, '#2c201a'); hg.addColorStop(1, '#140e0b'); ctx.fillStyle = hg; }
  ctx.strokeStyle = INK; ctx.lineWidth = 1.1;
  ctx.beginPath();
  const tufts = [
    [-11, -2], [-15, -8 + sw * .3], [-11.5, -9], [-14.5, -16 + sw * .4], [-8.5, -14], [-9 + sw, -22],
    [-3, -16], [-1 + sw, -24], [3, -16.5], [6.5 + sw, -23.5], [8, -15.5], [14 + sw, -20], [12.5, -12],
    [18 + sw * .6, -12], [14, -7], [16.5, -4.5], [12.5, -4]
  ];
  ctx.moveTo(HX + tufts[0][0], HY + tufts[0][1]);
  for (let i = 1; i < tufts.length; i++) {
    const [tx, ty] = tufts[i];
    const [px, py] = tufts[i - 1];
    ctx.quadraticCurveTo(HX + (px + tx) / 2 + (i % 2 ? -1.5 : 1.5), HY + (py + ty) / 2 + (i % 2 ? 1.5 : -1), HX + tx, HY + ty);
  }
  // onderrand van het haar over het voorhoofd (pony)
  ctx.quadraticCurveTo(HX + 9, HY - 8, HX + 6, HY - 6.5);
  ctx.quadraticCurveTo(HX + 4, HY - 9.5, HX + 1, HY - 7);
  ctx.quadraticCurveTo(HX - 2, HY - 10, HX - 5, HY - 7);
  ctx.quadraticCurveTo(HX - 6, HY - 4, HX - 8, HY + 1);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  // lokken + glans in het haar (binnen de haarvorm)
  ctx.save(); ctx.clip();
  ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.lineWidth = .7;
  for (const [a, b, c2, d2] of [[-8, -10, -10, -18], [-3, -11, -2, -20], [2, -11, 5, -19], [7, -9, 11, -16], [-11, -4, -13, -10]]) { ctx.beginPath(); ctx.moveTo(HX + a, HY + b); ctx.quadraticCurveTo(HX + (a + c2) / 2 + 1.5, HY + (b + d2) / 2, HX + c2 + sw * .5, HY + d2); ctx.stroke(); }
  ctx.strokeStyle = 'rgba(255,230,200,.28)'; ctx.lineWidth = 1.3;
  ctx.beginPath(); ctx.moveTo(HX - 7, HY - 13); ctx.quadraticCurveTo(HX - 2, HY - 19, HX + 4, HY - 15); ctx.stroke();
  ctx.lineWidth = .8; ctx.beginPath(); ctx.moveTo(HX - 11, HY - 9); ctx.quadraticCurveTo(HX - 10, HY - 14, HX - 7, HY - 16); ctx.stroke();
  ctx.restore();
  // geel LED-streepje in het haar (hip accent)
  ctx.strokeStyle = YEL; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(HX + 4, HY - 17); ctx.quadraticCurveTo(HX + 7, HY - 20, HX + 8 + sw, HY - 21); ctx.stroke();
  } else {
  // crew: gele beanie
  { const bg = ctx.createLinearGradient(HX - 12, HY - 22, HX + 14, HY - 4); bg.addColorStop(0, '#ffd23a'); bg.addColorStop(1, '#b88a00');
    ctx.fillStyle = bg; ctx.strokeStyle = INK; ctx.lineWidth = 1.1;
    ctx.beginPath(); ctx.moveTo(HX - 11.5, HY - 4); ctx.quadraticCurveTo(HX - 13, HY - 20, HX + 1, HY - 21); ctx.quadraticCurveTo(HX + 14, HY - 20, HX + 14, HY - 5); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = 'rgba(0,0,0,.25)'; ctx.lineWidth = .7;
    for (let k = -9; k <= 11; k += 2.5) { ctx.beginPath(); ctx.moveTo(HX + k, HY - 9); ctx.quadraticCurveTo(HX + k * .9, HY - 15, HX + k * .6, HY - 19); ctx.stroke(); }
    ctx.fillStyle = '#d9a400'; ctx.strokeStyle = INK; ctx.lineWidth = 1.1;
    ctx.beginPath(); ctx.moveTo(HX - 12.3, HY - 3); ctx.lineTo(HX + 14.6, HY - 3.5); ctx.lineTo(HX + 14.2, HY - 9); ctx.lineTo(HX - 12, HY - 8.5); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#111'; ctx.fillRect(HX + 4, HY - 7.8, 5, 3.4); }
  // bakkebaard
  ctx.fillStyle = '#6b4a2c'; ctx.fillRect(HX - 10.5, HY - 3, 2.4, 6);
  }
  // ogen
  const blink = s.blink;
  const ex1 = HX + 3.8, ex2 = HX + 10.3, ey = HY - .5;
  if (blink) {
    ctx.strokeStyle = INK; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(ex1 - 1.8, ey); ctx.lineTo(ex1 + 1.8, ey); ctx.moveTo(ex2 - 1.6, ey); ctx.lineTo(ex2 + 1.6, ey); ctx.stroke();
  } else {
    ctx.fillStyle = '#fff'; ctx.strokeStyle = INK; ctx.lineWidth = .8;
    ctx.beginPath(); ctx.ellipse(ex1, ey, 2.4, 2.7, 0, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(ex2, ey, 2.1, 2.5, 0, 0, TAU); ctx.fill(); ctx.stroke();
    const pr = mood > .6 ? .95 : 1.35;
    ctx.fillStyle = '#5a3d22'; ctx.beginPath(); ctx.arc(ex1 + .8, ey + .2, pr * 1.25, 0, TAU); ctx.arc(ex2 + .7, ey + .2, pr * 1.2, 0, TAU); ctx.fill();
    ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(ex1 + .8, ey + .2, pr * .7, 0, TAU); ctx.arc(ex2 + .7, ey + .2, pr * .65, 0, TAU); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(ex1 + 1.3, ey - .4, .45, 0, TAU); ctx.arc(ex2 + 1.2, ey - .4, .4, 0, TAU); ctx.fill();
    // ooglid-schaduw
    ctx.strokeStyle = 'rgba(80,40,30,.35)'; ctx.lineWidth = .8;
    ctx.beginPath(); ctx.arc(ex1, ey + .3, 2.6, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke(); ctx.beginPath(); ctx.arc(ex2, ey + .3, 2.3, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();
  }
  // wenkbrauwen
  ctx.strokeStyle = '#231a16'; ctx.lineWidth = 1.8;
  const tilt = mood * 2.6 - .4;
  ctx.beginPath(); ctx.moveTo(ex1 - 2.8, ey - 4 - tilt * .3); ctx.lineTo(ex1 + 2.4, ey - 4 + tilt);
  ctx.moveTo(ex2 - 2, ey - 3.8 + tilt); ctx.lineTo(ex2 + 2.6, ey - 3.8 - tilt * .3); ctx.stroke();
  // neus
  ctx.fillStyle = 'rgba(150,80,55,.25)'; ctx.beginPath(); ctx.ellipse(HX + 12.6, HY + 4.4, 2.2, 1.2, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.beginPath(); ctx.ellipse(HX + 13.2, HY + 1.8, .8, 1.2, 0, 0, TAU); ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(HX + 12.5, HY + .5); ctx.quadraticCurveTo(HX + 15.6, HY + 4.5, HX + 12.2, HY + 5.2); ctx.stroke();
  // mond
  const talk = clamp(s.talk || 0, 0, 1);
  ctx.fillStyle = '#4a1010'; ctx.strokeStyle = INK; ctx.lineWidth = 1;
  if (talk > .05) {
    ctx.beginPath(); ctx.ellipse(HX + 8.5, HY + 8.6, 3, .7 + talk * 2.8, 0, 0, TAU); ctx.fill(); ctx.stroke();
    if (talk > .4) { ctx.fillStyle = '#fff'; ctx.fillRect(HX + 6.3, HY + 8.6 - .7 - talk * 2.8 + .6, 4.4, 1); }
  } else {
    ctx.beginPath();
    if (mood > .3) { ctx.moveTo(HX + 6, HY + 9.4); ctx.quadraticCurveTo(HX + 8.5, HY + 7.6, HX + 11, HY + 9.4); }
    else { ctx.moveTo(HX + 5.8, HY + 8); ctx.quadraticCurveTo(HX + 8.8, HY + 10.4, HX + 11.4, HY + 7.6); }
    ctx.stroke();
  }
  if (!crew) {
  // koptelefoon in de nek
  ctx.strokeStyle = '#111'; ctx.lineWidth = 2.2;
  ctx.beginPath(); ctx.ellipse(HX - .5, HY + 15.5, 10, 4.5, 0, .1, Math.PI - .1); ctx.stroke();
  ctx.fillStyle = '#1b1b20'; ctx.strokeStyle = INK; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.ellipse(HX + 8.5, HY + 15, 3.4, 4.2, .4, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.fillStyle = YEL; ctx.beginPath(); ctx.ellipse(HX + 8.8, HY + 15, 1.6, 2.2, .4, 0, TAU); ctx.fill();
  ctx.fillStyle = '#1b1b20'; ctx.beginPath(); ctx.ellipse(HX - 9, HY + 14.5, 2.6, 4, -.4, 0, TAU); ctx.fill(); ctx.stroke();
  }
  // zweet / stoom
  if (s.pose === 'work' || s.pose === 'wipe' || s.pose === 'climb') {
    const k = (t * 1.3) % 1;
    ctx.fillStyle = 'rgba(140,200,255,.9)';
    ctx.beginPath(); ctx.ellipse(HX - 6, HY - 2 + k * 10, 1.2, 1.8, 0, 0, TAU); ctx.fill();
  }
  if (mood > .55) {
    for (let i = 0; i < 3; i++) {
      const k = (t * .9 + i / 3) % 1;
      ctx.fillStyle = `rgba(235,235,235,${(1 - k) * .75 * (mood - .45) * 2})`;
      ctx.beginPath(); ctx.arc(HX - 10 - k * 4 + Math.sin(t * 5 + i) * 1.5, HY - 6 - k * 16, 2 + k * 4, 0, TAU); ctx.fill();
    }
  }

  // ---- nabije arm (links, vóór het lijf)
  let hf;
  if (crew) {
    hf = arm(ctx, SFX, SFY, aF, eF, LA, LB, { w0: 6, w1: 5, w2: 4.1, col: '#1b1b20', col2: '#e2a983', light: '#ffe4cc', seamless: true });
    // korte mouw
    ctx.fillStyle = '#1b1b20'; ctx.strokeStyle = INK; ctx.lineWidth = 1.2;
    const mx = SFX + Math.sin(aF) * LA * .55, my = SFY + Math.cos(aF) * LA * .55;
    ctx.beginPath(); ctx.arc(mx, my, 3.9, 0, TAU); ctx.fill();
  } else {
    hf = arm(ctx, SFX, SFY, aF, eF, LA, LB, { w0: 7.6, w1: 6.2, w2: 5.3, col: '#e9eaee', light: '#ffffff', shade: '#9ea3ad', seamless: true });
    // manchet
    const cx = hf[3] + (hf[0] - hf[3]) * .84, cy = hf[4] + (hf[1] - hf[4]) * .84;
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(-hf[2]);
    ctx.fillStyle = '#d3d6dc'; ctx.strokeStyle = INK; ctx.lineWidth = .9;
    ctx.beginPath(); ctx.rect(-3, -1.1, 6, 2.2); ctx.fill(); ctx.stroke();
    ctx.restore();
  }
  if (s.tool) drawTool(ctx, s.tool, hf[0], hf[1], hf[2], t);
  hand(ctx, hf[0], hf[1], hf[2], f, s.pose === 'thumb');
  ctx.restore();
  // handpositie in wereldcoördinaten (voor spuitwolk, vonken)
  const hx = s.x + f * hf[0] * u, hy = s.y + (hf[1] + bob) * u;
  return { hx, hy, hbx: s.x + f * hb[0] * u, hby: s.y + (hb[1] + bob) * u };
}

// Tekstwolk. Boos = gele explosie, normaal = witte wolk.
// Afmetingen van een tekstwolk, inclusief de punten van de boze explosie / het staartje.
export function bubbleBox(ctx, text, size, angry) {
  ctx.save(); ctx.font = `${size}px ${FONT_IMPACT}`;
  const maxW = size * 11, words = text.split(' '), lines = []; let cur = '';
  for (const w of words) { const t = cur ? cur + ' ' + w : w; if (ctx.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t; }
  if (cur) lines.push(cur);
  const tw = Math.max(...lines.map(l => ctx.measureText(l).width));
  ctx.restore();
  const lh = size * 1.12, pad = size * (angry ? .9 : .6);
  const bw = tw + pad * 2, bh = lines.length * lh + pad * 1.4;
  const ew = angry ? (bw * 1.08 + size * .6) * 1.22 : bw + 4;
  const eh = angry ? (bh * 1.1 + size * .7) * 1.22 : bh + size * .75 + 4;
  return { bw, bh, ew, eh };
}

export function drawBubble(ctx, x, y, text, size, angry, alpha = 1, scale = 1, bounds = null, strict = false) {
  ctx.save();
  ctx.font = `${size}px ${FONT_IMPACT}`;
  const maxW = size * 11;
  const words = text.split(' ');
  const lines = []; let cur = '';
  for (const w of words) {
    const test = cur ? cur + ' ' + w : w;
    if (ctx.measureText(test).width > maxW && cur) { lines.push(cur); cur = w; } else cur = test;
  }
  if (cur) lines.push(cur);
  const lh = size * 1.12;
  const tw = Math.max(...lines.map(l => ctx.measureText(l).width));
  const pad = size * (angry ? .9 : .6);
  const bw = tw + pad * 2, bh = lines.length * lh + pad * 1.4;
  let bx = x - bw / 2, by = y - bh - size * .9;
  if (bounds && strict) {
    // hele wolk (incl. punten/staartje) binnen het LED-vlak houden
    const { ew, eh } = bubbleBox(ctx, text, size, angry);
    const offY = angry ? 0 : -size * .35; // staartje zit onder de wolk
    let cx0 = bx + bw / 2, cy0 = by + bh / 2;
    const bwid = bounds[2] - bounds[0], bhei = bounds[3] - bounds[1];
    cx0 = ew >= bwid ? (bounds[0] + bounds[2]) / 2 : clamp(cx0, bounds[0] + ew / 2, bounds[2] - ew / 2);
    cy0 = eh >= bhei ? (bounds[1] + bounds[3]) / 2 + offY : clamp(cy0, bounds[1] + eh / 2 + offY, bounds[3] - eh / 2 + offY);
    bx = cx0 - bw / 2; by = cy0 - bh / 2;
  } else if (bounds) {
    bx = clamp(bx, bounds[0] + 4, bounds[2] - bw - 4);
    by = Math.max(by, bounds[1] + 4);
  }
  const cx = bx + bw / 2, cy = by + bh / 2;
  ctx.globalAlpha = alpha;
  ctx.translate(cx, cy); ctx.scale(scale, scale); ctx.translate(-cx, -cy);
  ctx.lineWidth = Math.max(2, size * .12); ctx.strokeStyle = INK; ctx.lineJoin = 'round';
  if (angry) {
    ctx.fillStyle = YEL;
    ctx.beginPath();
    const n = 18;
    for (let i = 0; i <= n; i++) {
      const a = i / n * TAU;
      const r = i % 2 ? 1.0 : 1.22;
      const px = cx + Math.cos(a) * (bw / 2 * 1.08 + size * .3) * r;
      const py = cy + Math.sin(a) * (bh / 2 * 1.1 + size * .35) * r;
      i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
    }
    ctx.closePath(); ctx.fill(); ctx.stroke();
  } else {
    ctx.fillStyle = '#fff';
    const r = size * .5;
    ctx.beginPath();
    ctx.moveTo(bx + r, by); ctx.arcTo(bx + bw, by, bx + bw, by + bh, r); ctx.arcTo(bx + bw, by + bh, bx, by + bh, r);
    const tx = clamp(x, bx + r * 2, bx + bw - r * 2);
    ctx.lineTo(tx + size * .35, by + bh); ctx.lineTo(clamp(x, bx, bx + bw), by + bh + size * .7); ctx.lineTo(tx - size * .25, by + bh);
    ctx.arcTo(bx, by + bh, bx, by, r); ctx.arcTo(bx, by, bx + bw, by, r); ctx.closePath();
    ctx.fill(); ctx.stroke();
  }
  ctx.fillStyle = INK; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  lines.forEach((l, i) => ctx.fillText(l, cx, by + pad * .7 + lh * (i + .5)));
  ctx.restore();
}
