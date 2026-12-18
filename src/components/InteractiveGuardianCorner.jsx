import React, { useMemo, useRef, useState } from 'react';
import { ArrowRight, MapPin, Sparkles, X } from 'lucide-react';
import { GUARDIAN_REWARD_IMAGES, resolveGuardian } from '../data/seedFestividades';
import { playGuardianTrack } from '../utils/audioPlayer';

const GUARDIAN_LIST = [
  { nombre: 'Papá Noel', img: '/guardians/santa.webp' },
  { nombre: 'Reyes Magos', img: '/guardians/reyes.webp' },
  { nombre: 'Dragón Imperial', img: '/guardians/dragon.webp' },
  { nombre: 'Guardián del Sol', img: '/guardians/sol.webp' },
  { nombre: 'Espíritu Catrina', img: '/guardians/catrina.webp' },
];

// Curated authentic cultural spotlights tied to real catalog ids / featured localities
const CURATED_STORY_BY_ID = {
  'fest-01-wayliya-2026':
    'En Santo Tomás, Perú, el 25 de diciembre bailan Wayliya con violines y saldan cuentas del año en el Takanakuy con un abrazo.',
  'fest-02-aniv-santo-tomas':
    'Santo Tomás, Perú, despide diciembre con serenatas andinas, fuego en la plaza y comparsas de fin de año.',
  'fest-03-anio-nuevo-sidney':
    'La bahía de Sídney es de las primeras grandes ciudades en recibir el año con su icónico puente iluminado de colores.',
  'fest-04-bajada-reyes':
    'En Santo Tomás, Perú, el 6 de enero la Bajada de Reyes despide los nacimientos con zapateo de Wayliya en las alturas.',
  'fest-05-reyes-madrid':
    'Madrid llena la noche del 5 y 6 de enero de carrozas iluminadas y lluvia de caramelos para familias en toda la ciudad.',
  'fest-06-aniv-livitaca':
    'Livitaca, Perú, celebra enero con danzas de altura, música tradicional y encuentro en su plaza festiva.',
  'fest-07-candelaria-puno':
    'En Puno, febrero reúne miles de danzantes, bandas de bronces y trajes bordados a orillas del lago Titicaca.',
  'fest-08-anio-nuevo-lunar':
    'Pekín enciende faroles rojos y danzas del dragón para atraer buena fortuna y renovación en el Año Nuevo Lunar.',
  'fest-09-carnaval-rio':
    'Río de Janeiro transforma febrero en un río de percusión, sambas enredo y carrozas monumentales.',
  'fest-10-carnaval-andino':
    'En Santo Tomás, Perú, febrero suena a coplas de q’ashwa improvisadas, serpentinas y yunzas compartidas.',
  'fest-12-hanami-tokio':
    'En Tokio, amigos y familias tienden mantas bajo los cerezos en flor para brindar y celebrar la primavera.',
  'fest-15-aniv-provincial':
    'Cada junio Santo Tomás, Perú, reúne lazo tradicional, jinetes chumbivilcanos y música en el aniversario provincial.',
  'fest-16-inti-raymi-cusco':
    'En Cusco, el 24 de junio el Inti Raymi revive la ceremonia solar en Sacsayhuamán ante viajeros de todo el mundo.',
  'fest-17-velille-julio':
    'Velille, Perú, celebra julio con ferias patronales, bandas y reencuentro de familias en la plaza.',
  'fest-19-fiestas-patrias-lima':
    'Lima enciende la costa con música criolla, desfiles y gastronomía festiva en todo el Perú.',
  'fest-20-natividad-santo-tomas':
    'Cada septiembre la Feria Virgen de la Natividad llena Santo Tomás de música viva y encuentros regionales.',
  'fest-21-aniv-chamaca':
    'Chamaca, Perú, celebra septiembre con arpas tradicionales, desfiles y encuentro ganadero de altura.',
  'fest-22-aniv-llusco':
    'Llusco, Perú, abre octubre con feria cultural, danzas comunitarias y música de los Andes.',
  'fest-23-diwali-delhi':
    'En Nueva Delhi, millones de lámparas de aceite iluminan patios, templos y cielos durante Diwali.',
  'fest-24-dia-muertos-cdmx':
    'Ciudad de México cubre avenidas de cempasúchil, catrinas y altares alegres para recordar con música.',
  'fest-25-aniv-colquemarca':
    'Colquemarca, Perú, celebra noviembre con comparsas tradicionales y sabores de su tierra.',
  'fest-26-navidad-global-2027':
    'Santo Tomás y las ciudades del mundo vuelven a conectar luces y coplas navideñas cada 25 de diciembre.',
};

