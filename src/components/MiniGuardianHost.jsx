import React, { useEffect, useState } from 'react';
import { MessageCircle, X } from 'lucide-react';
import { GUARDIAN_REWARD_IMAGES } from '../data/seedFestividades';
import { playSparkReaction } from '../utils/soundEngine';

const HOST_PHRASES = [
  'El cielo está encendido, manda una luz desde tu ciudad',
  'Toca cualquiera de las luces del mapa para ver cómo celebran',
  'Prueba Viaje sorpresa para aterrizar en una costumbre distinta',
  'Cuéntame un recuerdo real y te enciendo la bengala en vivo',
  'Usa las reacciones rápidas para enviar calor a cualquier sede',
];

/**
 * Discreet Mini-Guardian host displayed next to the bottom Launch CTA.
 * Cycles warm phrases every 12 seconds or when tapped, using a soft edge mask
 * so the illustration sits naturally within the forest backdrop.
 */
export default function MiniGuardianHost({ guardian, onTapLaunch }) {
  const [phraseIdx, setPhraseIdx] = useState(0);
  const [desktopBubbleOpen, setDesktopBubbleOpen] = useState(true);
  const [mobileBubbleOpen, setMobileBubbleOpen] = useState(false);

  useEffect(() => {
    const id = setInterval(() => {
      setPhraseIdx((prev) => (prev + 1) % HOST_PHRASES.length);
    }, 12000);
    return () => clearInterval(id);
  }, []);

  const guardianName = guardian?.nombre || 'Papá Noel';
  const imgSrc = GUARDIAN_REWARD_IMAGES[guardianName] || '/guardians/santa-reward.webp';

  const handleTapGuardian = () => {
    playSparkReaction('chispa');
    setPhraseIdx((prev) => (prev + 1) % HOST_PHRASES.length);
    setDesktopBubbleOpen(true);
    setMobileBubbleOpen((v) => !v);
  };

  return (
    <div className="pointer-events-auto relative flex items-center shrink-0">
      {(desktopBubbleOpen || mobileBubbleOpen) && (
        <div
          role="status"
          aria-live="polite"
          className={`${mobileBubbleOpen ? 'flex' : 'hidden'} ${
            desktopBubbleOpen ? 'sm:flex' : 'sm:hidden'
          } items-start gap-2 absolute bottom-full right-0 mb-3 w-64 surface-raised rounded-2xl p-3 text-xs leading-relaxed text-[#f2f7f4] z-40`}
        >
          <button
            type="button"
            onClick={onTapLaunch}
            className="flex-1 text-left cursor-pointer hover:text-[#b6d1c6] transition-colors"
          >
            <span className="block text-[11px] font-medium text-[#7ea597] mb-0.5">
              {guardianName}
            </span>
            {HOST_PHRASES[phraseIdx]}
          </button>
          <button
            type="button"
            onClick={() => {
              setDesktopBubbleOpen(false);
              setMobileBubbleOpen(false);
            }}
            className="p-1 rounded-md text-[#7ea597] hover:text-[#f2f7f4] cursor-pointer shrink-0"
            aria-label="Ocultar mensaje del anfitrión"
          >
            <X className="w-3.5 h-3.5" strokeWidth={1.5} />
          </button>
        </div>
      )}

      <button
        type="button"
        onClick={handleTapGuardian}
        title={`${guardianName} — Toca para leer otra nota`}
        aria-label={`${guardianName} anfitrión. Toca para escuchar otra invitación`}
        className="relative group cursor-pointer focus:outline-none rounded-xl bg-[#0b2a22]/90 border border-[#f2f7f4]/10 p-0.5 transition-[border-color,transform] duration-150 hover:border-[#f59e0b]/45 active:scale-[0.97]"
      >
        <img
          src={imgSrc}
          alt={guardianName}
          width={48}
          height={48}
          className="portrait-soft-mask w-10 h-10 sm:w-12 sm:h-12 rounded-lg object-cover object-top"
        />
        <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-[#11382d] border border-[#f2f7f4]/20 flex items-center justify-center">
          <MessageCircle className="w-2.5 h-2.5 text-[#b6d1c6]" strokeWidth={1.5} />
        </span>
      </button>
    </div>
  );
}
