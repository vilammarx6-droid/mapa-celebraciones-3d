import React from 'react';

/**
 * Renders lightweight CSS particle explosions at viewport coordinates (x, y)
 * whenever the user triggers a 1-click reaction (Calor / Chispa / Fiesta).
 */
export default function SparkBurstLayer({ bursts = [] }) {
  if (!bursts.length) return null;

  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 z-[60] pointer-events-none overflow-hidden"
    >
      {bursts.map((burst) => (
        <div
          key={burst.id}
          className="fixed"
          style={{ left: burst.x, top: burst.y }}
        >
          {burst.particles.map((p, idx) => (
            <span
              key={idx}
              className="spark-burst-dot absolute rounded-full"
              style={{
                width: `${p.size}px`,
                height: `${p.size}px`,
                backgroundColor: p.color,
                boxShadow: `0 0 8px ${p.color}`,
                '--dx': `${p.dx}px`,
                '--dy': `${p.dy}px`,
              }}
            />
          ))}
        </div>
      ))}
    </div>
  );
}
