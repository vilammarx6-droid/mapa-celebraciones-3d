import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Compass,
  Globe2,
  HelpCircle,
  Inbox,
  Mail,
  MapPin,
  Music,
  Plus,
  Rocket,
  Search,
  Shuffle,
  Snowflake,
  Sparkles,
  Stamp,
  Trophy,
  VolumeX,
  X,
} from 'lucide-react';
import CountdownClock from '../components/CountdownClock';
import LaunchFlareModal from '../components/LaunchFlareModal';
import GuardianOutcomeOverlay from '../components/GuardianOutcomeOverlay';
import SuggestEventModal from '../components/SuggestEventModal';
import LiveFlareStream from '../components/LiveFlareStream';
import SearchFestividadesModal from '../components/SearchFestividadesModal';
import ClimaFestivoCanvas from '../components/ClimaFestivoCanvas';
import SparkBurstLayer from '../components/SparkBurstLayer';
import ToyShowerLayer from '../components/ToyShowerLayer';
import InteractiveGuardianCorner from '../components/InteractiveGuardianCorner';
import SurpriseDiscoveryCard from '../components/SurpriseDiscoveryCard';
import { resolveGuardian } from '../data/seedFestividades';
import { ensureAnonymousAuth } from '../lib/firebase';
import {
  subscribeBengalas,
  subscribeFestividades,
  subscribePortadaConfig,
} from '../services/dataService';
import {
  loadWorldCatalog5000,
  mergeFirestoreWithCatalog,
} from '../services/worldCatalog';
import {
  installAutoMusicUnlock,
  playOptionalAudioCue,
  subscribeMusicState,
  toggleMusic,
} from '../utils/audioPlayer';
import { formatCalendarDate } from '../utils/dateLabel';
import { resolvePortadaCopy } from '../utils/headline';

const GameGlobe = React.lazy(() => import('../components/GameGlobe'));
const GUIDE_SEEN_KEY = 'celebrations_guide_seen_v2';
const DISCOVERED_KEY = 'celebrations_discovered_today_v2';
const STAMPS_KEY = 'pulse_stamps_v1';

const REACTION_PALETTE = {
  calor: ['#ef4444', '#fb923c', '#fbbf24'],
  chispa: ['#fbbf24', '#38bdf8', '#fef08a'],
  fiesta: ['#34d399', '#fbbf24', '#ef4444', '#22d3ee'],
};

const SHOWER_COLORS = ['#ef4444', '#fbbf24', '#34d399', '#22d3ee', '#fb7185', '#fde047'];

