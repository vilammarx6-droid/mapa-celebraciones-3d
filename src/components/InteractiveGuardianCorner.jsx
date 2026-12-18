import React, { useState } from 'react';
import { Sparkles, X } from 'lucide-react';
import { GUARDIAN_REWARD_IMAGES } from '../data/seedFestividades';
import { playOptionalAudioCue } from '../utils/audioPlayer';

const GUARDIAN_LIST = [
  {
    nombre: 'Papá Noel',
    img: '/guardians/santa.webp',
    curiosidades: [
      '¿Sabías que en Santo Tomás celebran el 25 de diciembre con violines, arpas y zapateo de Wayliya en la plaza?',
      'En Australia reciben el 25 de diciembre con surf y villancicos en la playa bajo el sol de verano.',
      'En Islandia no viene solo un Santa: los 13 Yule Lads bajan uno cada noche antes de Navidad.',
    ],
  },
  {
    nombre: 'Reyes Magos',
    img: '/guardians/reyes.webp',
    curiosidades: [
      'En Madrid miles de familias esperan las carrozas el 5 de enero para recoger caramelos volando por la avenida.',
      'En varios pueblos andinos la Bajada de Reyes del 6 de enero despide las comparsas hasta el próximo año.',
      'La rosca de Reyes esconde un muñequito sorpresa que decide quién organiza la fiesta siguiente.',
    ],
  },
  {
    nombre: 'Dragón Imperial',
    img: '/guardians/dragon.webp',
    curiosidades: [
      'Los desfiles de dragones pueden reunir hasta 50 bailarines coordinados bajo linternas rojas y doradas.',
      'En Río y en los Andes febrero estalla en música: samba en el Sambódromo y q’ashwa en las alturas.',
      'El color rojo simboliza buena fortuna, alegría y energía positiva para todo el año.',
    ],
  },
  {
    nombre: 'Guardián del Sol',
    img: '/guardians/sol.webp',
    curiosidades: [
      'Cada junio el Inti Raymi y las fiestas provinciales llenan de color las plazas sobre los 3,600 metros.',
      'En Japón el Hanami reúne a amigos bajo los cerezos en flor para celebrar la llegada de la primavera.',
      'Más de 5,000 ciudades del globo brillan hoy en este mapa sin cobrar lecturas extra a la nube.',
    ],
  },
  {
    nombre: 'Espíritu Catrina',
    img: '/guardians/catrina.webp',
    curiosidades: [
      'Las flores de cempasúchil forman caminos naranjas para guiar a los recuerdos queridos con música.',
      'En Diwali millones de lámparas de aceite iluminan calles, balcones y ríos por toda la India.',
      'Recordar con risa, música y pan dulce mantiene vivas las tradiciones entre generaciones.',
    ],
  },
];

/**
 * Interactive Guardian Corner ("Rincón de Guardianes Interactivos — ¡Tócalos!")
 * Displays all 5 Guardians cleanly (64px–72px). Tapping one makes it hop, triggers a
 * joyful gift/star/firework shower across the screen, and shares a fun holiday fact.
 */
export default function InteractiveGuardianCorner({ onTriggerToyShower }) {
  const [jumpingName, setJumpingName] = useState('');
  const [activeFact, setActiveFact] = useState(null);
  const [factCursor, setFactCursor] = useState({});

  const handleTap = (e, g) => {
    setJumpingName(g.nombre);
    setTimeout(() => setJumpingName((curr) => (curr === g.nombre ? '' : curr)), 680);

    playOptionalAudioCue('/audio/toy-pop.mp3', 0.4);
    onTriggerToyShower?.(e, g.nombre);

    const nextIdx = ((factCursor[g.nombre] ?? -1) + 1) % g.curiosidades.length;
    setFactCursor((prev) => ({ ...prev, [g.nombre]: nextIdx }));
    setActiveFact({
      nombre: g.nombre,
      texto: g.curiosidades[nextIdx],
    });
  };

  return (
    <div className="pointer-events-auto relative flex flex-col items-center">
      {activeFact && (
        <div
          role="status"
          aria-live="polite"
          className="absolute bottom-full mb-3 right-0 lg:right-0 left-1/2 lg:left-auto -translate-x-1/2 lg:translate-x-0 w-[90vw] max-w-sm surface-raised rounded-2xl px-4 py-3 text-xs leading-relaxed text-[#fffbeb] shadow-2xl z-40 animate-fade-in-up"
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <span className="inline-flex items-center gap-1.5 font-display text-xs font-semibold text-[#fbbf24]">
                <Sparkles className="w-3.5 h-3.5 text-[#fbbf24]" />
                {activeFact.nombre} te cuenta:
              </span>
              <p className="mt-1 text-[#d9f2ec]">{activeFact.texto}</p>
            </div>
            <button
              type="button"
              onClick={() => setActiveFact(null)}
              className="p-1 rounded-lg text-[#99cfc4] hover:text-[#fffbeb] cursor-pointer shrink-0"
              aria-label="Cerrar curiosidad"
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

        <div className="flex items-center justify-center gap-2 sm:gap-2.5">
          {GUARDIAN_LIST.map((g) => {
            const imgSrc = GUARDIAN_REWARD_IMAGES[g.nombre] || g.img;
            const isHopping = jumpingName === g.nombre;
            const isSelected = activeFact?.nombre === g.nombre;
            return (
              <button
                key={g.nombre}
                type="button"
                onClick={(e) => handleTap(e, g)}
                title={`Toca a ${g.nombre}`}
                aria-label={`Toca a ${g.nombre} para soltar lluvia de regalos y ver una curiosidad`}
                className={`relative group cursor-pointer focus:outline-none rounded-2xl transition-transform hover:-translate-y-1 active:scale-95 ${
                  isHopping ? 'animate-guardian-hop' : ''
                }`}
              >
                <img
                  src={imgSrc}
                  alt={g.nombre}
                  width={68}
                  height={68}
                  className={`w-12 h-12 sm:w-16 sm:h-16 md:w-[68px] md:h-[68px] rounded-2xl object-cover object-top border-2 transition-colors ${
                    isSelected
                      ? 'border-[#fbbf24] shadow-[0_0_16px_rgba(251,191,36,0.45)]'
                      : 'border-[#fbbf24]/35 group-hover:border-[#fbbf24]'
                  }`}
                />
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
