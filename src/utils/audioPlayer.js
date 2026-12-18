// Real HTMLAudioElement music & SFX player (zero Web Audio API oscillators / beeps).
// Keeps one persistent HTMLAudioElement per track in a cache (NEVER clears .src on switch!)
// so switching back and forth between all 5 Guardians is instant, reliable, and error-free.

const DEFAULT_MUSIC_URL = '/audio/ambiente.mp3';
const NORMAL_VOLUME = 0.42;
const DUCKED_VOLUME = 0.08;
let targetVolume = NORMAL_VOLUME;

export const GUARDIAN_AUDIO_TRACKS = {
  'Papá Noel': '/audio/guardian-santa.mp3',
  'Reyes Magos': '/audio/guardian-reyes.mp3',
  'Dragón Imperial': '/audio/guardian-dragon.mp3',
  'Guardián del Sol': '/audio/guardian-sol.mp3',
  'Espíritu Catrina': '/audio/guardian-catrina.mp3',
};

const audioCache = new Map(); // url -> HTMLAudioElement
const fadeTimers = new Map(); // HTMLAudioElement -> intervalId
const sfxTemplateCache = new Map(); // url -> HTMLAudioElement

let bgAudio = null;
let currentTrackUrl = DEFAULT_MUSIC_URL;
let currentGuardianName = null;
let availabilityChecked = false;
let musicAvailable = true;
let musicEnabled = true;
let isPlaying = false;
let userHasInteracted = false;
let switchSeq = 0;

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

function clearFade(audio) {
  const t = fadeTimers.get(audio);
  if (t) {
    clearInterval(t);
    fadeTimers.delete(audio);
  }
}

function fadeAudioVolume(audio, toVol, durationMs, onComplete) {
  if (!audio) {
    onComplete?.();
    return;
  }
  clearFade(audio);
  const fromVol = typeof audio.volume === 'number' ? audio.volume : targetVolume;
  const clampedTo = Math.max(0, Math.min(1, toVol));
  if (Math.abs(clampedTo - fromVol) < 0.01 || durationMs <= 0) {
    try {
      audio.volume = clampedTo;
    } catch {
      // ignore
    }
    onComplete?.();
    return;
  }
  const steps = Math.max(4, Math.round(durationMs / 25));
  let step = 0;
  const timer = setInterval(() => {
    step += 1;
    const progress = Math.min(1, step / steps);
    const nextVol = fromVol + (clampedTo - fromVol) * progress;
    try {
      audio.volume = Math.max(0, Math.min(1, nextVol));
    } catch {
      // ignore
    }
    if (progress >= 1) {
      clearFade(audio);
      onComplete?.();
    }
  }, 25);
  fadeTimers.set(audio, timer);
}

function getOrCreateTrackAudio(url) {
  if (audioCache.has(url)) return audioCache.get(url);
  const audio = new Audio(url);
  audio._pulseUrl = url;
  audio.loop = true;
  audio.preload = 'auto';
  audio.volume = 0;

  audio.addEventListener('play', () => {
    if (bgAudio !== audio) return;
    musicAvailable = true;
    availabilityChecked = true;
    isPlaying = true;
    notify();
  });

  audio.addEventListener('pause', () => {
    if (bgAudio !== audio) return;
    isPlaying = false;
    notify();
  });

  audio.addEventListener('error', () => {
    // Only report error for the currently active track and never blacklist permanently on abort
    if (bgAudio !== audio) return;
    if (audio.error && audio.error.code === 1) return; // MEDIA_ERR_ABORTED
    availabilityChecked = true;
    isPlaying = false;
    notify();
  });

  audioCache.set(url, audio);
  return audio;
}

function fadeOutOtherTracks(activeAudio, durationMs = 220) {
  for (const audio of audioCache.values()) {
    if (audio === activeAudio) continue;
    if (!audio.paused || audio.volume > 0.01) {
      fadeAudioVolume(audio, 0, durationMs, () => {
        if (bgAudio !== audio) {
          try {
            audio.pause();
          } catch {
            // ignore
          }
        }
      });
    } else {
      clearFade(audio);
    }
  }
}

