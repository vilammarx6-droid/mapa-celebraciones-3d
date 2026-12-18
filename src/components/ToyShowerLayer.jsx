import React from 'react';
import { Gift, PartyPopper, Sparkles, Star } from 'lucide-react';

const ICON_CYCLE = [Gift, Star, Sparkles, PartyPopper];

/**
 * Full-viewport joyful shower of gifts, stars, sparkles and confetti fireworks
 * triggered when users tap any Guardian in the interactive Guardian Corner.
 */
export default function ToyShowerLayer({ showers = [] }) {
  if (!showers.length) return null;

  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 z-[70] pointer-events-none overflow-hidden"
    >
      {showers.map((shower) =>
        shower.items.map((item, idx) => {
          const Icon = ICON_CYCLE[idx % ICON_CYCLE.length];
          return (
            <div
              key={`${shower.id}-${idx}`}
              className="toy-shower-item fixed top-0"
              style={{
                left: `${item.leftPct}%`,
                animationDelay: `${item.delayMs}ms`,
                '--drift': `${item.driftPx}px`,
              }}
            >
              <Icon
                style={{
                  width: `${item.sizePx}px`,
                  height: `${item.sizePx}px`,
                  color: item.color,
                  filter: `drop-shadow(0 0 8px ${item.color})`,
                }}
                strokeWidth={2}
              />
            </div>
          );
        })
      )}
    </div>
  );
}
