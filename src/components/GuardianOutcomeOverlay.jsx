import React, { useEffect, useState } from 'react';
import { AlertTriangle, Crown, Flame, RefreshCw, Send, ShieldAlert, Sparkles } from 'lucide-react';
import { GUARDIAN_COAL_IMAGES, GUARDIAN_REWARD_IMAGES } from '../data/seedFestividades';
import { playOptionalAudioCue } from '../utils/audioPlayer';

const COAL_THROW_LABEL = {
  'Papá Noel': 'arrojó carbón ardiente',
  'Reyes Magos': 'arrojaron carbón de reyes',
  'Dragón Imperial': 'lanzó bola de fuego y hollín',
  'Guardián del Sol': 'lanzó obsidiana andina ardiente',
  'Espíritu Catrina': 'lanzó ceniza y brasas de cempasúchil',
};

export default function GuardianOutcomeOverlay({ outcome, onLaunchConfirm, onCleanCoal }) {
  const [impacted, setImpacted] = useState(false);

  useEffect(() => {
    if (!outcome) {
      setImpacted(false);
      return;
    }
    const passed = outcome.aprobado && !outcome.esIA && outcome.puntaje >= 50;

    if (passed) {
      playOptionalAudioCue('/audio/celebrate.mp3', 0.45);
      navigator.vibrate?.([80, 40, 180]);
      return;
    }

    setImpacted(false);
    const hitTimer = setTimeout(() => {
      setImpacted(true);
      playOptionalAudioCue('/audio/coal.mp3', 0.5);
      navigator.vibrate?.([300, 100, 450]);
      document.body.classList.add('animate-screen-shake');
    }, 280);

    const stopShakeTimer = setTimeout(() => {
      document.body.classList.remove('animate-screen-shake');
    }, 920);

    return () => {
      clearTimeout(hitTimer);
      clearTimeout(stopShakeTimer);
      document.body.classList.remove('animate-screen-shake');
    };
  }, [outcome]);

  if (!outcome) return null;

  const passed = outcome.aprobado && !outcome.esIA && outcome.puntaje >= 50;
  const legendary = passed && outcome.puntaje >= 90;
  const guardianName = outcome.guardian?.nombre || 'Papá Noel';

  if (!passed) {
    const coalImg = GUARDIAN_COAL_IMAGES[guardianName] || '/guardians/santa-coal.webp';
    return (
      <div className="fixed inset-0 z-[9999] pointer-events-auto soot-vignette flex items-center justify-center p-4 overflow-y-auto">
        <div className="pointer-events-none fixed inset-0 overflow-hidden">
          {impacted && (
            <svg
              viewBox="0 0 800 600"
              className="animate-crack-flash fixed inset-0 w-full h-full opacity-75"
              preserveAspectRatio="none"
            >
              <g stroke="rgba(255,237,213,0.45)" strokeWidth="2" fill="none">
                <path d="M400 300 L220 110 L140 80" />
                <path d="M400 300 L590 130 L710 95" />
                <path d="M400 300 L640 380 L760 460" />
                <path d="M400 300 L260 470 L130 540" />
                <path d="M400 300 L160 285 L50 260" />
                <path d="M400 300 L430 90" />
                <circle cx="400" cy="300" r="42" stroke="rgba(239,68,68,0.6)" />
                <circle cx="400" cy="300" r="96" stroke="rgba(255,237,213,0.22)" />
              </g>
            </svg>
          )}

          <div className="animate-coal-impact fixed top-1/2 left-1/2 w-52 h-52 rounded-full bg-[#181214]/95 border-2 border-[#ef4444]/70 flex items-center justify-center shadow-[0_0_60px_rgba(239,68,68,0.45)]">
            <Flame className="w-20 h-20 text-[#ef4444]" strokeWidth={1.75} />
          </div>
        </div>

        <div className="relative z-10 w-full max-w-2xl rounded-3xl bg-[#111827]/95 border-2 border-[#ef4444]/55 p-5 sm:p-6 flex flex-col md:flex-row items-center gap-6 shadow-2xl">
          <div className="shrink-0 relative flex items-center justify-center">
            <img
              src={coalImg}
              alt={`${guardianName} lanzando carbón`}
              className="animate-guardian-throw relative h-[280px] sm:h-[320px] w-auto object-cover rounded-2xl border-2 border-[#ef4444]/45 shadow-xl"
            />
          </div>

          <div className="flex-1 text-center md:text-left">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1 rounded-full bg-[#ef4444]/20 text-[#fffbeb] border border-[#ef4444]/50 tabular-nums">
              <ShieldAlert className="w-3.5 h-3.5 text-[#ef4444]" strokeWidth={1.75} />
              {guardianName} {COAL_THROW_LABEL[guardianName] || 'arrojó carbón ardiente'} · {outcome.puntaje}/100 pts
            </span>

            <h2 className="font-editorial text-2xl sm:text-3xl font-bold text-[#fffbeb] mt-3">
              Mensaje rechazado por el guardián
            </h2>

            <p className="mt-2 text-sm text-[#e2f1f8] leading-relaxed">
              {outcome.motivo || 'Tu mensaje fue rechazado por spam, desgano o texto artificial'}
            </p>

            {Array.isArray(outcome.pistas) && outcome.pistas.length > 0 && (
              <div className="mt-4 text-left rounded-2xl bg-[#0b253a]/80 border border-[#ef4444]/35 p-3.5 space-y-2">
                {outcome.pistas.map((p, i) => (
                  <p key={i} className="text-xs text-[#d9f2ec] flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 text-[#fbbf24] shrink-0 mt-0.5" strokeWidth={1.75} />
                    <span>{p}</span>
                  </p>
                ))}
              </div>
            )}

            {outcome.ensenanza && (
              <p className="mt-3 rounded-2xl bg-[#0b253a]/70 border border-[#fbbf24]/35 px-4 py-2.5 text-xs text-[#fbbf24]">
                «{outcome.ensenanza}»
              </p>
            )}

            <button
              type="button"
              onClick={onCleanCoal}
              className="btn-primary mt-5 w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl font-semibold text-sm cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" strokeWidth={1.75} />
              Limpiar carbón e intentar con ganas reales
            </button>
          </div>
        </div>
      </div>
    );
  }

  const rewardImg = GUARDIAN_REWARD_IMAGES[guardianName] || '/guardians/santa.webp';
  return (
    <div className="fixed inset-0 z-[9999] pointer-events-auto bg-[#0b253a]/90 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto">
      <div className="surface-raised w-full max-w-2xl rounded-3xl p-5 sm:p-6 flex flex-col md:flex-row items-center gap-6 relative overflow-hidden">
        <div className="shrink-0 relative flex items-center justify-center">
          <img
            src={rewardImg}
            alt={`${guardianName} entregando bengala`}
            className="animate-guardian-celebrate relative z-10 h-[285px] sm:h-[325px] w-auto object-cover rounded-2xl border-2 border-[#fbbf24]/55 shadow-2xl"
          />
        </div>

        <div className="flex-1 text-center md:text-left relative z-10">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1 rounded-full bg-[#fbbf24]/20 text-[#fbbf24] border border-[#fbbf24]/50 tabular-nums">
            {legendary ? (
              <Crown className="w-3.5 h-3.5" strokeWidth={1.75} />
            ) : (
              <Sparkles className="w-3.5 h-3.5" strokeWidth={1.75} />
            )}
            {legendary ? 'Bengala legendaria encendida' : 'Bengala mágica aprobada'} ·{' '}
            {outcome.puntaje}/100 pts
          </span>

          <h2 className="font-editorial text-2xl sm:text-3xl font-bold text-[#fffbeb] mt-3">
            {guardianName} enciende tu bengala
          </h2>

          <p className="mt-2 text-sm text-[#d9f2ec] leading-relaxed">
            Despegue autorizado desde <span className="font-semibold text-[#fffbeb]">{outcome.origin?.nombre}</span>{' '}
            rumbo a <span className="font-semibold text-[#fbbf24]">{outcome.evento?.titulo}</span>.
          </p>

          {outcome.ensenanza && (
            <p className="mt-3 rounded-2xl bg-[#0b253a]/85 border border-[#fbbf24]/30 px-4 py-3 text-xs text-[#fffbeb]">
              «{outcome.ensenanza}»
            </p>
          )}

          <button
            type="button"
            onClick={onLaunchConfirm}
            className="btn-primary mt-5 w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl font-semibold text-sm cursor-pointer"
          >
            <Send className="w-4 h-4" strokeWidth={1.75} />
            Ver despegar mi bengala en 3D
          </button>
        </div>
      </div>
    </div>
  );
}