function switchAndPlayTrack(targetUrl, guardianName = null) {
  if (typeof window === 'undefined' || typeof Audio === 'undefined') return Promise.resolve(false);
  const mySeq = ++switchSeq;
  currentTrackUrl = targetUrl;
  currentGuardianName = guardianName;

  const nextAudio = getOrCreateTrackAudio(targetUrl);
  bgAudio = nextAudio;
  clearFade(nextAudio);
  fadeOutOtherTracks(nextAudio, 220);

  if (nextAudio.ended) {
    try {
      nextAudio.currentTime = 0;
    } catch {
      // ignore
    }
  }

  // Keep a small non-zero starting volume for audible immediate feedback + smooth fade in
  try {
    nextAudio.volume = nextAudio.paused ? 0.08 : Math.min(targetVolume, Math.max(0.08, nextAudio.volume));
  } catch {
    // ignore
  }

  try {
    const playPromise = nextAudio.play();
    if (playPromise && typeof playPromise.then === 'function') {
      return playPromise
        .then(() => {
          if (bgAudio !== nextAudio || switchSeq !== mySeq || !musicEnabled) {
            if (bgAudio !== nextAudio || !musicEnabled) {
              try {
                nextAudio.pause();
              } catch {
                // ignore
              }
            }
            return false;
          }
          musicAvailable = true;
          availabilityChecked = true;
          isPlaying = true;
          fadeAudioVolume(nextAudio, targetVolume, 320);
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
    musicAvailable = true;
    availabilityChecked = true;
    isPlaying = true;
    fadeAudioVolume(nextAudio, targetVolume, 320);
    notify();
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

export function setMusicDuck(ducked) {
  targetVolume = ducked ? DUCKED_VOLUME : NORMAL_VOLUME;
  if (bgAudio && !bgAudio.paused && musicEnabled) {
    fadeAudioVolume(bgAudio, targetVolume, 220);
  }
}

export function stopBackgroundMusic() {
  switchSeq += 1;
  isPlaying = false;
  notify();
  for (const audio of audioCache.values()) {
    if (!audio.paused) {
      fadeAudioVolume(audio, 0, 180, () => {
        try {
          audio.pause();
        } catch {
          // ignore
        }
      });
    }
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
    if (target?.closest?.('[data-music-control], [data-guardian-btn], [data-sfx-btn]')) {
      return;
    }
    if (musicEnabled) {
      startBackgroundMusic();
    }
  };
  window.addEventListener('pointerdown', onFirstGesture, { passive: true, once: true });
  window.addEventListener('keydown', onFirstGesture, { passive: true, once: true });
  return () => {
    window.removeEventListener('pointerdown', onFirstGesture);
    window.removeEventListener('keydown', onFirstGesture);
  };
}

// Synchronous real MP3 SFX playback directly inside user gesture (zero HEAD await, zero oscillators).
export function playOptionalAudioCue(filePath, volume = 0.65, { force = false } = {}) {
  if (typeof window === 'undefined' || typeof Audio === 'undefined') return;
  if (!force && (!musicEnabled || !userHasInteracted)) return;
  userHasInteracted = true;
  try {
    let base = sfxTemplateCache.get(filePath);
    if (!base) {
      base = new Audio(filePath);
      base.preload = 'auto';
      sfxTemplateCache.set(filePath, base);
    }
    // Clone node so rapid taps overlap cleanly without cutting off previous SFX
    const fx = base.paused ? base : base.cloneNode(true);
    fx.volume = Math.max(0, Math.min(1, volume));
    if (fx === base) {
      try {
        fx.currentTime = 0;
      } catch {
        // ignore
      }
    }
    const p = fx.play();
    if (p && typeof p.catch === 'function') {
      p.catch(() => {});
    }
  } catch {
    // ignore playback rejection
  }
}
