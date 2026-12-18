import React from 'react';
import { Flame, Gift, PartyPopper, Sparkles, Star } from 'lucide-react';

const ICON_MAP = {
  calor: [Flame, Sparkles],
  chispa: [Sparkles, Star],
  fiesta: [PartyPopper, Gift, Star],
};

/**
 * Renders vibrant, unmissable bursts of glowing sparks, matching Lucide icons,
 * an expanding halo ring, and a "+1" badge at viewport coordinates (x, y)
 * whenever the user taps Calor / Chispa / Fiesta.
 */
export default function SparkBurstLayer({ bursts = [] }) {
  if (!bursts.length) return null;

  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 z-[80] pointer-events-none overflow-hidden"
    >
      {bursts.map((burst) => {
        const IconSet = ICON_MAP[burst.kind] || ICON_MAP.chispa;
        return (
          <div
            key={burst.id}
            className="fixed"
            style={{ left: burst.x, top: burst.y }}
          >
            {/* Expanding halo ring */}
            <span
              className="spark-burst-ring absolute rounded-full border-2"
              style={{
                borderColor: burst.ringColor || '#fbbf24',
                boxShadow: `0 0 22px ${burst.ringColor || '#fbbf24'}`,
              }}
            />

            {/* Floating +1 label */}
            <span
              className="spark-burst-label absolute font-display font-bold text-sm whitespace-nowrap px-2 py-0.5 rounded-full bg-[#082235]/90 border"
              style={{
                color: burst.ringColor || '#fbbf24',
                borderColor: burst.ringColor || '#fbbf24',
              }}
            >
              +1 {burst.label || ''}
            </span>

            {/* Glowing spark dots */}
            {burst.particles.map((p, idx) => (
              <span
                key={`d-${idx}`}
                className="spark-burst-dot absolute rounded-full"
                style={{
                  width: `${p.size}px`,
                  height: `${p.size}px`,
                  backgroundColor: p.color,
                  boxShadow: `0 0 12px ${p.color}`,
                  '--dx': `${p.dx}px`,
                  '--dy': `${p.dy}px`,
                }}
              />
            ))}

            {/* Flying themed icons */}
            {(burst.icons || []).map((ic, idx) => {
              const IconComp = IconSet[idx % IconSet.length];
              return (
                <IconComp
                  key={`i-${idx}`}
                  className="spark-burst-dot absolute"
                  style={{
                    width: `${ic.size}px`,
                    height: `${ic.size}px`,
                    color: ic.color,
                    filter: `drop-shadow(0 0 10px ${ic.color})`,
                    '--dx': `${ic.dx}px`,
                    '--dy': `${ic.dy}px`,
                  }}
                  strokeWidth={2}
                />
              );
            })}
          </div>
        );
      })}
    </div>
  );
}
