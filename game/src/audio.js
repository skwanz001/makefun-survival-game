// Sound, synthesized live with WebAudio: no audio files, no network, and
// nothing to load. Everything is a short oscillator or filtered-noise burst,
// started only after the player's first key or click (browsers demand a
// gesture before audio may play).
let ctx = null;
let master = null;
let muted = false;

function ensure() {
  if (ctx) return ctx;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.25;
    master.connect(ctx.destination);
  } catch {
    return null;
  }
  return ctx;
}

// Unlock audio on the first gesture; safe to call from any handler.
export function unlockAudio() {
  const c = ensure();
  if (c && c.state === 'suspended') c.resume().catch(() => {});
}

function tone(freq, dur, type, vol, slideTo) {
  if (muted) return;
  const c = ensure();
  if (!c || c.state !== 'running') return;
  const t = c.currentTime;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g);
  g.connect(master);
  o.start(t);
  o.stop(t + dur + 0.02);
}

function noise(dur, vol, filterFreq) {
  if (muted) return;
  const c = ensure();
  if (!c || c.state !== 'running') return;
  const t = c.currentTime;
  const len = Math.max(1, Math.floor(c.sampleRate * dur));
  const buf = c.createBuffer(1, len, c.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = c.createBufferSource();
  src.buffer = buf;
  const f = c.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.value = filterFreq;
  const g = c.createGain();
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  src.connect(f);
  f.connect(g);
  g.connect(master);
  src.start(t);
}

export const sfx = {
  chop() { noise(0.08, 0.5, 900); tone(140, 0.08, 'triangle', 0.4, 70); },
  pickup() { tone(660, 0.09, 'sine', 0.35, 990); },
  build() { tone(220, 0.12, 'square', 0.18, 330); tone(440, 0.1, 'sine', 0.2); },
  eat() { tone(520, 0.1, 'sine', 0.3, 380); },
  cook() { noise(0.25, 0.3, 2400); tone(880, 0.2, 'sine', 0.2, 1320); },
  hurt() { tone(180, 0.25, 'sawtooth', 0.35, 60); noise(0.15, 0.3, 500); },
  wraithDie() { tone(320, 0.35, 'sawtooth', 0.25, 50); noise(0.3, 0.25, 700); },
  dusk() { tone(196, 0.6, 'sine', 0.3, 98); tone(147, 0.8, 'sine', 0.22, 73); },
  dawn() { tone(523, 0.25, 'sine', 0.25); setTimeout(() => tone(659, 0.25, 'sine', 0.25), 140); setTimeout(() => tone(784, 0.4, 'sine', 0.28), 280); },
  fireOut() { noise(0.5, 0.35, 400); tone(120, 0.5, 'sine', 0.3, 40); },
  win() { [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, 0.35, 'sine', 0.28), i * 160)); },
};

export function toggleMute() {
  muted = !muted;
  return muted;
}