export default function ArenaPage() {
  const [firestoreFestividades, setFirestoreFestividades] = useState([]);
  const [worldCatalog, setWorldCatalog] = useState([]);
  const [bengalas, setBengalas] = useState([]);
  const [portadaConfig, setPortadaConfig] = useState(null);
  const [filtro, setFiltro] = useState('todos');
  const [rankingOpen, setRankingOpen] = useState(false);
  const [mailboxOpen, setMailboxOpen] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [mobileClockExpanded, setMobileClockExpanded] = useState(false);
  const [climaActivo, setClimaActivo] = useState(true);
  const [showGuide, setShowGuide] = useState(false);
  const [stamps, setStamps] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STAMPS_KEY) || '[]');
      return Array.isArray(saved) ? saved : [];
    } catch {
      return [];
    }
  });

  const [eventoActivo, setEventoActivo] = useState(null);
  const [cameraTarget, setCameraTarget] = useState(null);
  const [heroFlare, setHeroFlare] = useState(null);
  const [impactLabel, setImpactLabel] = useState(null);
  const [impactRings, setImpactRings] = useState([]);
  const [liveToast, setLiveToast] = useState(null);

  const [launchOpen, setLaunchOpen] = useState(false);
  const [suggestOpen, setSuggestOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [guardianOutcome, setGuardianOutcome] = useState(null);

  const [musicState, setMusicState] = useState({
    enabled: true,
    playing: false,
    available: false,
    checked: false,
  });
  const [sparkBursts, setSparkBursts] = useState([]);
  const [toyShowers, setToyShowers] = useState([]);
  const [spinBoost, setSpinBoost] = useState(false);
  const [surpriseEvent, setSurpriseEvent] = useState(null);
  const [discoveredIds, setDiscoveredIds] = useState(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem(DISCOVERED_KEY) || '[]');
      return Array.isArray(saved) ? saved : [];
    } catch {
      return [];
    }
  });

  const clientTagRef = useRef(`cli-${Math.random().toString(36).slice(2, 9)}`);
  const toastTimerRef = useRef(null);
  const spinTimerRef = useRef(null);

  const portadaCopy = useMemo(() => resolvePortadaCopy(portadaConfig), [portadaConfig]);

  useEffect(() => {
    document.title = portadaCopy.titulo;
  }, [portadaCopy.titulo]);

  // Merge Firestore priority festivals with 5,000 real static world locations (zero extra Firestore reads)
  const allFestividades = useMemo(
    () => mergeFirestoreWithCatalog(firestoreFestividades, worldCatalog),
    [firestoreFestividades, worldCatalog]
  );

  const dismissGuide = () => {
    setShowGuide(false);
    try {
      localStorage.setItem(GUIDE_SEEN_KEY, '1');
    } catch {
      // ignore
    }
  };

  const triggerTripleShockwave = useCallback((lat, lng, esLegendaria = false, flareMeta = null) => {
    [0, 220, 440].forEach((delay, idx) => {
      setTimeout(() => {
        const ringId = `ring-${Date.now()}-${idx}`;
        setImpactRings((prev) => [...prev.slice(-8), { id: ringId, lat, lng, esLegendaria }]);
        setTimeout(() => {
          setImpactRings((prev) => prev.filter((r) => r.id !== ringId));
        }, 3200);
      }, delay);
    });

    if (flareMeta) {
      setImpactLabel({ lat, lng, alias: flareMeta.alias, mensaje: flareMeta.mensaje });
      setTimeout(() => {
        setImpactLabel((curr) => (curr?.mensaje === flareMeta.mensaje ? null : curr));
      }, 4200);
    }
  }, []);

  const handleRemoteFlare = useCallback(
    (flare) => {
      if (flare.clientTag === clientTagRef.current) return;
      playOptionalAudioCue('/audio/spark.mp3', 0.35);
      setTimeout(() => {
        triggerTripleShockwave(flare.endLat, flare.endLng, flare.esLegendaria, flare);
      }, 1300);
      setLiveToast(flare);
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      toastTimerRef.current = setTimeout(() => setLiveToast(null), 4000);
    },
    [triggerTripleShockwave]
  );

  useEffect(() => {
    ensureAnonymousAuth();
    const uninstallMusic = installAutoMusicUnlock();
    const unsubMusic = subscribeMusicState(setMusicState);
    const unsubPortada = subscribePortadaConfig(setPortadaConfig);

    loadWorldCatalog5000().then((items) => {
      if (items?.length) setWorldCatalog(items);
    });

    const unsubFest = subscribeFestividades((items) => {
      const visible = items.filter((f) => !f.oculta);
      setFirestoreFestividades(visible);
      setEventoActivo((prev) => {
        if (prev && visible.some((v) => v.id === prev.id)) return prev;
        if (prev?.isWorldCatalog) return prev;
        const now = Date.now();
        const nextUpcoming = visible.find(
          (f) => new Date(f.fechaISO).getTime() + 86400000 >= now
        );
        return nextUpcoming || visible.find((f) => f.fijadaEnPortada) || visible[0] || null;
      });
    });

    const unsubBen = subscribeBengalas(setBengalas, handleRemoteFlare);

    return () => {
      uninstallMusic();
      unsubMusic();
      unsubPortada();
      unsubFest();
      unsubBen();
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      if (spinTimerRef.current) clearTimeout(spinTimerRef.current);
    };
  }, [handleRemoteFlare]);

  // Top strip shows the 15 priority/upcoming festivities so the HUD stays clean
  const festividadesBarra = useMemo(() => {
    const now = Date.now();
    let list = firestoreFestividades.length ? firestoreFestividades : allFestividades;
    if (filtro === 'proximas') {
      const upcoming = list.filter(
        (f) => new Date(f.fechaISO).getTime() + 86400000 >= now
      );
      list = upcoming.length ? upcoming : list;
    } else if (filtro === 'tradicion') {
      list = list.filter((f) => f.categoria === 'Tradición & Cultura');
    } else if (filtro === 'capitales') {
      list = list.filter((f) => f.categoria === 'Grandes Capitales');
    }
    return list.slice(0, 15);
  }, [firestoreFestividades, allFestividades, filtro]);

  // Real accumulated ranking strictly from Firestore festividades.energiaTotal
  const topSedes = useMemo(() => {
    const bySede = new Map();
    for (const f of firestoreFestividades) {
      const key = f.distritoOSede || f.titulo;
      const prev = bySede.get(key) || {
        sede: key,
        energia: 0,
        lat: f.lat,
        lng: f.lng,
        priority: f.fijadaEnPortada ? 1 : 0,
      };
      prev.energia += Number(f.energiaTotal || 0);
      if (f.fijadaEnPortada) prev.priority = 1;
      bySede.set(key, prev);
    }
    const allSedes = Array.from(bySede.values());
    const withEnergy = allSedes.filter((s) => s.energia > 0);
    const pool = withEnergy.length >= 5 ? withEnergy : allSedes;
    return pool
      .sort((a, b) => {
        if (b.energia !== a.energia) return b.energia - a.energia;
        if (b.priority !== a.priority) return b.priority - a.priority;
        return a.sede.localeCompare(b.sede, 'es');
      })
      .slice(0, 5);
  }, [firestoreFestividades]);

  const maxEnergia = Math.max(1, ...topSedes.map((s) => s.energia));
  const activeGuardian = useMemo(() => resolveGuardian(eventoActivo), [eventoActivo]);

  const applyEventoSelection = useCallback(
    (evento, { altitude = 0.9, duration = 1500, pulseRings = false } = {}) => {
      if (!evento) return;
      setEventoActivo(evento);
      setCameraTarget({
        lat: Number(evento.lat),
        lng: Number(evento.lng),
        altitude,
        duration,
        autoRotate: false,
        nonce: Date.now(),
      });
      if (pulseRings) {
        triggerTripleShockwave(
          Number(evento.lat),
          Number(evento.lng),
          Boolean(evento.fijadaEnPortada || evento.energiaTotal > 0)
        );
      }
    },
    [triggerTripleShockwave]
  );

  const handleSelectEvento = (evento) => {
    applyEventoSelection(evento, { altitude: 0.9, duration: 1500 });
  };

  const handleSelectGuardianRecommendation = useCallback(
    (evento) => {
      applyEventoSelection(evento, { altitude: 0.75, duration: 1800, pulseRings: true });
    },
    [applyEventoSelection]
  );

  const handleQuickReaction = useCallback(
    ({ kind, label, x, y, lat, lng }) => {
      const colors = REACTION_PALETTE[kind] || REACTION_PALETTE.chispa;
      const ringColor = colors[0] || '#fbbf24';
      const burstId = `burst-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const particles = Array.from({ length: 18 }, (_, idx) => {
        const angle = (Math.PI * 2 * idx) / 18 + (Math.random() - 0.5) * 0.35;
        const dist = 54 + Math.random() * 82;
        return {
          dx: Math.round(Math.cos(angle) * dist),
          dy: Math.round(Math.sin(angle) * dist - 26),
          size: 8 + Math.floor(Math.random() * 8),
          color: colors[idx % colors.length],
        };
      });
      const icons = Array.from({ length: 6 }, (_, idx) => {
        const angle = (Math.PI * 2 * idx) / 6 + (Math.random() - 0.5) * 0.4;
        const dist = 68 + Math.random() * 72;
        return {
          dx: Math.round(Math.cos(angle) * dist),
          dy: Math.round(Math.sin(angle) * dist - 34),
          size: 18 + Math.floor(Math.random() * 8),
          color: colors[idx % colors.length],
        };
      });
      setSparkBursts((prev) => [
        ...prev.slice(-8),
        { id: burstId, kind, label: label || kind, ringColor, x, y, particles, icons },
      ]);
      setTimeout(() => {
        setSparkBursts((prev) => prev.filter((b) => b.id !== burstId));
      }, 980);

      const rLat = Number(lat ?? eventoActivo?.lat);
      const rLng = Number(lng ?? eventoActivo?.lng);
      if (!Number.isNaN(rLat) && !Number.isNaN(rLng) && !(rLat === 0 && rLng === 0)) {
        const ringId = `react-ring-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
        setImpactRings((prev) => [
          ...prev.slice(-8),
          { id: ringId, lat: rLat, lng: rLng, esLegendaria: true },
        ]);
        setTimeout(() => {
          setImpactRings((prev) => prev.filter((r) => r.id !== ringId));
        }, 2400);
      }
    },
    [eventoActivo]
  );

  // Giant gift/star/firework shower triggered by tapping Interactive Guardians
  const handleTriggerToyShower = useCallback((e) => {
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return;

    const showerId = `shower-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const items = Array.from({ length: 28 }, (_, i) => ({
      leftPct: Math.round(4 + Math.random() * 92),
      delayMs: Math.round(i * 42),
      driftPx: Math.round((Math.random() - 0.5) * 140),
      sizePx: 20 + Math.floor(Math.random() * 14),
      color: SHOWER_COLORS[i % SHOWER_COLORS.length],
    }));
    setToyShowers((prev) => [...prev.slice(-3), { id: showerId, items }]);
    setTimeout(() => {
      setToyShowers((prev) => prev.filter((s) => s.id !== showerId));
    }, 2900);

    if (e?.currentTarget) {
      const rect = e.currentTarget.getBoundingClientRect();
      handleQuickReaction({
        kind: 'fiesta',
        x: rect.left + rect.width / 2,
        y: rect.top + rect.height / 2,
      });
    }
  }, [handleQuickReaction]);

  const handleSurpriseTrip = useCallback(() => {
    const poolBase = allFestividades.length ? allFestividades : firestoreFestividades;
    if (!poolBase.length || spinBoost) return;
    dismissGuide();

    const poolNotSeen = poolBase.filter(
      (f) => f.id !== eventoActivo?.id && !discoveredIds.includes(f.id)
    );
    const pool = poolNotSeen.length ? poolNotSeen : poolBase;
    const picked = pool[Math.floor(Math.random() * pool.length)];
    if (!picked) return;

    playOptionalAudioCue('/audio/toy-pop.mp3', 0.35);
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    setSurpriseEvent(null);
    setSpinBoost(!reduced);
    if (spinTimerRef.current) clearTimeout(spinTimerRef.current);

    spinTimerRef.current = setTimeout(
      () => {
        setSpinBoost(false);
        setEventoActivo(picked);
        setCameraTarget({
          lat: Number(picked.lat),
          lng: Number(picked.lng),
          altitude: 0.9,
          duration: reduced ? 0 : 1500,
          autoRotate: false,
          nonce: Date.now(),
        });
        setDiscoveredIds((prev) => {
          const next = prev.includes(picked.id) ? prev : [...prev, picked.id];
          try {
            sessionStorage.setItem(DISCOVERED_KEY, JSON.stringify(next));
          } catch {
            // ignore
          }
          return next;
        });
        triggerTripleShockwave(Number(picked.lat), Number(picked.lng), true);
        setSurpriseEvent(picked);
      },
      reduced ? 80 : 1200
    );
  }, [allFestividades, firestoreFestividades, spinBoost, eventoActivo, discoveredIds, triggerTripleShockwave]);

  const handleResetGlobal = () => {
    setCameraTarget({
      lat: -14.4455,
      lng: -72.0844,
      altitude: 2.2,
      duration: 1500,
      autoRotate: true,
      nonce: Date.now(),
    });
  };

  const handleEventFinished = useCallback(
    (finishedEvent) => {
      const now = Date.now();
      const next = firestoreFestividades.find(
        (f) => f.id !== finishedEvent.id && new Date(f.fechaISO).getTime() + 86400000 >= now
      );
      if (next) setEventoActivo(next);
    },
    [firestoreFestividades]
  );

  const launchHeroFlare = useCallback(
    (payload) => {
      if (!payload?.origin || !payload?.evento) return;
      const { id, origin, evento, mensaje, alias, puntaje, esLegendaria, guardian } = payload;

      const stampKey = guardian?.nombre || evento.id || evento.distritoOSede;
      if (stampKey) {
        setStamps((prev) => {
          if (prev.includes(stampKey)) return prev;
          const next = [...prev, stampKey].slice(0, 5);
          try {
            localStorage.setItem(STAMPS_KEY, JSON.stringify(next));
          } catch {
            // ignore
          }
          return next;
        });
      }

      const heroObj = {
        id: id || `hero-${Date.now()}`,
        startLat: origin.lat,
        startLng: origin.lng,
        endLat: evento.lat,
        endLng: evento.lng,
        alias,
        mensaje,
        destinoFiesta: evento.titulo,
        puntaje,
        esLegendaria: Boolean(esLegendaria),
      };

      const midLat = (Number(origin.lat) + Number(evento.lat)) / 2;
      const midLng = (Number(origin.lng) + Number(evento.lng)) / 2;
      setHeroFlare(heroObj);
      setCameraTarget({
        lat: midLat,
        lng: midLng,
        altitude: 1.35,
        duration: 1200,
        autoRotate: false,
        nonce: Date.now(),
      });

      setTimeout(() => {
        triggerTripleShockwave(evento.lat, evento.lng, Boolean(esLegendaria), heroObj);
      }, 1300);

      setTimeout(() => {
        setHeroFlare((curr) => (curr?.id === heroObj.id ? null : curr));
      }, 5200);
    },
    [triggerTripleShockwave]
  );

  const handleCoalRejected = (res) => {
    setLaunchOpen(false);
    setGuardianOutcome(res);
  };

  const handleConfirmOwnLaunch = () => {
    if (!guardianOutcome) return;
    const payload = guardianOutcome;
    setGuardianOutcome(null);
    launchHeroFlare(payload);
  };

  const handleFlyToCoords = (lat, lng) => {
    setRankingOpen(false);
    setCameraTarget({
      lat: Number(lat),
      lng: Number(lng),
      altitude: 0.9,
      duration: 1500,
      autoRotate: false,
      nonce: Date.now(),
    });
  };

  return (
    <div className="starfield-bg h-[100dvh] w-screen overflow-hidden relative text-[#fffbeb]">
      <ClimaFestivoCanvas enabled={climaActivo} />
      <SparkBurstLayer bursts={sparkBursts} />
      <ToyShowerLayer showers={toyShowers} />

      {/* 1. TRUE 100vw x 100dvh FULLSCREEN 3D PLANET (5,000+ live world points + 12 hot floating pins) */}
      <Suspense
        fallback={
          <div className="fixed inset-0 z-0 flex items-center justify-center">
            <div className="w-56 h-56 rounded-full bg-[#0b253a]/60 border border-[#fbbf24]/25" />
          </div>
        }
      >
        <GameGlobe
          eventoActivo={eventoActivo}
          puntosActivos={allFestividades}
          bengalas={bengalas}
          heroFlare={heroFlare}
          impactLabel={impactLabel}
          impactRings={impactRings}
          cameraTarget={cameraTarget}
          spinBoost={spinBoost}
          onSelectEvento={handleSelectEvento}
        />
      </Suspense>

      {/* LIVE MULTIPLAYER TOAST */}
      {liveToast && (
        <div className="fixed top-28 left-1/2 -translate-x-1/2 z-40 px-4 w-full max-w-md">
          <button
            type="button"
            onClick={() => {
              handleFlyToCoords(liveToast.endLat, liveToast.endLng);
              setLiveToast(null);
            }}
            className="w-full surface-raised rounded-2xl px-4 py-2.5 text-xs text-left flex items-center gap-2.5 cursor-pointer"
          >
            <Rocket className="w-4 h-4 text-[#fbbf24] shrink-0" strokeWidth={1.75} />
            <span className="truncate text-[#fffbeb]">
              <span className="font-semibold">{liveToast.alias}</span> envió una bengala desde{' '}
              <span className="text-[#d9f2ec]">{liveToast.origenCiudad}</span> hacia{' '}
              <span className="font-semibold text-[#fbbf24]">{liveToast.destinoFiesta}</span>
            </span>
          </button>
        </div>
      )}

      {/* 2. TOP HEADER (2 clean non-overlapping rows on mobile, 1 compact row on desktop) */}
      <header className="pointer-events-none fixed top-0 left-0 right-0 z-20 px-3 sm:px-5 pt-2.5 pb-3 bg-gradient-to-b from-[#0b253a]/95 via-[#0b253a]/75 to-transparent">
        <div className="max-w-[1600px] mx-auto space-y-2">
          <div className="pointer-events-auto flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2">
            {/* Row 1: Title + clear subtitle (never squished on 360px/390px!) */}
            <div className="flex items-start lg:items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-[#0b253a] border border-[#fbbf24]/45 flex items-center justify-center shrink-0 mt-0.5 lg:mt-0">
                <Compass className="w-4 h-4 text-[#fbbf24]" strokeWidth={1.75} />
              </div>
              <div className="min-w-0 flex-1">
                <h1 className="font-editorial text-sm sm:text-lg lg:text-xl font-bold text-[#fffbeb] leading-tight">
                  {portadaCopy.titulo}
                </h1>
                <p className="text-[11px] sm:text-xs text-[#d9f2ec] leading-snug mt-0.5 line-clamp-1 sm:truncate">
                  {portadaCopy.subtitulo}
                </p>
              </div>
            </div>

            {/* Row 2 on mobile: horizontally scrollable LABELED buttons so every feature is obvious! */}
            <div className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto hud-scrollbar pb-0.5 lg:pb-0 lg:shrink-0">
              {/* Buzón / Saludos with live count badge */}
              <button
                type="button"
                onClick={() => {
                  setMailboxOpen(true);
                  setRankingOpen(false);
                }}
                aria-label="Saludos y Buzón"
                className={`shrink-0 btn-secondary rounded-xl px-2.5 py-1.5 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                  mailboxOpen ? 'border-[#fbbf24] text-[#fbbf24]' : 'border-[#22d3ee]/45 text-[#fffbeb]'
                }`}
              >
                <Inbox className="w-3.5 h-3.5 text-[#22d3ee] shrink-0" strokeWidth={1.75} />
                <span className="lg:hidden">Buzón</span>
                <span className="hidden lg:inline">Saludos / Buzón</span>
                {bengalas.length > 0 && (
                  <span className="tabular-nums rounded-full bg-[#22d3ee]/20 text-[#22d3ee] px-1.5 text-[10px] font-bold">
                    {Math.min(25, bengalas.length)}
                  </span>
                )}
              </button>

              {/* Top Energía */}
              <button
                type="button"
                onClick={() => {
                  setRankingOpen((v) => !v);
                  setMailboxOpen(false);
                }}
                aria-label="Top Energía"
                aria-pressed={rankingOpen}
                className={`shrink-0 btn-secondary rounded-xl px-2.5 py-1.5 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                  rankingOpen ? 'border-[#fbbf24] text-[#fbbf24]' : ''
                }`}
              >
                <Trophy className="w-3.5 h-3.5 text-[#fbbf24] shrink-0" strokeWidth={1.75} />
                <span className="sm:hidden">Top</span>
                <span className="hidden sm:inline">Top Energía</span>
              </button>

              {/* Fiestas & filtros */}
              <button
                type="button"
                onClick={() => setFiltersOpen((v) => !v)}
                aria-label="Fiestas y filtros"
                aria-pressed={filtersOpen}
                className={`shrink-0 btn-secondary rounded-xl px-2.5 py-1.5 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                  filtersOpen ? 'border-[#fbbf24] text-[#fbbf24]' : ''
                }`}
              >
                <Sparkles className="w-3.5 h-3.5 text-[#fbbf24] shrink-0" strokeWidth={1.75} />
                <span>Fiestas</span>
              </button>

              {/* Music ON / OFF */}
              <button
                type="button"
                data-music-control="true"
                onClick={() => toggleMusic()}
                aria-label={musicState.enabled ? 'Apagar música festiva' : 'Encender música festiva'}
                aria-pressed={musicState.enabled}
                className={`shrink-0 btn-secondary rounded-xl px-2.5 py-1.5 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                  musicState.enabled ? 'border-[#fbbf24]/55 text-[#fbbf24]' : 'text-[#99cfc4]'
                }`}
                title={
                  musicState.guardianName && musicState.enabled
                    ? `Sonando: ${musicState.guardianName}`
                    : 'Música festiva ON / OFF'
                }
              >
                {musicState.enabled ? (
                  <>
                    <Music className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
                    <span className="hidden sm:inline">Música ON</span>
                    {musicState.playing && (
                      <span className="inline-flex items-end gap-0.5 h-3" aria-hidden="true">
                        <span className="w-0.5 h-3 rounded-full bg-[#fbbf24] animate-sound-bar-1" />
                        <span className="w-0.5 h-3 rounded-full bg-[#22d3ee] animate-sound-bar-2" />
                        <span className="w-0.5 h-2.5 rounded-full bg-[#ef4444] animate-sound-bar-3" />
                      </span>
                    )}
                  </>
                ) : (
                  <>
                    <VolumeX className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
                    <span className="hidden sm:inline">Música OFF</span>
                  </>
                )}
              </button>

              {/* Clima Festivo */}
              <button
                type="button"
                onClick={() => setClimaActivo((v) => !v)}
                aria-label={climaActivo ? 'Pausar clima festivo' : 'Activar clima festivo'}
                aria-pressed={climaActivo}
                className={`shrink-0 btn-secondary rounded-xl px-2.5 py-1.5 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                  climaActivo ? 'border-[#22d3ee]/55 text-[#22d3ee]' : 'text-[#99cfc4]'
                }`}
                title="Nieve y chispas doradas"
              >
                <Snowflake className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
                <span className="hidden sm:inline">Clima</span>
              </button>

              <button
                type="button"
                onClick={handleResetGlobal}
                aria-label="Vista global"
                title="Vista global"
                className="shrink-0 btn-secondary rounded-xl px-2.5 py-1.5 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Globe2 className="w-3.5 h-3.5 text-[#22d3ee] shrink-0" strokeWidth={1.75} />
                <span className="hidden md:inline">Vista global</span>
              </button>

              <button
                type="button"
                onClick={() => setSuggestOpen(true)}
                aria-label="Sugerir fiesta"
                title="Sugerir fiesta"
                className="shrink-0 btn-secondary rounded-xl px-2.5 py-1.5 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5 text-[#fbbf24] shrink-0" strokeWidth={1.75} />
                <span className="sm:hidden">Sugerir</span>
                <span className="hidden sm:inline">Sugerir fiesta</span>
              </button>

              <button
                type="button"
                onClick={() => setShowGuide((v) => !v)}
                className="shrink-0 btn-secondary rounded-xl p-1.5 text-[#d9f2ec] hover:text-[#fffbeb] cursor-pointer"
                title="Cómo funciona este mapa"
                aria-label="Cómo funciona este mapa"
              >
                <HelpCircle className="w-3.5 h-3.5" strokeWidth={1.75} />
              </button>
            </div>
          </div>

          {filtersOpen && (
            <div className="pointer-events-auto surface-hud rounded-2xl p-2.5 flex flex-col gap-2 animate-fade-in-up">
              <div className="flex items-center gap-1.5 overflow-x-auto hud-scrollbar">
                {[
                  { id: 'todos', label: 'Todo el planeta' },
                  { id: 'proximas', label: 'Próximas' },
                  { id: 'tradicion', label: 'Tradición y cultura' },
                  { id: 'capitales', label: 'Grandes capitales' },
                ].map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setFiltro(t.id)}
                    className={`shrink-0 px-3 py-1 rounded-xl text-xs font-semibold cursor-pointer transition-colors border ${
                      filtro === t.id
                        ? 'bg-[#fbbf24] text-[#0b253a] border-[#fbbf24]'
                        : 'bg-[#0b253a]/80 border-[#fbbf24]/20 text-[#d9f2ec] hover:text-[#fffbeb]'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setFiltersOpen(false)}
                  aria-label="Cerrar filtros de fiestas"
                  className="ml-auto p-1 rounded-lg text-[#99cfc4] hover:text-[#fffbeb] cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex items-center gap-2 overflow-x-auto hud-scrollbar pb-0.5">
                {festividadesBarra.map((f) => {
                  const active = eventoActivo?.id === f.id;
                  const dateShort = formatCalendarDate(f.fechaISO);
                  return (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => {
                        handleSelectEvento(f);
                        setFiltersOpen(false);
                      }}
                      className={`shrink-0 inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1 text-xs border transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#ef4444]/25 text-[#fffbeb] border-[#fbbf24] font-semibold'
                          : 'bg-[#0b253a]/80 text-[#d9f2ec] border-[#fbbf24]/20 hover:border-[#fbbf24]/50 hover:text-[#fffbeb]'
                      }`}
                    >
                      <MapPin className="w-3.5 h-3.5 text-[#fbbf24] shrink-0" strokeWidth={1.75} />
                      <span className="tabular-nums font-semibold">{dateShort}</span>
                      <span className="opacity-50">·</span>
                      <span className="max-w-36 truncate">{f.titulo}</span>
                    </button>
                  );
                })}

                <button
                  type="button"
                  onClick={() => setSearchOpen(true)}
                  className="btn-secondary shrink-0 inline-flex items-center gap-1.5 rounded-xl px-3 py-1 text-xs font-semibold text-[#fbbf24] cursor-pointer"
                  aria-label={`Explorar todas las ${allFestividades.length} festividades`}
                >
                  <Search className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
                  <span>Explorar todas ({allFestividades.length.toLocaleString('es-PE')})</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </header>

      {/* FIRST-VISIT 3-STEP MICRO-GUIDE */}
      {showGuide && (
        <div className="fixed top-32 left-1/2 -translate-x-1/2 z-30 w-[92%] max-w-md surface-raised rounded-2xl p-5">
          <div className="flex items-start justify-between gap-2">
            <h2 className="font-editorial text-lg font-bold text-[#fffbeb]">
              Bienvenido al taller festivo del planeta
            </h2>
            <button
              type="button"
              onClick={dismissGuide}
              className="p-1 rounded-xl text-[#99cfc4] hover:text-[#fffbeb] cursor-pointer"
              aria-label="Cerrar guía"
            >
              <X className="w-4 h-4" strokeWidth={1.75} />
            </button>
          </div>
          <ol className="mt-3 space-y-2 text-xs text-[#d9f2ec] leading-relaxed">
            <li>
              <span className="font-semibold text-[#fbbf24]">1. Explora 5,000+ pueblos y ciudades</span>{' '}
              tocando las luces brillantes y pines del planeta.
            </li>
            <li>
              <span className="font-semibold text-[#fbbf24]">2. Toca a los 5 Guardianes abajo</span>{' '}
              para soltar lluvias de regalos y descubrir curiosidades de cada temporada.
            </li>
            <li>
              <span className="font-semibold text-[#fbbf24]">3. Envía tu bengala real:</span>{' '}
              escribe un recuerdo o deseo sincero y ilumínalo en vivo para todos.
            </li>
          </ol>
          <div className="mt-4 flex justify-end gap-2">
            <button
              type="button"
              onClick={dismissGuide}
              className="btn-secondary px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer"
            >
              Entendido
            </button>
            <button
              type="button"
              onClick={() => {
                dismissGuide();
                setLaunchOpen(true);
              }}
              className="btn-primary px-4 py-2 rounded-xl font-semibold text-xs cursor-pointer"
            >
              Enviar mi bengala
            </button>
          </div>
        </div>
      )}

      {/* 3. SELECTED TRADITION CARD:
          - Desktop (lg+): Always visible bottom-left with stamps pill
          - Mobile/Tablet (< lg): Sleek 1-line pill chip leaving the 3D globe wide open (tap to expand full card!) */}
      <aside className="hidden lg:flex pointer-events-none fixed bottom-4 left-4 z-20 flex-col gap-2 w-80">
        {stamps.length > 0 && (
          <div className="pointer-events-auto self-start inline-flex items-center gap-1.5 rounded-full bg-[#082235]/90 border border-[#fbbf24]/50 px-3 py-1 text-[11px] font-bold text-[#fbbf24] shadow-md">
            <Stamp className="w-3.5 h-3.5" strokeWidth={1.75} />
            <span>Mis Estampillas: {Math.min(5, stamps.length)}/5</span>
          </div>
        )}
        <div className="pointer-events-auto">
          <CountdownClock
            badgeLabel={eventoActivo?.categoria || 'Celebración activa'}
            heading={`Guardián: ${activeGuardian.nombre}`}
            evento={eventoActivo}
            variant="chumbivilcas"
            onFocus={handleSelectEvento}
            onEventFinished={handleEventFinished}
            onReact={handleQuickReaction}
          />
        </div>
      </aside>

      {/* Mobile compact tradition chip / expandable card */}
      <div className="lg:hidden pointer-events-none fixed bottom-[148px] sm:bottom-[178px] left-3 right-3 z-20 flex flex-col items-center gap-2">
        {mobileClockExpanded ? (
          <div className="pointer-events-auto w-full max-w-sm relative">
            <button
              type="button"
              onClick={() => setMobileClockExpanded(false)}
              aria-label="Minimizar tarjeta de tradición"
              className="absolute top-2.5 right-2.5 z-10 p-1 rounded-lg bg-[#082235]/90 border border-[#fbbf24]/30 text-[#d9f2ec] cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
            <CountdownClock
              badgeLabel={eventoActivo?.categoria || 'Celebración activa'}
              heading={`Guardián: ${activeGuardian.nombre}`}
              evento={eventoActivo}
              variant="chumbivilcas"
              onFocus={handleSelectEvento}
              onEventFinished={handleEventFinished}
              onReact={handleQuickReaction}
            />
          </div>
        ) : (
          eventoActivo && (
            <button
              type="button"
              onClick={() => setMobileClockExpanded(true)}
              className="pointer-events-auto surface-hud rounded-full px-3.5 py-1.5 max-w-full inline-flex items-center gap-2 text-xs text-[#fffbeb] cursor-pointer"
            >
              <MapPin className="w-3.5 h-3.5 text-[#fbbf24] shrink-0" />
              <span className="truncate font-semibold">{eventoActivo.distritoOSede}</span>
              <span className="text-[#99cfc4] shrink-0 tabular-nums">
                {formatCalendarDate(eventoActivo.fechaISO)}
              </span>
              {stamps.length > 0 && (
                <span className="inline-flex items-center gap-0.5 rounded-full bg-[#fbbf24]/20 text-[#fbbf24] px-1.5 py-0.5 text-[10px] font-bold shrink-0">
                  <Stamp className="w-2.5 h-2.5" />
                  {Math.min(5, stamps.length)}/5
                </span>
              )}
            </button>
          )
        )}
      </div>

      {/* 4. COLLAPSIBLE RANKING PANEL (Starts collapsed on ALL screen sizes!) */}
      {rankingOpen && (
        <aside className="fixed top-[116px] lg:top-24 right-3 left-3 sm:left-auto sm:w-80 z-30 surface-raised rounded-2xl p-4 space-y-3 max-h-[65dvh] overflow-y-auto hud-scrollbar animate-fade-in-up">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-sm font-bold text-[#fbbf24]">
              Lugares con más luz hoy
            </h2>
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#34d399]">
                <span className="w-2 h-2 rounded-full bg-[#34d399]" aria-hidden="true" />
                En vivo
              </span>
              <button
                type="button"
                onClick={() => setRankingOpen(false)}
                className="p-1 rounded-xl text-[#d9f2ec] hover:text-[#fffbeb] cursor-pointer"
                aria-label="Cerrar Top Energía"
              >
                <X className="w-4 h-4" strokeWidth={1.75} />
              </button>
            </div>
          </div>
          <div className="space-y-2.5">
            {topSedes.map((item, idx) => {
              const pct = Math.round((item.energia / maxEnergia) * 100);
              return (
                <button
                  key={item.sede}
                  type="button"
                  onClick={() => handleFlyToCoords(item.lat, item.lng)}
                  className="w-full text-left space-y-1 cursor-pointer group"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[#d9f2ec] group-hover:text-[#fffbeb] truncate pr-2 font-medium">
                      <span className="tabular-nums font-bold text-[#fbbf24] mr-2">
                        {idx + 1}.
                      </span>
                      {item.sede}
                    </span>
                    <span className="tabular-nums font-bold text-[#fffbeb]">
                      {item.energia} pts
                    </span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-[#071826] overflow-hidden">
                    <div
                      className={`h-full rounded-full ${
                        idx === 0
                          ? 'bg-gradient-to-r from-[#ef4444] to-[#fbbf24]'
                          : 'bg-[#22d3ee]/85'
                      }`}
                      style={{ width: `${item.energia > 0 ? Math.max(12, pct) : 0}%` }}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        </aside>
      )}

      {/* 5. BOTTOM INTERACTIVE WORKSHOP BAR:
          - Mobile/Tablet (< lg): Guardians stacked ABOVE the CTA row so their popup bubble NEVER hides the CTA buttons!
          - Desktop (lg+): CTA buttons centered under the globe, Interactive Guardian Corner neatly in open bottom-right corner! */}
      <div className="pointer-events-none fixed bottom-0 pb-[max(0.65rem,env(safe-area-inset-bottom))] sm:pb-3 left-0 right-0 z-30 flex flex-col items-center gap-2 px-3 lg:block lg:pb-0">
        <div className="lg:fixed lg:bottom-4 lg:right-4 pointer-events-auto">
          <InteractiveGuardianCorner
            festividades={allFestividades}
            musicState={musicState}
            onTriggerToyShower={handleTriggerToyShower}
            onSelectRecommendation={handleSelectGuardianRecommendation}
          />
        </div>

        <div className="pointer-events-auto flex items-center justify-center gap-2 lg:fixed lg:bottom-4 lg:left-1/2 lg:-translate-x-1/2">
          <button
            type="button"
            disabled={spinBoost || !allFestividades.length}
            onClick={handleSurpriseTrip}
            aria-label="Ver otra tradición aleatoria del mundo"
            className="btn-secondary inline-flex items-center gap-2 px-3 sm:px-4 py-2.5 sm:py-3 rounded-xl text-xs sm:text-sm font-semibold cursor-pointer disabled:opacity-55"
          >
            <Shuffle
              className={`w-4 h-4 text-[#fbbf24] shrink-0 ${spinBoost ? 'animate-spin' : ''}`}
              strokeWidth={1.75}
            />
            <span>{spinBoost ? 'Viajando...' : 'Ver otra tradición'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              dismissGuide();
              setLaunchOpen(true);
            }}
            className="btn-primary inline-flex items-center gap-2 px-3.5 sm:px-5 py-2.5 sm:py-3 rounded-xl font-semibold text-xs sm:text-sm cursor-pointer"
          >
            <Mail className="w-4 h-4 shrink-0" strokeWidth={1.75} />
            <span className="sm:hidden">Escribir a Santa</span>
            <span className="hidden sm:inline">Escribir carta a Santa y lanzar bengala</span>
          </button>
        </div>
      </div>

      {/* Cultural Discovery Card from Ver otra tradición */}
      <SurpriseDiscoveryCard
        evento={surpriseEvent}
        discoveredCount={Math.max(1, discoveredIds.length)}
        spinning={spinBoost}
        onRollAgain={handleSurpriseTrip}
        onLaunchHere={() => {
          setSurpriseEvent(null);
          setLaunchOpen(true);
        }}
        onClose={() => setSurpriseEvent(null)}
      />

      {/* MODALS & FULLSCREEN z-[9999] GUARDIAN CUTSCENE */}
      <LiveFlareStream
        bengalas={bengalas}
        open={mailboxOpen}
        stampCount={stamps.length}
        onClose={() => setMailboxOpen(false)}
        onSelectFlare={(b) => handleFlyToCoords(b.endLat, b.endLng)}
        onReact={handleQuickReaction}
      />

      <LaunchFlareModal
        open={launchOpen}
        eventoActivo={eventoActivo}
        clientTag={clientTagRef.current}
        stampCount={stamps.length}
        onClose={() => setLaunchOpen(false)}
        onCoalRejected={handleCoalRejected}
        onFlareLaunched={launchHeroFlare}
        onOpenMailbox={() => setMailboxOpen(true)}
      />

      <GuardianOutcomeOverlay
        outcome={guardianOutcome}
        onLaunchConfirm={handleConfirmOwnLaunch}
        onCleanCoal={() => {
          setGuardianOutcome(null);
          setLaunchOpen(true);
        }}
      />

      <SuggestEventModal open={suggestOpen} onClose={() => setSuggestOpen(false)} />

      <SearchFestividadesModal
        open={searchOpen}
        festividades={allFestividades}
        eventoActivoId={eventoActivo?.id}
        onSelect={handleSelectEvento}
        onClose={() => setSearchOpen(false)}
      />
    </div>
  );
}
