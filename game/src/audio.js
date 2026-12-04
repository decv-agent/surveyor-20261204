// Tiny WebAudio synth: every sound is generated, no audio assets.
export function createAudio() {
  let ctx = null;
  const audio = { muted: false };
  function ensure() {
    if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; } }
    if (ctx && ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  function tone(freq, dur, type = 'sine', gain = 0.12, slideTo = null, delay = 0) {
    if (audio.muted) return;
    const ac = ensure(); if (!ac) return;
    const t0 = ac.currentTime + delay;
    const osc = ac.createOscillator(); const g = ac.createGain();
    osc.type = type; osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    g.gain.setValueAtTime(gain, t0); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g); g.connect(ac.destination); osc.start(t0); osc.stop(t0 + dur + 0.02);
  }
  audio.resume = () => ensure();
  audio.toggleMute = () => { audio.muted = !audio.muted; return audio.muted; };
  audio.playScanPing = () => { tone(880, 0.35, 'sine', 0.1, 1320); tone(1760, 0.2, 'sine', 0.05, null, 0.06); };
  audio.playDiscoveryChime = () => { tone(523, 0.4, 'triangle', 0.12); tone(659, 0.4, 'triangle', 0.12, null, 0.09); tone(784, 0.55, 'triangle', 0.13, null, 0.18); };
  audio.playPickup = () => tone(990, 0.14, 'square', 0.06, 1480);
  audio.playDock = () => { tone(220, 0.3, 'triangle', 0.12, 180); tone(330, 0.25, 'sine', 0.08, null, 0.12); };
  audio.playUpgrade = () => { tone(440, 0.18, 'square', 0.07); tone(660, 0.18, 'square', 0.07, null, 0.08); tone(880, 0.3, 'square', 0.08, null, 0.16); };
  audio.playAlarm = () => { tone(196, 0.22, 'sawtooth', 0.07); tone(196, 0.22, 'sawtooth', 0.07, null, 0.28); };
  audio.playThud = () => tone(90, 0.25, 'sine', 0.16, 55);
  return audio;
}
