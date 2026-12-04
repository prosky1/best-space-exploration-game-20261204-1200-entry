// Tiny WebAudio synth: thrust hum, scan ping, discovery chime, landing thud.
export function createAudio() {
  let ctx = null;
  let thrustOsc = null;
  let thrustGain = null;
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
  return {
    unlock: ensure,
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