const CURATED_STORY_BY_SEDE = {
  'San Lorenzo Cacaotepec':
    'En San Lorenzo Cacaotepec (Oaxaca), México, diciembre reúne rábanos tallados, posadas iluminadas y música comunitaria.',
};

function isValidCoord(lat, lng) {
  const la = Number(lat);
  const ln = Number(lng);
  if (Number.isNaN(la) || Number.isNaN(ln)) return false;
  if (la === 0 && ln === 0) return false;
  return la >= -90 && la <= 90 && ln >= -180 && ln <= 180;
}

function formatCuriosityText(evento) {
  if (!evento) return '';
  if (CURATED_STORY_BY_ID[evento.id]) {
    return CURATED_STORY_BY_ID[evento.id];
  }
  const sede = evento.distritoOSede || evento.titulo;
  for (const [cityKey, story] of Object.entries(CURATED_STORY_BY_SEDE)) {
    if (sede.includes(cityKey)) return story;
  }
  const desc = (evento.descripcionCultural || evento.subtitulo || '').trim().replace(/\.$/, '');
  if (evento.fechaISO?.startsWith('2026-12-25')) {
    return `En ${sede}, el 25 de diciembre celebran "${evento.titulo}": ${desc.charAt(0).toLowerCase() + desc.slice(1)}.`;
  }
  return `En ${sede} viven "${evento.titulo}": ${desc.charAt(0).toLowerCase() + desc.slice(1)}.`;
}

function buildRecommendationsForGuardian(guardianName, festividades) {
  if (!festividades.length) return [];

  const featured = [];
  const catalogByCountry = new Map();

  for (const item of festividades) {
    if (!isValidCoord(item.lat, item.lng)) continue;
    const itemGuardian = resolveGuardian(item).nombre;
    const matchesGuardian = itemGuardian === guardianName;

    // Give Guardián del Sol access to Santo Tomás Dec 25 (Takanakuy & Wayliya) too as priority Andean spotlight
    const isAndeanDec25ForSol =
      guardianName === 'Guardián del Sol' && item.id === 'fest-01-wayliya-2026';

    if (!matchesGuardian && !isAndeanDec25ForSol) continue;

    const matchesCuratedSede = Object.keys(CURATED_STORY_BY_SEDE).some((k) =>
      (item.distritoOSede || '').includes(k)
    );
    if (
      !item.isWorldCatalog ||
      CURATED_STORY_BY_ID[item.id] ||
      matchesCuratedSede ||
      Number(item.energiaTotal || 0) > 0
    ) {
      featured.push(item);
    } else {
      const countryKey = item.pais || item.distritoOSede || item.id;
      if (!catalogByCountry.has(countryKey)) {
        catalogByCountry.set(countryKey, item);
      }
    }
  }

  // Prioritize Dec 25 highlights & Santo Tomás first for Papá Noel / Guardián del Sol
  featured.sort((a, b) => {
    const aDec25 = a.fechaISO?.startsWith('2026-12-25') ? 1 : 0;
    const bDec25 = b.fechaISO?.startsWith('2026-12-25') ? 1 : 0;
    if (bDec25 !== aDec25) return bDec25 - aDec25;
    const aSanto = a.distritoOSede?.includes('Santo Tomás') ? 1 : 0;
    const bSanto = b.distritoOSede?.includes('Santo Tomás') ? 1 : 0;
    if (bSanto !== aSanto) return bSanto - aSanto;
    return Number(b.energiaTotal || 0) - Number(a.energiaTotal || 0);
  });

  // Mix 1 real world-catalog destination per country so rotating across clicks explores global cities smoothly
  const globalExtras = Array.from(catalogByCountry.values()).slice(0, 12);
  const combined = [];
  const seenIds = new Set();

  for (const item of [...featured, ...globalExtras]) {
    if (seenIds.has(item.id)) continue;
    seenIds.add(item.id);
    combined.push(item);
  }

  return combined;
}

