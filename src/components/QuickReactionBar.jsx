import React, { useRef, useState } from 'react';
import { Flame, PartyPopper, Sparkles } from 'lucide-react';
import { playSparkReaction } from '../utils/soundEngine';

const REACTIONS = [
  { id: 'calor', label: 'Calor', Icon: Flame },
  { id: 'chispa', label: 'Chispa', Icon: Sparkles },
  { id: 'fiesta', label: 'Fiesta', Icon: PartyPopper },
];

const COOLDOWN_MS = 900;

/**
 * Shared 1-click quick reaction bar (Calor / Chispa / Fiesta) with local cooldown
 * so visitors can react smoothly without touching Firestore quota.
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

    playSparkReaction(kind);

    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX || rect.left + rect.width / 2;
    const y = e.clientY || rect.top + rect.height / 2;
    onReact?.({ kind, x, y, lat, lng, targetId });
  };

  return (
    <div
      className="flex flex-wrap items-center gap-2"
      role="group"
      aria-label="Reacciones rápidas"
    >
      {REACTIONS.map(({ id, label, Icon }) => {
        const count = counts[id] || 0;
        const isPopping = activeKind === id;
        return (
          <button
            key={id}
            type="button"
            onClick={(e) => handleTap(e, id)}
            aria-label={`Reaccionar con ${label}`}
            className={`inline-flex items-center gap-1.5 rounded-lg border transition-[colors,transform] duration-150 cursor-pointer active:scale-[0.97] ${
              compact ? 'px-2 py-1 text-[11px]' : 'px-2.5 py-1 text-xs'
            } ${
              isPopping
                ? 'bg-[#17483a] border-[#f59e0b]/50 text-[#f2f7f4]'
                : 'bg-[#0b2820]/80 border-[#f2f7f4]/10 text-[#b6d1c6] hover:text-[#f2f7f4] hover:border-[#f2f7f4]/25'
            }`}
          >
            <Icon className="w-3.5 h-3.5 text-[#7ea597] shrink-0" strokeWidth={1.5} />
            <span>{label}</span>
            {count > 0 && (
              <span className="font-mono tabular-nums text-[11px] text-[#f59e0b]">
                {count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
