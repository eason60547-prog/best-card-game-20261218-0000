// Ember Lanes — sound. One job: tiny WebAudio synth, no audio files.
// Every effect is oscillators + gain envelopes, created on first user input.

let ctx = null;
let muted = false;

function ensureCtx() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) ctx = new AC();
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
  return ctx;
}

export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }

// One pitched blip with a soft attack and exponential decay.
function tone(freq, { type = 'sine', dur = 0.16, gain = 0.14, delay = 0, slideTo = null } = {}) {
  if (muted || !ensureCtx()) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  amp.gain.setValueAtTime(0.0001, t0);
  amp.gain.exponentialRampToValueAtTime(gain, t0 + 0.015);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(amp).connect(ctx.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

// Short filtered noise burst for impacts and card snaps.
function noise({ dur = 0.12, gain = 0.1, delay = 0, freq = 1400 } = {}) {
  if (muted || !ensureCtx()) return;
  const t0 = ctx.currentTime + delay;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = freq;
  const amp = ctx.createGain();
  amp.gain.value = gain;
  src.connect(filter).connect(amp).connect(ctx.destination);
  src.start(t0);
}

export const sfx = {
  select() { tone(660, { type: 'triangle', dur: 0.07, gain: 0.06 }); },
  deal() { noise({ dur: 0.09, gain: 0.07, freq: 2200 }); },
  play() { noise({ dur: 0.1, gain: 0.12, freq: 900 }); tone(392, { type: 'triangle', dur: 0.14, gain: 0.1 }); },
  spell() { tone(880, { type: 'sine', dur: 0.3, gain: 0.1, slideTo: 1760 }); tone(1320, { dur: 0.24, gain: 0.06, delay: 0.07 }); },
  attack() { noise({ dur: 0.16, gain: 0.16, freq: 500 }); tone(140, { type: 'square', dur: 0.14, gain: 0.07, slideTo: 70 }); },
  hurt() { tone(220, { type: 'sawtooth', dur: 0.18, gain: 0.08, slideTo: 110 }); },
  heal() { [523, 659, 784].forEach((f, i) => tone(f, { type: 'sine', dur: 0.22, gain: 0.08, delay: i * 0.09 })); },
  death() { tone(330, { type: 'triangle', dur: 0.35, gain: 0.1, slideTo: 82 }); noise({ dur: 0.2, gain: 0.08, freq: 350 }); },
  turn() { tone(494, { type: 'triangle', dur: 0.12, gain: 0.08 }); tone(740, { type: 'triangle', dur: 0.16, gain: 0.08, delay: 0.1 }); },
  denied() { tone(185, { type: 'square', dur: 0.12, gain: 0.05 }); },
  win() { [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, { type: 'triangle', dur: 0.34, gain: 0.12, delay: i * 0.16 })); },
  loss() { [392, 370, 330, 262].forEach((f, i) => tone(f, { type: 'triangle', dur: 0.42, gain: 0.11, delay: i * 0.24 })); },
};
