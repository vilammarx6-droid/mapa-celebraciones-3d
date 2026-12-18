import React, { useEffect, useRef } from 'react';

/**
 * Cheerful, bright snowfall and golden festive sparks drifting across the screen.
 * Toggled by the "Clima Festivo" button and pauses automatically when hidden or reduced-motion.
 */
export default function ClimaFestivoCanvas({ enabled = true }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || typeof window === 'undefined') return undefined;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    if (!enabled) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      return undefined;
    }

    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    let reducedMotion = Boolean(mq?.matches);

    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    let width = window.innerWidth;
    let height = window.innerHeight;

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const COUNT = width < 640 ? 40 : 68;
    const items = Array.from({ length: COUNT }, (_, i) => {
      const isSpark = i % 3 === 0;
      return {
        x: Math.random() * width,
        y: Math.random() * height,
        r: isSpark ? 2.2 + Math.random() * 2.6 : 2.8 + Math.random() * 4.4,
        vy: isSpark ? -(0.35 + Math.random() * 0.45) : 0.45 + Math.random() * 0.75,
        vx: (Math.random() - 0.5) * 0.45,
        phase: Math.random() * Math.PI * 2,
        phaseSpeed: 0.015 + Math.random() * 0.02,
        isSpark,
        color: isSpark ? (i % 6 === 0 ? '#fbbf24' : '#38bdf8') : '#fffbeb',
        baseAlpha: isSpark ? 0.55 + Math.random() * 0.35 : 0.45 + Math.random() * 0.4,
      };
    });

    const drawStatic = () => {
      ctx.clearRect(0, 0, width, height);
      for (const p of items) {
        ctx.save();
        ctx.globalAlpha = p.baseAlpha * 0.65;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    };

    let rafId = null;
    const loop = () => {
      if (document.hidden || reducedMotion) {
        drawStatic();
        return;
      }
      ctx.clearRect(0, 0, width, height);
      for (const p of items) {
        p.phase += p.phaseSpeed;
        p.y += p.vy;
        p.x += p.vx + Math.sin(p.phase) * 0.38;

        if (p.vy > 0 && p.y > height + 14) {
          p.y = -14;
          p.x = Math.random() * width;
        } else if (p.vy < 0 && p.y < -14) {
          p.y = height + 14;
          p.x = Math.random() * width;
        }
        if (p.x < -14) p.x = width + 14;
        if (p.x > width + 14) p.x = -14;

        const twinkle = 0.65 + 0.35 * Math.sin(p.phase * 1.5);
        ctx.save();
        ctx.globalAlpha = p.baseAlpha * twinkle;
        ctx.shadowBlur = p.isSpark ? 12 : 6;
        ctx.shadowColor = p.color;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      rafId = window.requestAnimationFrame(loop);
    };

    if (reducedMotion) drawStatic();
    else rafId = window.requestAnimationFrame(loop);

    const onVisibility = () => {
      if (!document.hidden && !reducedMotion && !rafId) {
        rafId = window.requestAnimationFrame(loop);
      } else if (document.hidden && rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
    };

    const onMotion = (e) => {
      reducedMotion = e.matches;
      if (reducedMotion && rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
        drawStatic();
      } else if (!reducedMotion && !rafId && !document.hidden) {
        rafId = window.requestAnimationFrame(loop);
      }
    };

    window.addEventListener('resize', resize);
    document.addEventListener('visibilitychange', onVisibility);
    mq?.addEventListener?.('change', onMotion);

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', onVisibility);
      mq?.removeEventListener?.('change', onMotion);
    };
  }, [enabled]);

  if (!enabled) return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 z-[5] pointer-events-none"
    />
  );
}
