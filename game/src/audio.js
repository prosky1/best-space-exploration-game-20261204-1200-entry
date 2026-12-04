// Tiny WebAudio synth: thrust hum, scan ping, discovery chime, landing thud,
// plus per-zone ambience pads (title shimmer, deep-space drone, surface wind).
export function createAudio() {
  let ctx = null;
  let thrustOsc = null;
  let thrustGain = null;
  let zoneGains = null;
  const ensure = () => {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  };
  const tone = (freq, dur, type = 'sine', vol = 0.12, slideTo = null) => {
    const c = ensure();
    if (!c) return;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, c.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, c.currentTime + dur);
    gain.gain.setValueAtTime(vol, c.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + dur);
    osc.connect(gain).connect(c.destination);
    osc.start();
    osc.stop(c.currentTime + dur);
  };
  // Ambience graph: three zone buses, each with its own pad voices,
  // crossfaded by ramping gains. Built lazily on first setZone call.
  const buildAmbience = (c) => {
    zoneGains = {};
    const pad = (freqs, type, cutoff, level) => {
      const g = c.createGain();
      g.gain.value = 0;
      const filter = c.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = cutoff;
      filter.connect(g).connect(c.destination);
      for (const f of freqs) {
        const o = c.createOscillator();
        o.type = type;
        o.frequency.value = f;
        o.connect(filter);
        o.start();
      }
      // Slow breathing LFO on the filter so the pad never sits still.
      const lfo = c.createOscillator();
      lfo.frequency.value = 0.07;
      const lfoGain = c.createGain();
      lfoGain.gain.value = cutoff * 0.35;
      lfo.connect(lfoGain).connect(filter.frequency);
      lfo.start();
      return { gain: g, level };
    };
    zoneGains.title = pad([220, 277.18, 329.63], 'triangle', 900, 0.035);
    zoneGains.space = pad([55, 82.41, 110], 'sine', 320, 0.055);
    zoneGains.surface = pad([98, 146.83], 'triangle', 520, 0.04);
    // Surface wind: looped noise through a wandering bandpass.
    const len = c.sampleRate * 2;
    const buf = c.createBuffer(1, len, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const noise = c.createBufferSource();
    noise.buffer = buf;
    noise.loop = true;
    const bp = c.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 480;
    bp.Q.value = 0.7;
    noise.connect(bp).connect(zoneGains.surface.gain);
    noise.start();
    const windLfo = c.createOscillator();
    windLfo.frequency.value = 0.13;
    const windGain = c.createGain();
    windGain.gain.value = 190;
    windLfo.connect(windGain).connect(bp.frequency);
    windLfo.start();
  };
  const setZone = (zone) => {
    const c = ensure();
    if (!c) return;
    if (!zoneGains) buildAmbience(c);
    for (const [key, node] of Object.entries(zoneGains)) {
      node.gain.gain.setTargetAtTime(key === zone ? node.level : 0, c.currentTime, 0.9);
    }
  };
  return {
    unlock: ensure,
    setZone,
    scanPing: () => tone(880, 0.35, 'sine', 0.1, 1320),
    discovery: () => { tone(659, 0.25, 'triangle', 0.14); setTimeout(() => tone(988, 0.4, 'triangle', 0.14), 120); },
    collect: () => tone(523, 0.18, 'square', 0.07, 784),
    landing: () => tone(120, 0.5, 'sine', 0.2, 55),
    jump: () => tone(196, 0.6, 'sawtooth', 0.08, 784),
    alarm: () => tone(220, 0.3, 'square', 0.1, 180),
    setThrust: (on) => {
      const c = ensure();
      if (!c) return;
      if (on && !thrustOsc) {
        thrustOsc = c.createOscillator();
        thrustGain = c.createGain();
        thrustOsc.type = 'sawtooth';
        thrustOsc.frequency.value = 55;
        thrustGain.gain.value = 0.03;
        thrustOsc.connect(thrustGain).connect(c.destination);
        thrustOsc.start();
      } else if (!on && thrustOsc) {
        thrustOsc.stop();
        thrustOsc = null;
        thrustGain = null;
      }
    },
  };
}
