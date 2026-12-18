import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Compass,
  Globe2,
  HelpCircle,
  MapPin,
  Plus,
  Rocket,
  Search,
  Send,
  Shuffle,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import CountdownClock from '../components/CountdownClock';
import LaunchFlareModal from '../components/LaunchFlareModal';
import GuardianOutcomeOverlay from '../components/GuardianOutcomeOverlay';
import SuggestEventModal from '../components/SuggestEventModal';
import LiveFlareStream from '../components/LiveFlareStream';
import SearchFestividadesModal from '../components/SearchFestividadesModal';
import WarmFirefliesCanvas from '../components/WarmFirefliesCanvas';
import SparkBurstLayer from '../components/SparkBurstLayer';
import MiniGuardianHost from '../components/MiniGuardianHost';
import SurpriseDiscoveryCard from '../components/SurpriseDiscoveryCard';
import { resolveGuardian } from '../data/seedFestividades';
import { ensureAnonymousAuth } from '../lib/firebase';
import {
  subscribeBengalas,
  subscribeFestividades,
  subscribePortadaConfig,
} from '../services/dataService';
import {
  installAutoAudioUnlock,
  playSpatialChime,
  playSurpriseSpin,
  subscribeSoundState,
  toggleSound,
} from '../utils/soundEngine';
import { formatCalendarDate } from '../utils/dateLabel';
import { resolvePortadaCopy } from '../utils/headline';

const GameGlobe = React.lazy(() => import('../components/GameGlobe'));
const GUIDE_SEEN_KEY = 'celebrations_guide_seen_v2';
const DISCOVERED_KEY = 'celebrations_discovered_today_v2';

const REACTION_PALETTE = {
  calor: ['#fb923c', '#f59e0b', '#fef08a'],
  chispa: ['#fbbf24', '#34d399', '#fef08a'],
  fiesta: ['#34d399', '#2dd4bf', '#f59e0b'],
};

