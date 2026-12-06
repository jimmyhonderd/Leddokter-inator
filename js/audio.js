// Alle geluid wordt live gegenereerd met Web Audio — geen bestanden nodig.
let ac = null, master = null;
let muted = false;
try { muted = localStorage.getItem('ldi_muted') === '1'; } catch (e) {}

export function initAudio() {
  try {
    if (!ac) {
      ac = new (window.AudioContext || window.webkitAudioContext)();
      master = ac.createGain();
      master.gain.value = muted ? 0 : 0.55;
      const comp = ac.createDynamicsCompressor();
      master.connect(comp); comp.connect(ac.destination);
    }
    if (ac.state === 'suspended') ac.resume();
  } catch (e) {}
}
export function isMuted() { return muted; }
export function setMuted(m) {
  muted = m;
  try { localStorage.setItem('ldi_muted', m ? '1' : '0'); } catch (e) {}
  if (master) master.gain.value = m ? 0 : 0.55;
}

function ok() { return ac && ac.state === 'running' && !muted; }

function tone(freq, dur, type = 'sine', vol = 0.3, slide = 0, when = 0) {
  if (!ok()) return;
  const t = ac.currentTime + when;
  const o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq + slide), t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(master);
  o.start(t); o.stop(t + dur + 0.02);
}

let noiseBuf = null;
function getNoise() {
  if (!noiseBuf) {
    noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  return noiseBuf;
}
function noise(dur, vol, freq, ftype = 'lowpass', when = 0, q = 1, sweepTo = 0) {
  if (!ok()) return;
  const t = ac.currentTime + when;
  const s = ac.createBufferSource(); s.buffer = getNoise();
  s.playbackRate.value = 0.8 + Math.random() * 0.4;
  const f = ac.createBiquadFilter(); f.type = ftype; f.frequency.setValueAtTime(freq, t); f.Q.value = q;
  if (sweepTo) f.frequency.exponentialRampToValueAtTime(sweepTo, t + dur);
  const g = ac.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f); f.connect(g); g.connect(master);
  s.start(t, Math.random()); s.stop(t + dur + 0.05);
}

export const sfx = {
  select() { tone(700, .07, 'square', .07); tone(1050, .06, 'sine', .08, 0, .03); },
  move() { noise(.2, .12, 900, 'bandpass', 0, 2, 3500); },
  land() { tone(180, .1, 'sine', .25, -80); noise(.05, .08, 1500); },
  bad() { tone(160, .18, 'sawtooth', .12, -50); tone(120, .2, 'square', .06, -30, .05); },
  complete() { [880, 1175, 1568].forEach((f, i) => tone(f, .22, 'triangle', .13, 0, i * .06)); noise(.3, .05, 6000, 'highpass', .1); },
  win() {
    [523, 659, 784, 1046, 1318].forEach((f, i) => { tone(f, .3, 'square', .06, 0, i * .09); tone(f, .4, 'triangle', .12, 0, i * .09); });
    noise(.8, .06, 8000, 'highpass', .45);
  },
  undo() { tone(500, .08, 'sine', .1, -200); },
  thrown() { noise(.45, .1, 600, 'bandpass', 0, 3, 2400); },
  splat() { noise(.3, .35, 800, 'lowpass', 0, 1, 200); tone(110, .22, 'sine', .3, -70); },
  smash() { noise(.45, .35, 3500, 'highpass', 0, 1); for (let i = 0; i < 5; i++) tone(2000 + Math.random() * 3000, .08, 'triangle', .04, 0, Math.random() * .2); },
  zap() { for (let i = 0; i < 6; i++) tone(80 + Math.random() * 900, .06, 'sawtooth', .12, Math.random() * 400, i * .045); noise(.3, .2, 3000, 'bandpass', 0, 4); },
  fire() { noise(.9, .2, 500, 'lowpass', 0, 1, 1800); },
  spray() { noise(1.4, .18, 5000, 'highpass', 0, .7); },
  wipe() { noise(.18, .08, 2500, 'bandpass', 0, 2); },
  smack() { tone(240, .07, 'square', .2, -150); noise(.07, .25, 3000, 'bandpass', 0, 2); tone(2600, .05, 'sine', .05, 0, .01); },
  clunk() { tone(70, .2, 'sine', .45, -25); noise(.12, .2, 500); tone(1400, .04, 'square', .03, 0, .02); },
  step() { noise(.04, .04, 700); },
  power() { tone(50, 1.2, 'sawtooth', .15, 60); tone(100, 1.2, 'square', .05, 120); noise(.15, .3, 1500, 'bandpass', 0, 2); },
  boot() { tone(1200, .05, 'square', .04); },
  pop() { tone(500, .08, 'sine', .15, 600); },
  // Gebrabbel als stem: hoe bozer hoe lager en ruwer
  babble(len = 8, anger = 0.5) {
    if (!ok()) return;
    const n = Math.min(14, Math.max(3, len));
    let when = 0;
    for (let i = 0; i < n; i++) {
      const d = 0.055 + Math.random() * 0.05;
      const base = (anger > .6 ? 95 : 130) + Math.random() * 70;
      const t = ac.currentTime + when;
      const o = ac.createOscillator(); o.type = anger > .4 ? 'sawtooth' : 'square';
      o.frequency.setValueAtTime(base * (1 + anger * .3), t);
      o.frequency.linearRampToValueAtTime(base * (0.75 + Math.random() * .5), t + d);
      const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 600 + Math.random() * 1400; f.Q.value = 3;
      const g = ac.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.22 + anger * .12, t + .01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      o.connect(f); f.connect(g); g.connect(master);
      o.start(t); o.stop(t + d + .02);
      when += d + 0.012 + (Math.random() < .15 ? .06 : 0);
    }
  }
};
