import React, { useEffect, useState } from 'react';
import { AlertTriangle, Crown, Flame, RefreshCw, Send, ShieldAlert, Sparkles } from 'lucide-react';
import { GUARDIAN_COAL_IMAGES, GUARDIAN_REWARD_IMAGES } from '../data/seedFestividades';
import { playCoalImpact, playFlareLaunch } from '../utils/soundEngine';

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
      playFlareLaunch();
      navigator.vibrate?.([80, 40, 180]);
      return;
    }

    // 2-stage choreographed coal impact cutscene (throw -> smash at 280ms)
    setImpacted(false);
    const hitTimer = setTimeout(() => {
      setImpacted(true);
      playCoalImpact();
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

  // REJECTED / SPAM / AI: Fullscreen coal cutscene (z-[9999]) with soft blended character cutout
  if (!passed) {
    const coalImg = GUARDIAN_COAL_IMAGES[guardianName] || '/guardians/santa-coal.webp';
    return (
      <div className="fixed inset-0 z-[9999] pointer-events-auto soot-vignette flex items-center justify-center p-4 overflow-y-auto">
        <div className="pointer-events-none fixed inset-0 overflow-hidden">
          {impacted && (
            <svg
              viewBox="0 0 800 600"
              className="animate-crack-flash fixed inset-0 w-full h-full opacity-70"
              preserveAspectRatio="none"
            >
              <g stroke="rgba(255,237,213,0.4)" strokeWidth="1.8" fill="none">
                <path d="M400 300 L220 110 L140 80" />
                <path d="M400 300 L590 130 L710 95" />
                <path d="M400 300 L640 380 L760 460" />
                <path d="M400 300 L260 470 L130 540" />
                <path d="M400 300 L160 285 L50 260" />
                <path d="M400 300 L430 90" />
                <circle cx="400" cy="300" r="42" stroke="rgba(234,88,12,0.5)" />
                <circle cx="400" cy="300" r="96" stroke="rgba(255,237,213,0.2)" />
              </g>
            </svg>
          )}

          <div className="animate-coal-impact fixed top-1/2 left-1/2 w-48 h-48 rounded-full bg-[#15110f]/95 border border-[#ea580c]/60 flex items-center justify-center">
            <Flame className="w-20 h-20 text-[#ea580c]" strokeWidth={1.5} />
          </div>
        </div>

        <div className="relative z-10 w-full max-w-2xl rounded-2xl bg-[#110e0c]/95 border border-[#ea580c]/45 p-5 sm:p-6 flex flex-col md:flex-row items-center gap-6">
          <div className="shrink-0 relative flex items-center justify-center">
            <img
              src={coalImg}
              alt={`${guardianName} lanzando carbón`}
              className="animate-guardian-throw portrait-soft-mask relative h-[280px] sm:h-[320px] w-auto object-cover rounded-2xl"
            />
          </div>

          <div className="flex-1 text-center md:text-left">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium px-3 py-1 rounded-lg bg-[#ea580c]/20 text-[#f2f7f4] border border-[#ea580c]/40 tabular-nums">
              <ShieldAlert className="w-3.5 h-3.5 text-[#ea580c]" strokeWidth={1.5} />
              {guardianName} {COAL_THROW_LABEL[guardianName] || 'arrojó carbón ardiente'} · {outcome.puntaje}/100 pts
            </span>

            <h2 className="font-editorial text-2xl sm:text-3xl font-medium text-[#f2f7f4] mt-3">
              Mensaje rechazado por el guardián
            </h2>

            <p className="mt-2 text-sm text-[#f2f7f4]/85 leading-relaxed">
              {outcome.motivo || 'Tu mensaje fue rechazado por spam, desgano o texto artificial'}
            </p>

            {Array.isArray(outcome.pistas) && outcome.pistas.length > 0 && (
              <div className="mt-4 text-left rounded-xl bg-black/45 border border-[#ea580c]/30 p-3 space-y-2">
                {outcome.pistas.map((p, i) => (
                  <p key={i} className="text-xs text-[#b6d1c6] flex items-start gap-2">
                    <AlertTriangle className="w-3.5 h-3.5 text-[#ea580c] shrink-0 mt-0.5" strokeWidth={1.5} />
                    <span>{p}</span>
                  </p>
                ))}
              </div>
            )}

            {outcome.ensenanza && (
              <p className="mt-3 rounded-xl bg-black/35 border border-[#f59e0b]/25 px-3.5 py-2.5 text-xs text-[#f2f7f4]/90">
                «{outcome.ensenanza}»
              </p>
            )}

            <button
              type="button"
              onClick={onCleanCoal}
              className="mt-5 w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-[#ea580c] hover:bg-[#f97316] text-[#f2f7f4] font-medium text-sm transition-colors cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" strokeWidth={1.5} />
              Limpiar carbón e intentar con ganas reales
            </button>
          </div>
        </div>
      </div>
    );
  }

  // APPROVED: Calm warm celebration with dedicated reward Guardian + soft portrait blend
  const rewardImg = GUARDIAN_REWARD_IMAGES[guardianName] || '/guardians/santa-reward.webp';
  return (
    <div className="fixed inset-0 z-[9999] pointer-events-auto bg-[#061c16]/90 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto">
      <div className="surface-raised w-full max-w-2xl rounded-2xl p-5 sm:p-6 flex flex-col md:flex-row items-center gap-6 relative overflow-hidden">
        <div className="shrink-0 relative flex items-center justify-center">
          <img
            src={rewardImg}
            alt={`${guardianName} entregando bengala`}
            className="animate-guardian-celebrate portrait-soft-mask relative z-10 h-[285px] sm:h-[325px] w-auto object-cover rounded-2xl"
          />
        </div>

        <div className="flex-1 text-center md:text-left relative z-10">
          <span className="inline-flex items-center gap-1.5 text-xs font-medium px-3 py-1 rounded-lg bg-[#07231c]/80 text-[#f59e0b] border border-[#f59e0b]/35 tabular-nums">
            {legendary ? (
              <Crown className="w-3.5 h-3.5" strokeWidth={1.5} />
            ) : (
              <Sparkles className="w-3.5 h-3.5" strokeWidth={1.5} />
            )}
            {legendary ? 'Bengala legendaria encendida' : 'Bengala mágica aprobada'} ·{' '}
            {outcome.puntaje}/100 pts
          </span>

          <h2 className="font-editorial text-2xl sm:text-3xl font-medium text-[#f2f7f4] mt-3">
            {guardianName} enciende tu bengala
          </h2>

          <p className="mt-2 text-sm text-[#b6d1c6] leading-relaxed">
            Despegue autorizado desde <span className="font-medium text-[#f2f7f4]">{outcome.origin?.nombre}</span>{' '}
            rumbo a <span className="font-medium text-[#f59e0b]">{outcome.evento?.titulo}</span>.
          </p>

          {outcome.ensenanza && (
            <p className="mt-3 rounded-xl bg-[#07231c]/75 border border-[#f2f7f4]/10 px-4 py-3 text-xs text-[#f2f7f4]/90">
              «{outcome.ensenanza}»
            </p>
          )}

          <button
            type="button"
            onClick={onLaunchConfirm}
            className="btn-primary mt-5 w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg font-medium text-sm cursor-pointer"
          >
            <Send className="w-4 h-4" strokeWidth={1.5} />
            Ver despegar mi bengala en 3D
          </button>
        </div>
      </div>
    </div>
  );
}
