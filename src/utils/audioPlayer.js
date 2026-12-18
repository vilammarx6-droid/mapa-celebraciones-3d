// Real HTMLAudioElement music player (zero Web Audio API oscillators / beeps).
// Supports default ambient (/audio/ambiente.mp3) and dedicated per-Guardian tracks with smooth crossfading.

const DEFAULT_MUSIC_URL = '/audio/ambiente.mp3';
const TARGET_VOLUME = 0.35;

export const GUARDIAN_AUDIO_TRACKS = {
  'Papá Noel': '/audio/guardian-santa.mp3',
  'Reyes Magos': '/audio/guardian-reyes.mp3',
  'Dragón Imperial': '/audio/guardian-dragon.mp3',
  'Guardián del Sol': '/audio/guardian-sol.mp3',
  'Espíritu Catrina': '/audio/guardian-catrina.mp3',
};

let bgAudio = null;
let currentTrackUrl = DEFAULT_MUSIC_URL;
let currentGuardianName = null;
let availabilityChecked = false;
let musicAvailable = false;
let musicEnabled = true;
let isPlaying = false;
let userHasInteracted = false;
let switchSeq = 0;

const fadeIntervals = new Set();
const trackAvailability = new Map();
const cueAvailability = new Map();
const listeners = new Set();

function notify() {
  const snapshot = {
    enabled: musicEnabled,
    playing: isPlaying,
    available: musicAvailable,
    checked: availabilityChecked,
    trackUrl: currentTrackUrl,
    guardianName: currentGuardianName,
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
    trackUrl: currentTrackUrl,
    guardianName: currentGuardianName,
  });
  return () => listeners.delete(cb);
}

function clearFadeTimer(timer) {
  if (timer) {
    clearInterval(timer);
    fadeIntervals.delete(timer);
  }
}

function fadeAudioVolume(audio, fromVol, toVol, durationMs, onComplete) {
  if (!audio) {
    onComplete?.();
    return;
  }
  const steps = Math.max(4, Math.round(durationMs / 25));
  let step = 0;
  try {
    audio.volume = Math.max(0, Math.min(1, fromVol));
  } catch {
    // ignore readonly volume
  }
  const timer = setInterval(() => {
    step += 1;
    const progress = Math.min(1, step / steps);
    const nextVol = fromVol + (toVol - fromVol) * progress;
    try {
      audio.volume = Math.max(0, Math.min(1, nextVol));
    } catch {
      // ignore
    }
    if (progress >= 1) {
      clearFadeTimer(timer);
      onComplete?.();
    }
  }, 25);
  fadeIntervals.add(timer);
}

function fadeOutAndDispose(oldAudio, durationMs = 280) {
  if (!oldAudio) return;
  const startVol = typeof oldAudio.volume === 'number' ? oldAudio.volume : TARGET_VOLUME;
  if (oldAudio.paused || startVol <= 0.01) {
    try {
      oldAudio.pause();
      oldAudio.src = '';
    } catch {
      // ignore
    }
    return;
  }
  fadeAudioVolume(oldAudio, startVol, 0, durationMs, () => {
    try {
      oldAudio.pause();
      oldAudio.src = '';
    } catch {
      // ignore
    }
  });
}

async function checkAudioUrlExists(url) {
  if (trackAvailability.has(url)) return trackAvailability.get(url);
  if (typeof window === 'undefined' || typeof fetch !== 'function') {
    return false;
  }
  try {
    const resp = await fetch(url, { method: 'HEAD' });
    const ct = String(resp.headers.get('content-type') || '').toLowerCase();
    const ok = resp.ok && (ct.includes('audio') || ct.includes('mpeg') || ct.includes('octet-stream'));
    trackAvailability.set(url, ok);
    return ok;
  } catch {
    trackAvailability.set(url, false);
    return false;
  }
}

