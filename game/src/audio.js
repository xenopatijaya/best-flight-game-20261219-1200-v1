// Synthesized WebAudio: engine hum, ring chime, crate drop, touchdown thump.
let ac = null, engineOsc = null, engineGain = null, muted = false;
export function initAudio() {
  if (ac) { ac.resume?.(); return; }
  try {
    ac = new (window.AudioContext || window.webkitAudioContext)();
    engineOsc = ac.createOscillator(); engineOsc.type = 'sawtooth';
    const filter = ac.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 420;
    engineGain = ac.createGain(); engineGain.gain.value = 0;
    engineOsc.connect(filter).connect(engineGain).connect(ac.destination);
    engineOsc.start();
  } catch { ac = null; }
}
export function setMuted(m) { muted = m; if (engineGain) engineGain.gain.value = 0; }
export function engineSound(throttle, boosting, flying) {
  if (!ac || !engineOsc) return;
  const t = ac.currentTime;
  engineOsc.frequency.setTargetAtTime(52 + throttle * 88 + (boosting ? 34 : 0), t, 0.08);
  engineGain.gain.setTargetAtTime(muted || !flying ? 0 : 0.028 + throttle * 0.05, t, 0.1);
}
function tone(freq, dur, type = 'sine', vol = 0.16, slide = 0) {
  if (!ac || muted) return;
  const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime;
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(ac.destination); o.start(); o.stop(t + dur);
}
export const sfx = {
  ring: (clean) => { tone(clean ? 1180 : 880, 0.28, 'sine', 0.18); if (clean) setTimeout(() => tone(1560, 0.34, 'sine', 0.16), 90); },
  drop: () => tone(520, 0.5, 'sine', 0.12, -340),
  hit: () => { tone(660, 0.22, 'triangle', 0.2); setTimeout(() => tone(990, 0.36, 'triangle', 0.2), 110); },
  miss: () => tone(220, 0.4, 'triangle', 0.14, -90),
  thump: () => tone(74, 0.34, 'sine', 0.3, -30),
  crash: () => tone(120, 0.7, 'sawtooth', 0.22, -80),
  click: () => tone(740, 0.07, 'triangle', 0.1),
  shutter: () => { tone(1900, 0.05, 'square', 0.1); setTimeout(() => tone(1250, 0.07, 'square', 0.09), 70); },
  radio: () => { tone(1320, 0.06, 'sine', 0.07); setTimeout(() => tone(990, 0.08, 'sine', 0.06), 90); },
  douse: () => { tone(420, 0.5, 'sine', 0.2, -260); setTimeout(() => tone(880, 0.3, 'triangle', 0.16), 160); },
  scoop: () => tone(300, 0.4, 'triangle', 0.12, 420),
  flap: () => tone(560, 0.12, 'triangle', 0.12, -140),
};
