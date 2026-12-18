import React, { useRef, useState } from 'react';
import { Flame, PartyPopper, Sparkles } from 'lucide-react';
import { playOptionalAudioCue } from '../utils/audioPlayer';

const REACTIONS = [
  { id: 'calor', label: 'Calor', Icon: Flame, tint: 'text-[#fb923c] hover:border-[#fb923c]' },
  { id: 'chispa', label: 'Chispa', Icon: Sparkles, tint: 'text-[#fbbf24] hover:border-[#fbbf24]' },
  { id: 'fiesta', label: 'Fiesta', Icon: PartyPopper, tint: 'text-[#34d399] hover:border-[#34d399]' },
];

const COOLDOWN_MS = 750;

/**
 * Shared 1-click quick reaction bar (Calor / Chispa / Fiesta) with local cooldown
 * so visitors can react playfully without touching Firestore quota.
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

  const handleTap = (e, kind) => {
    e.stopPropagation();
    const now = Date.now();
    if (now - lastTapRef.current < COOLDOWN_MS) return;
    lastTapRef.current = now;

    setCounts((prev) => ({ ...prev, [kind]: (prev[kind] || 0) + 1 }));
    setActiveKind(kind);
    setTimeout(() => setActiveKind((curr) => (curr === kind ? null : curr)), 380);

    playOptionalAudioCue('/audio/spark.mp3', 0.35);

    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX || rect.left + rect.width / 2;
    const y = e.clientY || rect.top + rect.height / 2;
    onReact?.({ kind, x, y, lat, lng, targetId });
  };

  return (
    <div
      className="flex flex-wrap items-center gap-1.5"
      role="group"
      aria-label="Reacciones rápidas"
    >
      {REACTIONS.map(({ id, label, Icon, tint }) => {
        const count = counts[id] || 0;
        const isPopping = activeKind === id;
        return (
          <button
            key={id}
            type="button"
            onClick={(e) => handleTap(e, id)}
            aria-label={`Reaccionar con ${label}`}
            className={`inline-flex items-center gap-1.5 rounded-xl border transition-all duration-150 cursor-pointer active:scale-95 ${
              compact ? 'px-2.5 py-1 text-[11px]' : 'px-3 py-1.5 text-xs'
            } ${
              isPopping
                ? 'bg-[#ef4444]/25 border-[#fbbf24] text-[#fffbeb] scale-105'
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
