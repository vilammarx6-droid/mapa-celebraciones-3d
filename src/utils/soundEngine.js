// Pure Web Audio API reactive & warm sound engine (0 external MP3 files)
// Unlocks cleanly on first pointerdown/keydown gesture and respects user ON/OFF toggle.

let audioCtx = null;
let masterGain = null;
let soundEnabled = true;
let audioUnlocked = false;
let ambientNodes = null;
let lastPointChimeAt = 0;
let pulseTimer = null;

const listeners = new Set();

function notifyListeners(pulsing = false) {
  const snapshot = {
    enabled: soundEnabled,
    unlocked: audioUnlocked,
    pulsing,
  };
  listeners.forEach((fn) => {
    try {
      fn(snapshot);
    } catch {
      // ignore subscriber errors
    }
  });
}

function triggerWavePulse(durationMs = 650) {
  if (!soundEnabled || !audioUnlocked) return;
  notifyListeners(true);
  if (pulseTimer) clearTimeout(pulseTimer);
  pulseTimer = setTimeout(() => notifyListeners(false), durationMs);
}

export function subscribeSoundState(cb) {
  listeners.add(cb);
  cb({ enabled: soundEnabled, unlocked: audioUnlocked, pulsing: false });
  return () => listeners.delete(cb);
}

export function isSoundEnabled() {
  return soundEnabled;
}

