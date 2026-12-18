// Real HTMLAudioElement music player (zero Web Audio API oscillators / beeps).
// Plays /audio/ambiente.mp3 generated with Google Flow Music at a gentle 0.35 loop.
// Handles missing /audio/ambiente.mp3 gracefully without console errors.

const MUSIC_URL = '/audio/ambiente.mp3';

let bgAudio = null;
let availabilityChecked = false;
let musicAvailable = false;
let musicEnabled = true;
let isPlaying = false;
let userHasInteracted = false;

const listeners = new Set();

function notify() {
  const snapshot = {
    enabled: musicEnabled,
    playing: isPlaying,
    available: musicAvailable,
    checked: availabilityChecked,
  };
  listeners.forEach((fn) => {
    try {
      fn(snapshot);
    } catch {
      // ignore subscriber errors
    }
  });
}

export function subscribeMusicState(cb) {
  listeners.add(cb);
  cb({
    enabled: musicEnabled,
    playing: isPlaying,
    available: musicAvailable,
    checked: availabilityChecked,
  });
  return () => listeners.delete(cb);
}

async function checkMusicFileExists() {
  if (availabilityChecked) return musicAvailable;
  availabilityChecked = true;
  if (typeof window === 'undefined' || typeof fetch !== 'function') {
    musicAvailable = false;
    return false;
  }
  try {
    const resp = await fetch(MUSIC_URL, { method: 'HEAD' });
    const ct = String(resp.headers.get('content-type') || '').toLowerCase();
    musicAvailable = resp.ok && (ct.includes('audio') || ct.includes('mpeg') || ct.includes('octet-stream'));
  } catch {
    musicAvailable = false;
  }
  notify();
  return musicAvailable;
}

function ensureBgAudio() {
  if (typeof window === 'undefined' || typeof Audio === 'undefined') return null;
  if (!bgAudio) {
    bgAudio = new Audio(MUSIC_URL);
    bgAudio.loop = true;
    bgAudio.volume = 0.35;
    bgAudio.preload = 'none';
    bgAudio.addEventListener('play', () => {
      isPlaying = true;
      notify();
    });
    bgAudio.addEventListener('pause', () => {
      isPlaying = false;
      notify();
    });
    bgAudio.addEventListener('error', () => {
      musicAvailable = false;
      isPlaying = false;
      notify();
    });
  }
  return bgAudio;
}

export async function startBackgroundMusic() {
  if (!musicEnabled) return false;
  const ok = await checkMusicFileExists();
  if (!ok) return false;
  const audio = ensureBgAudio();
  if (!audio) return false;
  audio.volume = 0.35;
  try {
    await audio.play();
    isPlaying = true;
    notify();
    return true;
  } catch {
    // Autoplay blocked until next user gesture
    isPlaying = false;
    notify();
    return false;
  }
}

export function stopBackgroundMusic() {
  if (bgAudio) {
    bgAudio.pause();
  }
  isPlaying = false;
  notify();
}

export async function toggleMusic() {
  userHasInteracted = true;
  musicEnabled = !musicEnabled;
  if (musicEnabled) {
    await startBackgroundMusic();
  } else {
    stopBackgroundMusic();
  }
  notify();
  return musicEnabled;
}

export function installAutoMusicUnlock() {
  if (typeof window === 'undefined') return () => {};
  const onFirstGesture = () => {
    userHasInteracted = true;
    if (musicEnabled) {
      startBackgroundMusic();
    } else {
      checkMusicFileExists();
    }
  };
  window.addEventListener('pointerdown', onFirstGesture, { passive: true, once: true });
  window.addEventListener('keydown', onFirstGesture, { passive: true, once: true });
  return () => {
    window.removeEventListener('pointerdown', onFirstGesture);
    window.removeEventListener('keydown', onFirstGesture);
  };
}

// Optional real audio cue player (only plays if a real file exists, zero synthetic oscillator fallback)
const cueAvailability = new Map();

export async function playOptionalAudioCue(filePath, volume = 0.35) {
  if (!musicEnabled || !userHasInteracted || typeof window === 'undefined') return;
  if (!cueAvailability.has(filePath)) {
    try {
      const resp = await fetch(filePath, { method: 'HEAD' });
      const ct = String(resp.headers.get('content-type') || '').toLowerCase();
      cueAvailability.set(filePath, resp.ok && ct.includes('audio'));
    } catch {
      cueAvailability.set(filePath, false);
    }
  }
  if (!cueAvailability.get(filePath)) return;
  try {
    const fx = new Audio(filePath);
    fx.volume = volume;
    await fx.play();
  } catch {
    // ignore playback rejection
  }
}
