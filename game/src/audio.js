// Sound, all made on the fly with Web Audio (no sound files): the crowd's murmur that swells near
// goal, its roar on a goal and groan at a near miss, the referee's whistle, and the thud of a kick.

export function createAudio() {
  return { ctx: null, crowd: null, crowdGain: null, master: null, muted: false };
}

/** Start the audio graph; browsers allow this only after the player has clicked or pressed a key. */
export function startAudio(a) {
  if (a.ctx) {
    if (a.ctx.state === 'suspended') a.ctx.resume();
    return;
  }
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return;
  const ctx = new Ctx();
  a.ctx = ctx;
  a.master = ctx.createGain();
  a.master.gain.value = 0.7;
  a.master.connect(ctx.destination);
  // Crowd bed: two seconds of brown-ish noise, looped through a band-pass.
  const len = ctx.sampleRate * 2;
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i += 1) {
    last = (last + 0.04 * (Math.random() * 2 - 1)) * 0.985;
    data[i] = last * 6;
  }
  const src = ctx.createBufferSource();
  src.buffer = buf;
  src.loop = true;
  const band = ctx.createBiquadFilter();
  band.type = 'bandpass';
  band.frequency.value = 520;
  band.Q.value = 0.6;
  a.crowdGain = ctx.createGain();
  a.crowdGain.gain.value = 0.05;
  src.connect(band).connect(a.crowdGain).connect(a.master);
  src.start();
  a.crowd = { src, band };
}

/** Each frame: the crowd's level follows the match's excitement. */
export function setCrowdLevel(a, excitement) {
  if (!a.ctx || a.muted) return;
  const t = a.ctx.currentTime;
  a.crowdGain.gain.setTargetAtTime(0.04 + excitement * 0.22, t, 0.25);
  a.crowd.band.frequency.setTargetAtTime(420 + excitement * 500, t, 0.3);
}

function tone(a, freq, dur, type, vol, slide = 0) {
  const ctx = a.ctx;
  const t = ctx.currentTime;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq * slide), t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(a.master);
  o.start(t);
  o.stop(t + dur + 0.02);
}

function whistle(a, long) {
  const ctx = a.ctx;
  const t = ctx.currentTime;
  const blasts = long ? [0, 0.35, 0.7] : [0];
  for (const at of blasts) {
    const o = ctx.createOscillator();
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    const g = ctx.createGain();
    o.type = 'sine';
    o.frequency.value = 2650;
    lfo.frequency.value = 28;
    lfoGain.gain.value = 90;
    lfo.connect(lfoGain).connect(o.frequency);
    const dur = long && at === 0.7 ? 0.7 : 0.26;
    g.gain.setValueAtTime(0, t + at);
    g.gain.linearRampToValueAtTime(0.12, t + at + 0.02);
    g.gain.setValueAtTime(0.12, t + at + dur - 0.05);
    g.gain.linearRampToValueAtTime(0, t + at + dur);
    o.connect(g).connect(a.master);
    o.start(t + at);
    lfo.start(t + at);
    o.stop(t + at + dur + 0.05);
    lfo.stop(t + at + dur + 0.05);
  }
}

/** A swell of the crowd bed: a roar for a goal, a shorter one for a near miss. */
function swell(a, peak, dur) {
  const g = a.crowdGain.gain;
  const t = a.ctx.currentTime;
  g.cancelScheduledValues(t);
  g.setValueAtTime(g.value, t);
  g.linearRampToValueAtTime(peak, t + 0.15);
  g.setTargetAtTime(0.08, t + dur, 0.8);
}

/** Play the sounds for this frame's match events. */
export function playEvents(a, events) {
  if (!a.ctx || a.muted) return;
  for (const e of events) {
    if (e.type === 'kick') tone(a, e.soft ? 140 : 110, 0.09, 'triangle', e.soft ? 0.25 : 0.4, 0.5);
    else if (e.type === 'shot') {
      tone(a, 95, 0.14, 'triangle', 0.6, 0.4);
      swell(a, 0.3, 0.8);
    } else if (e.type === 'goal') {
      swell(a, 0.75, 2.8);
      whistle(a, false);
    } else if (e.type === 'whistle') whistle(a, !!e.end);
    else if (e.type === 'woodwork') {
      tone(a, 880, 0.35, 'square', 0.12, 0.98);
      swell(a, 0.45, 1);
    } else if (e.type === 'save' || e.type === 'nearmiss') swell(a, 0.4, 0.9);
    else if (e.type === 'tackle') tone(a, 80, 0.08, 'sawtooth', 0.15, 0.6);
  }
}
