import React, { useRef, useState } from 'react';
import { Flame, PartyPopper, Sparkles } from 'lucide-react';
import { playOptionalAudioCue } from '../utils/audioPlayer';

const REACTIONS = [
  { id: 'calor', label: 'Calor', Icon: Flame, sfx: '/audio/calor.mp3', tint: 'text-[#fb923c] hover:border-[#fb923c]' },
  { id: 'chispa', label: 'Chispa', Icon: Sparkles, sfx: '/audio/spark.mp3', tint: 'text-[#fbbf24] hover:border-[#fbbf24]' },
  { id: 'fiesta', label: 'Fiesta', Icon: PartyPopper, sfx: '/audio/fiesta.mp3', tint: 'text-[#34d399] hover:border-[#34d399]' },
];

const COOLDOWN_MS = 220;

/**
 * Shared 1-click quick reaction bar (Calor / Chispa / Fiesta).
 * Plays a distinct real Flow Music acoustic SFX and emits coordinates for a bright particle + icon burst.
 */
export default function QuickReactionBar({
  targetId,
  lat,
  lng,
  compact = false,
  onReact,
}) {
  const [counts, setCounts] = useState({ calor: 0, chispa: 0, fiesta: 0 });
  const [activeKind, setActiveKind] = useState(null);
  const lastTapRef = useRef(0);

  const handleTap = (e, reaction) => {
    e.stopPropagation();
    const now = Date.now();
    if (now - lastTapRef.current < COOLDOWN_MS) return;
    lastTapRef.current = now;

    setCounts((prev) => ({ ...prev, [reaction.id]: (prev[reaction.id] || 0) + 1 }));
    setActiveKind(reaction.id);
    setTimeout(() => setActiveKind((curr) => (curr === reaction.id ? null : curr)), 320);

    // Always play tactile reaction SFX directly inside user click gesture
    playOptionalAudioCue(reaction.sfx, 0.72, { force: true });

    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX || rect.left + rect.width / 2;
    const y = e.clientY || rect.top + rect.height / 2;
    onReact?.({ kind: reaction.id, label: reaction.label, x, y, lat, lng, targetId });
  };

  return (
    <div
      className="flex flex-wrap items-center gap-1.5"
      role="group"
      aria-label="Reacciones rápidas"
    >
      {REACTIONS.map((reaction) => {
        const { id, label, Icon, tint } = reaction;
        const count = counts[id] || 0;
        const isPopping = activeKind === id;
        return (
          <button
            key={id}
            type="button"
            data-sfx-btn="true"
            onClick={(e) => handleTap(e, reaction)}
            aria-label={`Reaccionar con ${label}`}
            className={`inline-flex items-center gap-1.5 rounded-xl border transition-all duration-150 cursor-pointer active:scale-95 ${
              compact ? 'px-2.5 py-1 text-[11px]' : 'px-3 py-1.5 text-xs'
            } ${
              isPopping
                ? 'bg-[#fbbf24]/25 border-[#fbbf24] text-[#fffbeb] scale-110 ring-2 ring-[#fbbf24]/50 shadow-[0_0_16px_rgba(251,191,36,0.55)]'
                : `bg-[#0b253a]/80 border-[#fbbf24]/25 text-[#d9f2ec] ${tint}`
            }`}
          >
            <Icon className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
            <span className="font-medium">{label}</span>
            {count > 0 && (
              <span className="tabular-nums font-bold text-[11px] text-[#fbbf24]">
                {count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