/**
 * Interactive Guardian Corner ("Rincón de Guardianes Interactivos — ¡Tócalos!")
 * Tapping any Guardian:
 *  - Switches audio smoothly to that Guardian's dedicated /audio/guardian-*.mp3 track & turns Music ON
 *  - Picks a real festivity/city from the live catalog belonging to that Guardian (rotating per click)
 *  - Displays a clickable recommendation bubble that flies the 3D globe (.pointOfView altitude 0.75) on click
 */
export default function InteractiveGuardianCorner({
  festividades = [],
  musicState,
  onTriggerToyShower,
  onSelectRecommendation,
}) {
  const [jumpingName, setJumpingName] = useState('');
  const [activeRec, setActiveRec] = useState(null);
  const cursorRef = useRef({});

  const guardianPools = useMemo(() => {
    const pools = {};
    for (const g of GUARDIAN_LIST) {
      pools[g.nombre] = buildRecommendationsForGuardian(g.nombre, festividades);
    }
    return pools;
  }, [festividades]);

  const handleTap = (e, g) => {
    setJumpingName(g.nombre);
    setTimeout(() => setJumpingName((curr) => (curr === g.nombre ? '' : curr)), 680);

    // Switch real audio smoothly to this Guardian's dedicated track using the user click gesture
    playGuardianTrack(g.nombre);
    onTriggerToyShower?.(e, g.nombre);

    const pool = guardianPools[g.nombre] || [];
    if (!pool.length) {
      setActiveRec(null);
      return;
    }

    const nextIdx = ((cursorRef.current[g.nombre] ?? -1) + 1) % pool.length;
    cursorRef.current[g.nombre] = nextIdx;
    const evento = pool[nextIdx];

    setActiveRec({
      guardian: g.nombre,
      evento,
      ciudad: evento.distritoOSede || evento.titulo,
      texto: formatCuriosityText(evento),
    });
  };

  const handleBubbleClick = () => {
    if (!activeRec?.evento) return;
    onSelectRecommendation?.(activeRec.evento);
  };

  const handleBubbleKeyDown = (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      handleBubbleClick();
    }
  };

  return (
    <div className="pointer-events-auto relative flex flex-col items-center">
      {activeRec && (
        <div
          role="button"
          tabIndex={0}
          onClick={handleBubbleClick}
          onKeyDown={handleBubbleKeyDown}
          aria-label={`Volar en el globo 3D hacia ${activeRec.ciudad}`}
          className="absolute bottom-full mb-3 right-0 lg:right-0 left-1/2 lg:left-auto -translate-x-1/2 lg:translate-x-0 w-[calc(100vw-24px)] max-w-sm rounded-2xl border border-[#fbbf24]/45 bg-[#082235]/95 backdrop-blur-md px-4 py-3 text-xs leading-relaxed text-[#fffbeb] shadow-2xl z-40 animate-fade-in-up cursor-pointer hover:border-amber-400 hover:bg-emerald-900/85 transition-all text-left group"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0 flex-1">
              <span className="inline-flex items-center gap-1.5 font-display text-xs font-semibold text-[#fbbf24]">
                <Sparkles className="w-3.5 h-3.5 text-[#fbbf24] shrink-0" />
                {activeRec.guardian} te recomienda explorar:
              </span>
              <p className="mt-1 text-[#d9f2ec]">{activeRec.texto}</p>

              <span className="mt-2.5 inline-flex items-center gap-1.5 rounded-full bg-[#fbbf24]/15 border border-[#fbbf24]/45 px-2.5 py-1 text-[11px] font-semibold text-[#fbbf24] group-hover:bg-[#fbbf24] group-hover:text-[#082235] transition-colors">
                <MapPin className="w-3.5 h-3.5 shrink-0" strokeWidth={2} />
                <span>Volar a {activeRec.ciudad}</span>
                <ArrowRight className="w-3.5 h-3.5 shrink-0 transition-transform group-hover:translate-x-0.5" strokeWidth={2} />
              </span>
            </div>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setActiveRec(null);
              }}
              className="p-1 rounded-lg text-[#99cfc4] hover:text-[#fffbeb] cursor-pointer shrink-0"
              aria-label="Cerrar recomendación"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      <div className="surface-hud rounded-2xl px-3 py-2 flex flex-col items-center gap-1.5">
        <span className="font-display text-[11px] font-semibold text-[#fbbf24] tracking-wide">
          Rincón de Guardianes Interactivos — ¡Tócalos!
        </span>

        <div className="flex items-center justify-center gap-1.5 sm:gap-2.5">
          {GUARDIAN_LIST.map((g) => {
            const imgSrc = GUARDIAN_REWARD_IMAGES[g.nombre] || g.img;
            const isHopping = jumpingName === g.nombre;
            const isSelected = activeRec?.guardian === g.nombre;
            const isTrackActive =
              Boolean(musicState?.enabled) && musicState?.guardianName === g.nombre;
            const isTrackPlaying = isTrackActive && Boolean(musicState?.playing);

            return (
              <button
                key={g.nombre}
                type="button"
                data-guardian-btn="true"
                onClick={(e) => handleTap(e, g)}
                title={`Toca a ${g.nombre} para escuchar su música y descubrir una tradición`}
                aria-label={`Toca a ${g.nombre} para activar su música y ver una localidad recomendada`}
                className={`relative group cursor-pointer focus:outline-none rounded-2xl transition-transform hover:-translate-y-1 active:scale-95 ${
                  isHopping ? 'animate-guardian-hop' : ''
                }`}
              >
                <img
                  src={imgSrc}
                  alt={g.nombre}
                  width={68}
                  height={68}
                  className={`w-11 h-11 sm:w-16 sm:h-16 md:w-[68px] md:h-[68px] rounded-xl sm:rounded-2xl object-cover object-top border-2 transition-colors ${
                    isSelected || isTrackActive
                      ? 'border-[#fbbf24] shadow-[0_0_16px_rgba(251,191,36,0.5)]'
                      : 'border-[#fbbf24]/35 group-hover:border-[#fbbf24]'
                  }`}
                />

                {/* Active Sound Waves Badge over currently sounding Guardian */}
                {isTrackActive && (
                  <span
                    aria-label="Sonando música de este Guardián"
                    className="absolute -top-1.5 -right-1.5 rounded-full bg-[#082235] border border-[#fbbf24] px-1.5 py-1 shadow-md flex items-end gap-0.5 h-5"
                  >
                    <span
                      className={`w-0.5 rounded-full bg-[#fbbf24] ${
                        isTrackPlaying ? 'h-2.5 animate-sound-bar-1' : 'h-1.5'
                      }`}
                    />
                    <span
                      className={`w-0.5 rounded-full bg-[#34d399] ${
                        isTrackPlaying ? 'h-3 animate-sound-bar-2' : 'h-2'
                      }`}
                    />
                    <span
                      className={`w-0.5 rounded-full bg-[#22d3ee] ${
                        isTrackPlaying ? 'h-2 animate-sound-bar-3' : 'h-1.5'
                      }`}
                    />
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