function ensureCtx() {
  if (typeof window === 'undefined') return null;
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) return null;
  if (!audioCtx) {
    audioCtx = new AudioContextClass();
    masterGain = audioCtx.createGain();
    masterGain.gain.setValueAtTime(soundEnabled ? 0.85 : 0.0001, audioCtx.currentTime);
    masterGain.connect(audioCtx.destination);
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function startAmbientPad() {
  const ctx = ensureCtx();
  if (!ctx || !masterGain || !soundEnabled || ambientNodes) return;

  const now = ctx.currentTime;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(360, now);

  const padGain = ctx.createGain();
  padGain.gain.setValueAtTime(0.0001, now);
  padGain.gain.linearRampToValueAtTime(0.026, now + 1.8);

  // Subtle slow warm breathing LFO on filter cutoff
  const lfo = ctx.createOscillator();
  const lfoGain = ctx.createGain();
  lfo.frequency.setValueAtTime(0.12, now);
  lfoGain.gain.setValueAtTime(75, now);
  lfo.connect(lfoGain);
  lfoGain.connect(filter.frequency);
  lfo.start(now);

  filter.connect(padGain);
  padGain.connect(masterGain);

  // Warm cozy Cmaj9 chord: C3, G3, B3, D4
  const freqs = [130.81, 196.0, 246.94, 293.66];
  const oscs = freqs.map((freq, i) => {
    const osc = ctx.createOscillator();
    osc.type = i % 2 === 0 ? 'sine' : 'triangle';
    osc.frequency.setValueAtTime(freq, now);
    const voiceGain = ctx.createGain();
    voiceGain.gain.setValueAtTime(i === 0 ? 0.4 : 0.2, now);
    osc.connect(voiceGain);
    voiceGain.connect(filter);
    osc.start(now);
    return osc;
  });

  ambientNodes = { padGain, oscs, lfo };
}

function stopAmbientPad() {
  if (!ambientNodes || !audioCtx) {
    ambientNodes = null;
    return;
  }
  const { padGain, oscs, lfo } = ambientNodes;
  ambientNodes = null;
  const now = audioCtx.currentTime;
  try {
    padGain.gain.cancelScheduledValues(now);
    padGain.gain.setTargetAtTime(0.0001, now, 0.15);
    setTimeout(() => {
      oscs.forEach((o) => {
        try {
          o.stop();
          o.disconnect();
        } catch {
          // ignore
        }
      });
      try {
        lfo.stop();
        lfo.disconnect();
      } catch {
        // ignore
      }
    }, 450);
  } catch {
    // ignore
  }
}

export function unlockAudio() {
  const ctx = ensureCtx();
  if (!ctx) return false;
  if (ctx.state === 'suspended') {
    ctx.resume().catch(() => {});
  }
  if (!audioUnlocked) {
    audioUnlocked = true;
    if (soundEnabled) {
      startAmbientPad();
    }
    notifyListeners(soundEnabled);
  }
  return true;
}

export function installAutoAudioUnlock() {
  if (typeof window === 'undefined') return () => {};
  const handler = () => {
    unlockAudio();
  };
  window.addEventListener('pointerdown', handler, { passive: true, once: true });
  window.addEventListener('keydown', handler, { passive: true, once: true });
  return () => {
    window.removeEventListener('pointerdown', handler);
    window.removeEventListener('keydown', handler);
  };
}

export function setSoundEnabled(next) {
  soundEnabled = Boolean(next);
  const ctx = ensureCtx();
  if (ctx) {
    audioUnlocked = true;
    if (masterGain) {
      const now = ctx.currentTime;
      masterGain.gain.cancelScheduledValues(now);
      masterGain.gain.setTargetAtTime(soundEnabled ? 0.85 : 0.0001, now, 0.06);
    }
    if (soundEnabled) {
      startAmbientPad();
      playSparkReaction('chispa');
    } else {
      stopAmbientPad();
    }
  }
  notifyListeners(soundEnabled);
  return soundEnabled;
}

export function toggleSound() {
  return setSoundEnabled(!soundEnabled);
}

// 2. Hover / Touch on globe points: warm marimba/crystal pentatonic chime mapped to latitude
const PENTATONIC_SCALE = [
  261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25, 783.99, 880.0,
];

export function playPointChime(lat = 0) {
  if (!soundEnabled) return;
  const ctx = ensureCtx();
  if (!ctx || !masterGain || ctx.state !== 'running') return;

  const nowMs = Date.now();
  if (nowMs - lastPointChimeAt < 65) return;
  lastPointChimeAt = nowMs;

  const clamped = Math.max(-65, Math.min(65, Number(lat) || 0));
  const norm = (clamped + 65) / 130;
  const idx = Math.min(
    PENTATONIC_SCALE.length - 1,
    Math.max(0, Math.floor(norm * PENTATONIC_SCALE.length))
  );
  const freq = PENTATONIC_SCALE[idx];
  const now = ctx.currentTime;

  const fundamental = ctx.createOscillator();
  const harmonic = ctx.createOscillator();
  const gain = ctx.createGain();
  const harmGain = ctx.createGain();

  fundamental.type = 'sine';
  fundamental.frequency.setValueAtTime(freq, now);

  harmonic.type = 'triangle';
  harmonic.frequency.setValueAtTime(freq * 2, now);
  harmGain.gain.setValueAtTime(0.2, now);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(0.095, now + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.42);

  fundamental.connect(gain);
  harmonic.connect(harmGain);
  harmGain.connect(gain);
  gain.connect(masterGain);

  fundamental.start(now);
  harmonic.start(now);
  fundamental.stop(now + 0.45);
  harmonic.stop(now + 0.45);
  triggerWavePulse(420);
}

// 3. Space flight (pointOfView): gentle cosmic wind whoosh
export function playSpaceWhoosh() {
  if (!soundEnabled) return;
  const ctx = ensureCtx();
  if (!ctx || !masterGain || ctx.state !== 'running') return;
  const now = ctx.currentTime;

  const dur = 0.85;
  const bufSize = Math.floor(ctx.sampleRate * dur);
  const buffer = ctx.createBuffer(1, bufSize, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufSize; i++) {
    data[i] = Math.random() * 2 - 1;
  }

  const noise = ctx.createBufferSource();
  noise.buffer = buffer;

  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.Q.setValueAtTime(2.0, now);
  filter.frequency.setValueAtTime(220, now);
  filter.frequency.exponentialRampToValueAtTime(920, now + 0.38);
  filter.frequency.exponentialRampToValueAtTime(280, now + dur);

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(0.085, now + 0.25);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

  noise.connect(filter);
  filter.connect(gain);
  gain.connect(masterGain);
  noise.start(now);
  triggerWavePulse(750);
}

// 4. Quick reaction / happy sparkle sound
export function playSparkReaction(kind = 'chispa') {
  if (!soundEnabled) return;
  const ctx = ensureCtx();
  if (!ctx || !masterGain) return;
  audioUnlocked = true;

  const notesByKind = {
    calor: [523.25, 659.25, 783.99],
    chispa: [659.25, 880.0, 1174.66],
    fiesta: [587.33, 783.99, 1046.5, 1318.51],
  };
  const notes = notesByKind[kind] || notesByKind.chispa;
  const now = ctx.currentTime;

  notes.forEach((freq, i) => {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    const start = now + i * 0.045;
    osc.frequency.setValueAtTime(freq, start);
    g.gain.setValueAtTime(0.0001, start);
    g.gain.linearRampToValueAtTime(0.085, start + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, start + 0.26);
    osc.connect(g);
    g.connect(masterGain);
    osc.start(start);
    osc.stop(start + 0.28);
  });
  triggerWavePulse(480);
}

// Cheerful roulette spin sound for "Viaje Sorpresa"
export function playSurpriseSpin() {
  if (!soundEnabled) return;
  const ctx = ensureCtx();
  if (!ctx || !masterGain) return;
  audioUnlocked = true;

  const now = ctx.currentTime;
  const steps = [392.0, 440.0, 523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];
  steps.forEach((freq, i) => {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    const t = now + i * 0.11;
    osc.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.075, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
    osc.connect(g);
    g.connect(masterGain);
    osc.start(t);
    osc.stop(t + 0.18);
  });
  triggerWavePulse(1150);
}

// 5a. Ascending rocket whistle + festive burst
export function playFlareLaunch() {
  if (!soundEnabled) return;
  const ctx = ensureCtx();
  if (!ctx || !masterGain) return;
  const now = ctx.currentTime;

  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sawtooth';
  osc.frequency.setValueAtTime(190, now);
  osc.frequency.exponentialRampToValueAtTime(1180, now + 0.42);
  gain.gain.setValueAtTime(0.001, now);
  gain.gain.exponentialRampToValueAtTime(0.11, now + 0.08);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.46);
  osc.connect(gain);
  gain.connect(masterGain);
  osc.start(now);
  osc.stop(now + 0.48);

  const chord = [523.25, 659.25, 783.99, 1046.5];
  chord.forEach((freq, idx) => {
    const cOsc = ctx.createOscillator();
    const cGain = ctx.createGain();
    cOsc.type = 'triangle';
    cOsc.frequency.setValueAtTime(freq, now + 0.36 + idx * 0.03);
    cGain.gain.setValueAtTime(0.001, now + 0.36 + idx * 0.03);
    cGain.gain.exponentialRampToValueAtTime(0.08, now + 0.41 + idx * 0.03);
    cGain.gain.exponentialRampToValueAtTime(0.001, now + 1.05 + idx * 0.04);
    cOsc.connect(cGain);
    cGain.connect(masterGain);
    cOsc.start(now + 0.36 + idx * 0.03);
    cOsc.stop(now + 1.1 + idx * 0.04);
  });
  triggerWavePulse(1100);
}

