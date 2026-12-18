import React, { useEffect, useRef } from 'react';

/**
 * Ultralight canvas overlay drawing warm drifting golden (#fbbf24) and emerald (#34d399)
 * fireflies/sparks around the globe. Pauses when hidden or when prefers-reduced-motion is enabled.
 */
export default function WarmFirefliesCanvas() {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || typeof window === 'undefined') return undefined;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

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

    const COUNT = width < 640 ? 18 : 30;
    const particles = Array.from({ length: COUNT }, (_, i) => ({
      x: Math.random() * width,
      y: Math.random() * height,
      r: 1.2 + Math.random() * 2.1,
      vy: 0.16 + Math.random() * 0.28,
      swayAmp: 0.25 + Math.random() * 0.45,
      phase: Math.random() * Math.PI * 2,
      phaseSpeed: 0.012 + Math.random() * 0.018,
      color: i % 3 === 0 ? '#34d399' : '#fbbf24',
      baseAlpha: 0.35 + Math.random() * 0.45,
    }));

    const drawStatic = () => {
      ctx.clearRect(0, 0, width, height);
      for (const p of particles) {
        ctx.save();
        ctx.globalAlpha = p.baseAlpha * 0.7;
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
      for (const p of particles) {
        p.phase += p.phaseSpeed;
        p.y -= p.vy;
        p.x += Math.sin(p.phase) * p.swayAmp;

        if (p.y < -12) {
          p.y = height + 12;
          p.x = Math.random() * width;
        }
        if (p.x < -12) p.x = width + 12;
        if (p.x > width + 12) p.x = -12;

        const twinkle = 0.55 + 0.45 * Math.sin(p.phase * 1.4);
        ctx.save();
        ctx.globalAlpha = p.baseAlpha * twinkle;
        ctx.shadowBlur = 10;
        ctx.shadowColor = p.color;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      rafId = window.requestAnimationFrame(loop);
    };

    if (reducedMotion) {
      drawStatic();
    } else {
      rafId = window.requestAnimationFrame(loop);
    }

    const handleVisibility = () => {
      if (!document.hidden && !reducedMotion && !rafId) {
        rafId = window.requestAnimationFrame(loop);
      } else if (document.hidden && rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
    };

    const handleMotion = (e) => {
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
    document.addEventListener('visibilitychange', handleVisibility);
    mq?.addEventListener?.('change', handleMotion);

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', handleVisibility);
      mq?.removeEventListener?.('change', handleMotion);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 z-[1] pointer-events-none"
    />
  );
}