export default function ArenaPage() {
  const [festividades, setFestividades] = useState([]);
  const [bengalas, setBengalas] = useState([]);
  const [portadaConfig, setPortadaConfig] = useState(null);
  const [filtro, setFiltro] = useState('todos');
  const [mobileRankingOpen, setMobileRankingOpen] = useState(false);
  const [showGuide, setShowGuide] = useState(() => {
    try {
      return !localStorage.getItem(GUIDE_SEEN_KEY);
    } catch {
      return true;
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

  const [soundState, setSoundState] = useState({ enabled: true, unlocked: false, pulsing: false });
  const [sparkBursts, setSparkBursts] = useState([]);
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

  const dismissGuide = () => {
    setShowGuide(false);
    try {
      localStorage.setItem(GUIDE_SEEN_KEY, '1');
    } catch {
      // ignore
    }
  };

  const triggerTripleShockwave = useCallback((lat, lng, esLegendaria = false, flareMeta = null) => {
    [0, 240, 480].forEach((delay, idx) => {
      setTimeout(() => {
        const ringId = `ring-${Date.now()}-${idx}`;
        setImpactRings((prev) => [...prev.slice(-6), { id: ringId, lat, lng, esLegendaria }]);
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
      playSpatialChime();
      setTimeout(() => {
        triggerTripleShockwave(flare.endLat, flare.endLng, flare.esLegendaria, flare);
      }, 1500);
      setLiveToast(flare);
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      toastTimerRef.current = setTimeout(() => setLiveToast(null), 4000);
    },
    [triggerTripleShockwave]
  );

  useEffect(() => {
    ensureAnonymousAuth();
    const uninstallAudio = installAutoAudioUnlock();
    const unsubSound = subscribeSoundState(setSoundState);
    const unsubPortada = subscribePortadaConfig(setPortadaConfig);

    const unsubFest = subscribeFestividades((items) => {
      const visible = items.filter((f) => !f.oculta);
      setFestividades(visible);
      setEventoActivo((prev) => {
        if (prev && visible.some((v) => v.id === prev.id)) return prev;
        const now = Date.now();
        const nextUpcoming = visible.find(
          (f) => new Date(f.fechaISO).getTime() + 86400000 >= now
        );
        return nextUpcoming || visible.find((f) => f.fijadaEnPortada) || visible[0] || null;
      });
    });

    const unsubBen = subscribeBengalas(setBengalas, handleRemoteFlare);

    return () => {
      uninstallAudio();
      unsubSound();
      unsubPortada();
      unsubFest();
      unsubBen();
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      if (spinTimerRef.current) clearTimeout(spinTimerRef.current);
    };
  }, [handleRemoteFlare]);

  // Top horizontal strip shows ONLY the 15 most upcoming festivities to keep UI clean
  const festividadesBarra = useMemo(() => {
    const now = Date.now();
    let list = festividades;
    if (filtro === 'proximas') {
      const upcoming = festividades.filter(
        (f) => new Date(f.fechaISO).getTime() + 86400000 >= now
      );
      list = upcoming.length ? upcoming : festividades;
    } else if (filtro === 'tradicion') {
      list = festividades.filter((f) => f.categoria === 'Tradición & Cultura');
    } else if (filtro === 'capitales') {
      list = festividades.filter((f) => f.categoria === 'Grandes Capitales');
    }
    return list.slice(0, 15);
  }, [festividades, filtro]);

  // Real accumulated ranking strictly from festividades.energiaTotal (active energy > 0 first)
  const topSedes = useMemo(() => {
    const bySede = new Map();
    for (const f of festividades) {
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
  }, [festividades]);

  const maxEnergia = Math.max(1, ...topSedes.map((s) => s.energia));
  const activeGuardian = useMemo(() => resolveGuardian(eventoActivo), [eventoActivo]);

  const handleSelectEvento = (evento) => {
    if (!evento) return;
    setEventoActivo(evento);
    setCameraTarget({
      lat: Number(evento.lat),
      lng: Number(evento.lng),
      altitude: 0.9,
      duration: 1600,
      autoRotate: false,
      nonce: Date.now(),
    });
  };

  const handleQuickReaction = useCallback(
    ({ kind, x, y, lat, lng }) => {
      const reduced =
        typeof window !== 'undefined' &&
        window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

      if (!reduced) {
        const colors = REACTION_PALETTE[kind] || REACTION_PALETTE.chispa;
        const burstId = `burst-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        const particles = Array.from({ length: 10 }, (_, idx) => {
          const angle = (Math.PI * 2 * idx) / 10 + (Math.random() - 0.5) * 0.4;
          const dist = 28 + Math.random() * 32;
          return {
            dx: Math.round(Math.cos(angle) * dist),
            dy: Math.round(Math.sin(angle) * dist - 12),
            size: 4 + Math.floor(Math.random() * 4),
            color: colors[idx % colors.length],
          };
        });
        setSparkBursts((prev) => [...prev.slice(-6), { id: burstId, x, y, particles }]);
        setTimeout(() => {
          setSparkBursts((prev) => prev.filter((b) => b.id !== burstId));
        }, 720);
      }

      const rLat = Number(lat ?? eventoActivo?.lat);
      const rLng = Number(lng ?? eventoActivo?.lng);
      if (!Number.isNaN(rLat) && !Number.isNaN(rLng) && !(rLat === 0 && rLng === 0)) {
        const ringId = `react-ring-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
        setImpactRings((prev) => [
          ...prev.slice(-6),
          { id: ringId, lat: rLat, lng: rLng, esLegendaria: true },
        ]);
        setTimeout(() => {
          setImpactRings((prev) => prev.filter((r) => r.id !== ringId));
        }, 2400);
      }
    },
    [eventoActivo]
  );

  const handleSurpriseTrip = useCallback(() => {
    if (!festividades.length || spinBoost) return;
    dismissGuide();

    const poolNotSeen = festividades.filter(
      (f) => f.id !== eventoActivo?.id && !discoveredIds.includes(f.id)
    );
    const poolDifferent = festividades.filter((f) => f.id !== eventoActivo?.id);
    const pool = poolNotSeen.length
      ? poolNotSeen
      : poolDifferent.length
        ? poolDifferent
        : festividades;
    const picked = pool[Math.floor(Math.random() * pool.length)];
    if (!picked) return;

    playSurpriseSpin();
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
  }, [festividades, spinBoost, eventoActivo, discoveredIds, triggerTripleShockwave]);

  const handleResetGlobal = () => {
    setCameraTarget({
      lat: -14.4455,
      lng: -72.0844,
      altitude: 2.2,
      duration: 1600,
      autoRotate: true,
      nonce: Date.now(),
    });
  };

  const handleEventFinished = useCallback(
    (finishedEvent) => {
      const now = Date.now();
      const next = festividades.find(
        (f) => f.id !== finishedEvent.id && new Date(f.fechaISO).getTime() + 86400000 >= now
      );
      if (next) setEventoActivo(next);
    },
    [festividades]
  );

  const handleFlareEvaluated = (res) => {
    setLaunchOpen(false);
    setGuardianOutcome(res);
  };

  const handleConfirmOwnLaunch = () => {
    if (!guardianOutcome) return;
    const { id, origin, evento, mensaje, alias, puntaje, esLegendaria } = guardianOutcome;
    setGuardianOutcome(null);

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
    }, 1500);

    setTimeout(() => {
      setHeroFlare((curr) => (curr?.id === heroObj.id ? null : curr));
    }, 5200);
  };

  const handleFlyToCoords = (lat, lng) => {
    setMobileRankingOpen(false);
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
    <div className="starfield-bg h-[100dvh] w-screen overflow-hidden relative text-[#f2f7f4]">
      <WarmFirefliesCanvas />
      <SparkBurstLayer bursts={sparkBursts} />

      {/* 1. TRUE 100vw x 100dvh FULLSCREEN 3D PLANET */}
      <Suspense
        fallback={
          <div className="fixed inset-0 z-0 flex items-center justify-center">
            <div className="w-56 h-56 rounded-full bg-[#0b2a22]/60 border border-[#f2f7f4]/10" />
          </div>
        }
      >
        <GameGlobe
          eventoActivo={eventoActivo}
          puntosActivos={festividades}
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
            className="w-full surface-raised rounded-xl px-4 py-2.5 text-xs text-left flex items-center gap-2.5 cursor-pointer"
          >
            <Rocket className="w-4 h-4 text-[#f59e0b] shrink-0" strokeWidth={1.5} />
            <span className="truncate text-[#f2f7f4]">
              <span className="font-medium">{liveToast.alias}</span> envió una bengala desde{' '}
              <span className="text-[#b6d1c6]">{liveToast.origenCiudad}</span> hacia{' '}
              <span className="text-[#f59e0b]">{liveToast.destinoFiesta}</span>
            </span>
          </button>
        </div>
      )}

      {/* 2. TOP HEADER + 15-EVENT STRIP (lg:pr-88 clears top-right ranking) */}
      <header className="pointer-events-none fixed top-0 left-0 right-0 z-20 px-4 sm:px-6 pt-3 pb-3 bg-gradient-to-b from-[#07231c]/95 via-[#07231c]/55 to-transparent">
        <div className="max-w-[1600px] mx-auto space-y-2.5">
          <div className="pointer-events-auto flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-[#0b2a22] border border-[#f2f7f4]/12 flex items-center justify-center shrink-0">
                <Compass className="w-4 h-4 text-[#f59e0b]" strokeWidth={1.5} />
              </div>
              <div className="min-w-0">
                <h1 className="font-editorial text-sm sm:text-xl font-medium text-[#f2f7f4] leading-snug truncate">
                  {portadaCopy.titulo}
                </h1>
                <p className="hidden md:block text-xs text-[#b6d1c6] truncate mt-0.5">
                  {portadaCopy.subtitulo}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => toggleSound()}
                aria-label={
                  soundState.enabled ? 'Silenciar sonido ambiente' : 'Activar sonido ambiente'
                }
                aria-pressed={soundState.enabled}
                className="btn-secondary rounded-lg px-2.5 py-1.5 text-xs font-medium inline-flex items-center gap-2 cursor-pointer"
                title="Sonido ambiente"
              >
                {soundState.enabled ? (
                  <>
                    <Volume2 className="w-4 h-4 text-[#b6d1c6] shrink-0" strokeWidth={1.5} />
                    <span className="hidden md:inline text-[#f2f7f4]">Sonido ambiente</span>
                    <span className="inline-flex items-end gap-0.5 h-3" aria-hidden="true">
                      <span
                        className={`w-0.5 rounded-full bg-[#f59e0b] ${
                          soundState.unlocked ? 'h-3 animate-sound-bar-1' : 'h-1.5'
                        }`}
                      />
                      <span
                        className={`w-0.5 rounded-full bg-[#34d399] ${
                          soundState.unlocked ? 'h-3 animate-sound-bar-2' : 'h-2.5'
                        }`}
                      />
                      <span
                        className={`w-0.5 rounded-full bg-[#f59e0b] ${
                          soundState.unlocked ? 'h-2.5 animate-sound-bar-3' : 'h-1.5'
                        }`}
                      />
                    </span>
                  </>
                ) : (
                  <>
                    <VolumeX className="w-4 h-4 text-[#7ea597] shrink-0" strokeWidth={1.5} />
                    <span className="hidden md:inline text-[#7ea597]">Silencio</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => setMobileRankingOpen((v) => !v)}
                aria-label="Ver lugares con más luz hoy"
                className={`lg:hidden btn-secondary rounded-lg px-2.5 py-1.5 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer ${
                  mobileRankingOpen ? 'border-[#f59e0b]/50 text-[#f2f7f4]' : ''
                }`}
              >
                <Trophy className="w-4 h-4 text-[#b6d1c6]" strokeWidth={1.5} />
                <span className="hidden sm:inline">Lugares con luz</span>
              </button>

              <button
                type="button"
                onClick={handleResetGlobal}
                aria-label="Vista global"
                title="Vista global"
                className="btn-secondary rounded-lg px-2.5 py-1.5 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Globe2 className="w-4 h-4 text-[#b6d1c6]" strokeWidth={1.5} />
                <span className="hidden sm:inline">Vista global</span>
              </button>

              <button
                type="button"
                onClick={() => setSuggestOpen(true)}
                aria-label="Sugerir fiesta"
                title="Sugerir fiesta"
                className="btn-secondary rounded-lg px-2.5 py-1.5 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-4 h-4 text-[#b6d1c6]" strokeWidth={1.5} />
                <span className="hidden sm:inline">Sugerir fiesta</span>
              </button>

              <button
                type="button"
                onClick={() => setShowGuide((v) => !v)}
                className="btn-secondary rounded-lg p-1.5 text-[#b6d1c6] hover:text-[#f2f7f4] cursor-pointer"
                title="Cómo funciona este mapa"
                aria-label="Cómo funciona este mapa"
              >
                <HelpCircle className="w-4 h-4" strokeWidth={1.5} />
              </button>
            </div>
          </div>

          <div className="pointer-events-auto lg:pr-88 flex flex-col gap-2">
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
                  className={`shrink-0 px-3 py-1 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                    filtro === t.id
                      ? 'bg-[#17483a] text-[#f2f7f4] border border-[#f59e0b]/45'
                      : 'bg-[#0b2a22]/80 border border-[#f2f7f4]/10 text-[#b6d1c6] hover:text-[#f2f7f4]'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2 overflow-x-auto hud-scrollbar pb-0.5">
              {festividadesBarra.map((f) => {
                const active = eventoActivo?.id === f.id;
                const dateShort = formatCalendarDate(f.fechaISO);
                return (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => handleSelectEvento(f)}
                    className={`shrink-0 inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs border transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#17483a] text-[#f2f7f4] border-[#f59e0b]/60 font-medium'
                        : 'bg-[#0b2a22]/80 text-[#b6d1c6] border-[#f2f7f4]/10 hover:border-[#f2f7f4]/25 hover:text-[#f2f7f4]'
                    }`}
                  >
                    <MapPin className="w-3.5 h-3.5 text-[#7ea597] shrink-0" strokeWidth={1.5} />
                    <span className="font-mono tabular-nums text-[11px]">{dateShort}</span>
                    <span className="opacity-45">·</span>
                    <span className="max-w-36 truncate">{f.titulo}</span>
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() => setSearchOpen(true)}
                className="btn-secondary shrink-0 inline-flex items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-medium text-[#f2f7f4] cursor-pointer"
                aria-label={`Explorar todas las ${festividades.length} festividades`}
              >
                <Search className="w-3.5 h-3.5 text-[#7ea597] shrink-0" strokeWidth={1.5} />
                <span>Explorar todas ({festividades.length})</span>
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* FIRST-VISIT 3-STEP MICRO-GUIDE */}
      {showGuide && (
        <div className="fixed top-32 left-1/2 -translate-x-1/2 z-30 w-[92%] max-w-md surface-raised rounded-2xl p-5">
          <div className="flex items-start justify-between gap-2">
            <h2 className="font-editorial text-base font-medium text-[#f2f7f4]">
              Cómo funciona este mapa
            </h2>
            <button
              type="button"
              onClick={dismissGuide}
              className="p-1 rounded-lg text-[#7ea597] hover:text-[#f2f7f4] cursor-pointer"
              aria-label="Cerrar guía"
            >
              <X className="w-4 h-4" strokeWidth={1.5} />
            </button>
          </div>
          <ol className="mt-3 space-y-2 text-xs text-[#b6d1c6] leading-relaxed">
            <li>
              <span className="font-medium text-[#f2f7f4]">1. Elige una celebración</span> en los
              puntos luminosos del globo o en la tira superior.
            </li>
            <li>
              <span className="font-medium text-[#f2f7f4]">2. Envía una bengala</span> con un deseo
              o recuerdo auténtico desde tu ciudad.
            </li>
            <li>
              <span className="font-medium text-[#f2f7f4]">3. Pasa la prueba del guardián:</span> si
              tu saludo es genuino cruza el planeta en 3D; si es spam o automático recibes carbón.
            </li>
          </ol>
          <div className="mt-4 flex justify-end gap-2">
            <button
              type="button"
              onClick={dismissGuide}
              className="btn-secondary px-4 py-2 rounded-lg text-xs font-medium cursor-pointer"
            >
              Entendido
            </button>
            <button
              type="button"
              onClick={() => {
                dismissGuide();
                setLaunchOpen(true);
              }}
              className="btn-primary px-4 py-2 rounded-lg font-medium text-xs cursor-pointer"
            >
              Enviar mi bengala
            </button>
          </div>
        </div>
      )}

      {/* 3. BOTTOM-LEFT UNIFIED VERTICAL CONTAINER (zero overlap between streams and clock) */}
      <aside className="pointer-events-none fixed bottom-20 left-4 right-4 sm:right-auto z-20 flex flex-col gap-3 max-w-sm">
        <LiveFlareStream
          bengalas={bengalas}
          onSelectFlare={(b) => handleFlyToCoords(b.endLat, b.endLng)}
          onReact={handleQuickReaction}
        />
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

      {/* 4. DESKTOP TOP-RIGHT RANKING (lg:top-28 right-4, zero collision with strip) */}
      <aside className="hidden lg:block pointer-events-none fixed top-28 right-4 z-20 w-80">
        <div className="pointer-events-auto surface-hud rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-medium text-[#f2f7f4]">
              Lugares con más luz hoy
            </h2>
            <span className="inline-flex items-center gap-1.5 text-xs font-mono text-[#b6d1c6]">
              <span className="w-2 h-2 rounded-full bg-[#34d399]" aria-hidden="true" />
              En vivo
            </span>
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
                    <span className="text-[#b6d1c6] group-hover:text-[#f2f7f4] truncate pr-2 transition-colors">
                      <span className="font-mono tabular-nums text-[#7ea597] mr-2">
                        {idx + 1}.
                      </span>
                      {item.sede}
                    </span>
                    <span className="font-mono tabular-nums text-xs text-[#f2f7f4]">
                      {item.energia} pts
                    </span>
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-[#07231c] overflow-hidden">
                    <div
                      className={`h-full rounded-full ${
                        idx === 0 ? 'bg-[#f59e0b]' : 'bg-[#2dd4bf]/75'
                      }`}
                      style={{ width: `${item.energia > 0 ? Math.max(12, pct) : 0}%` }}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </aside>

      {/* MOBILE / TABLET (< 1024px) RANKING DRAWER */}
      {mobileRankingOpen && (
        <div className="lg:hidden fixed top-28 right-4 left-4 sm:left-auto sm:w-80 z-30 surface-raised rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-medium text-[#f2f7f4]">
              Lugares con más luz hoy
            </h2>
            <button
              type="button"
              onClick={() => setMobileRankingOpen(false)}
              className="p-1 rounded-lg text-[#b6d1c6] hover:text-[#f2f7f4] cursor-pointer"
              aria-label="Cerrar panel de lugares con más luz"
            >
              <X className="w-4 h-4" strokeWidth={1.5} />
            </button>
          </div>
          <div className="space-y-2.5">
            {topSedes.map((item, idx) => {
              const pct = Math.round((item.energia / maxEnergia) * 100);
              return (
                <button
                  key={item.sede}
                  type="button"
                  onClick={() => handleFlyToCoords(item.lat, item.lng)}
                  className="w-full text-left space-y-1 cursor-pointer"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[#b6d1c6] truncate pr-2">
                      <span className="font-mono tabular-nums text-[#7ea597] mr-2">
                        {idx + 1}.
                      </span>
                      {item.sede}
                    </span>
                    <span className="font-mono tabular-nums text-[#f2f7f4]">
                      {item.energia} pts
                    </span>
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-[#07231c] overflow-hidden">
                    <div
                      className={`h-full rounded-full ${
                        idx === 0 ? 'bg-[#f59e0b]' : 'bg-[#2dd4bf]/75'
                      }`}
                      style={{ width: `${item.energia > 0 ? Math.max(12, pct) : 0}%` }}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* 5. BOTTOM ACTION BAR: Quiet secondary Viaje sorpresa + Single solid primary CTA + Mini-Guardian host */}
      <div className="pointer-events-none fixed bottom-4 left-0 right-0 z-30 flex items-end justify-center gap-2 sm:gap-3 px-4">
        <button
          type="button"
          disabled={spinBoost || !festividades.length}
          onClick={handleSurpriseTrip}
          aria-label="Viaje sorpresa: descubrir una festividad aleatoria del mundo"
          className="pointer-events-auto btn-secondary inline-flex items-center gap-2 px-3.5 sm:px-4 py-2.5 sm:py-3 rounded-lg text-xs sm:text-sm font-medium cursor-pointer disabled:opacity-55"
        >
          <Shuffle
            className={`w-4 h-4 text-[#b6d1c6] shrink-0 ${spinBoost ? 'animate-spin' : ''}`}
            strokeWidth={1.5}
          />
          <span>{spinBoost ? 'Viajando' : 'Viaje sorpresa'}</span>
        </button>

        <button
          type="button"
          onClick={() => {
            dismissGuide();
            setLaunchOpen(true);
          }}
          className="pointer-events-auto btn-primary inline-flex items-center gap-2 px-4 sm:px-6 py-2.5 sm:py-3 rounded-lg font-medium text-xs sm:text-sm cursor-pointer"
        >
          <Send className="w-4 h-4 shrink-0" strokeWidth={1.5} />
          <span className="sm:hidden">Enviar bengala</span>
          <span className="hidden sm:inline">Enviar bengala desde tu ciudad</span>
        </button>

        <MiniGuardianHost
          guardian={activeGuardian}
          onTapLaunch={() => {
            dismissGuide();
            setLaunchOpen(true);
          }}
        />
      </div>

      {/* Cultural Discovery Card from Viaje sorpresa */}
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
      <LaunchFlareModal
        open={launchOpen}
        eventoActivo={eventoActivo}
        clientTag={clientTagRef.current}
        onClose={() => setLaunchOpen(false)}
        onEvaluated={handleFlareEvaluated}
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
        festividades={festividades}
        eventoActivoId={eventoActivo?.id}
        onSelect={handleSelectEvento}
        onClose={() => setSearchOpen(false)}
      />
    </div>
  );
}