function switchAndPlayTrack(targetUrl, guardianName = null) {
  if (typeof window === 'undefined' || typeof Audio === 'undefined') return Promise.resolve(false);
  const mySeq = ++switchSeq;
  currentTrackUrl = targetUrl;
  currentGuardianName = guardianName;

  // Reuse active element cleanly if already loaded on this exact URL
  if (bgAudio && bgAudio._pulseUrl === targetUrl) {
    bgAudio.loop = true;
    bgAudio.volume = Math.min(bgAudio.volume || 0.04, TARGET_VOLUME);
    try {
      const playResult = bgAudio.play();
      if (playResult && typeof playResult.then === 'function') {
        return playResult
          .then(() => {
            if (switchSeq !== mySeq || !musicEnabled) return false;
            musicAvailable = true;
            availabilityChecked = true;
            isPlaying = true;
            fadeAudioVolume(bgAudio, bgAudio.volume || 0.04, TARGET_VOLUME, 280);
            notify();
            return true;
          })
          .catch(() => {
            if (switchSeq !== mySeq) return false;
            isPlaying = false;
            notify();
            return false;
          });
      }
    } catch {
      isPlaying = false;
      notify();
      return Promise.resolve(false);
    }
  }

  // Smooth crossfade out of previous track
  const prevAudio = bgAudio;
  if (prevAudio) {
    bgAudio = null;
    fadeOutAndDispose(prevAudio, 280);
  }

  if (trackAvailability.get(targetUrl) === false) {
    musicAvailable = false;
    availabilityChecked = true;
    isPlaying = false;
    notify();
    return Promise.resolve(false);
  }

  const nextAudio = new Audio(targetUrl);
  nextAudio._pulseUrl = targetUrl;
  nextAudio.loop = true;
  nextAudio.preload = 'auto';
  nextAudio.volume = 0.04;
  bgAudio = nextAudio;

  nextAudio.addEventListener('play', () => {
    if (bgAudio !== nextAudio || switchSeq !== mySeq) return;
    musicAvailable = true;
    availabilityChecked = true;
    isPlaying = true;
    notify();
  });
  nextAudio.addEventListener('pause', () => {
    if (bgAudio !== nextAudio || switchSeq !== mySeq) return;
    isPlaying = false;
    notify();
  });
  nextAudio.addEventListener('error', () => {
    trackAvailability.set(targetUrl, false);
    if (bgAudio !== nextAudio || switchSeq !== mySeq) return;
    musicAvailable = false;
    availabilityChecked = true;
    isPlaying = false;
    notify();
  });

  // Trigger play synchronously inside user gesture without awaiting HEAD first
  try {
    const playPromise = nextAudio.play();
    if (playPromise && typeof playPromise.then === 'function') {
      return playPromise
        .then(() => {
          if (bgAudio !== nextAudio || switchSeq !== mySeq || !musicEnabled) {
            try {
              nextAudio.pause();
            } catch {
              // ignore
            }
            return false;
          }
          trackAvailability.set(targetUrl, true);
          musicAvailable = true;
          availabilityChecked = true;
          isPlaying = true;
          fadeAudioVolume(nextAudio, 0.04, TARGET_VOLUME, 360);
          notify();
          return true;
        })
        .catch(() => {
          if (bgAudio !== nextAudio || switchSeq !== mySeq) return false;
          isPlaying = false;
          notify();
          return false;
        });
    }
    return Promise.resolve(true);
  } catch {
    isPlaying = false;
    notify();
    return Promise.resolve(false);
  }
}

export async function startBackgroundMusic() {
  if (!musicEnabled) return false;
  return switchAndPlayTrack(currentTrackUrl || DEFAULT_MUSIC_URL, currentGuardianName);
}

export async function playGuardianTrack(guardianName) {
  userHasInteracted = true;
  musicEnabled = true;
  const targetUrl = GUARDIAN_AUDIO_TRACKS[guardianName] || DEFAULT_MUSIC_URL;
  return switchAndPlayTrack(targetUrl, guardianName);
}

export function stopBackgroundMusic() {
  switchSeq += 1;
  const active = bgAudio;
  isPlaying = false;
  notify();
  if (active && !active.paused) {
    fadeAudioVolume(active, active.volume || TARGET_VOLUME, 0, 200, () => {
      try {
        active.pause();
      } catch {
        // ignore
      }
    });
  }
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
  const onFirstGesture = (ev) => {
    userHasInteracted = true;
    const target = ev?.target;
    if (target?.closest?.('[data-music-control], [data-guardian-btn]')) {
      return;
    }
    if (musicEnabled) {
      startBackgroundMusic();
    } else {
      checkAudioUrlExists(currentTrackUrl || DEFAULT_MUSIC_URL).then((ok) => {
        musicAvailable = ok;
        availabilityChecked = true;
        notify();
      });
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