// Subtle spatial shimmer for multiplayer incoming flares
export function playSpatialChime() {
  if (!soundEnabled) return;
  const ctx = ensureCtx();
  if (!ctx || !masterGain || ctx.state !== 'running') return;
  const now = ctx.currentTime;

  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(740, now);
  osc.frequency.exponentialRampToValueAtTime(1110, now + 0.22);
  gain.gain.setValueAtTime(0.001, now);
  gain.gain.exponentialRampToValueAtTime(0.045, now + 0.05);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
  osc.connect(gain);
  gain.connect(masterGain);
  osc.start(now);
  osc.stop(now + 0.4);
  triggerWavePulse(400);
}

// 5b. Heavy bass impact + crackle for burning coal hit
export function playCoalImpact() {
  if (!soundEnabled) return;
  const ctx = ensureCtx();
  if (!ctx || !masterGain) return;
  const now = ctx.currentTime;

  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(150, now);
  osc.frequency.exponentialRampToValueAtTime(34, now + 0.35);
  gain.gain.setValueAtTime(0.28, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
  osc.connect(gain);
  gain.connect(masterGain);
  osc.start(now);
  osc.stop(now + 0.44);

  const bufferSize = ctx.sampleRate * 0.32;
  const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) {
    data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.35));
  }
  const noise = ctx.createBufferSource();
  noise.buffer = buffer;

  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(900, now);

  const nGain = ctx.createGain();
  nGain.gain.setValueAtTime(0.2, now);
  nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);

  noise.connect(filter);
  filter.connect(nGain);
  nGain.connect(masterGain);
  noise.start(now);
  triggerWavePulse(500);
}
