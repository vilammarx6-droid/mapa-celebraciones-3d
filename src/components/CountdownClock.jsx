import React, { useEffect, useState } from 'react';
import { Flame, Globe2, Star } from 'lucide-react';
import { formatCalendarDate } from '../utils/dateLabel';
import QuickReactionBar from './QuickReactionBar';

const TWENTY_FOUR_HOURS_MS = 24 * 60 * 60 * 1000;

function computeClockState(isoDate) {
  const start = new Date(isoDate).getTime();
  const now = Date.now();
  const diff = start - now;

  if (diff > 0) {
    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
    const minutes = Math.floor((diff / (1000 * 60)) % 60);
    const seconds = Math.floor((diff / 1000) % 60);
    return { status: 'upcoming', days, hours, minutes, seconds };
  }

  if (now - start <= TWENTY_FOUR_HOURS_MS) {
    return { status: 'live', days: 0, hours: 0, minutes: 0, seconds: 0 };
  }

  return { status: 'finished', days: 0, hours: 0, minutes: 0, seconds: 0 };
}

export default function CountdownClock({
  badgeLabel,
  heading,
  evento,
  variant = 'chumbivilcas',
  onFocus,
  onEventFinished,
  onReact,
}) {
  const [clock, setClock] = useState(() =>
    evento
      ? computeClockState(evento.fechaISO)
      : { status: 'upcoming', days: 0, hours: 0, minutes: 0, seconds: 0 }
  );

  useEffect(() => {
    if (!evento?.fechaISO) return;
    const tick = () => {
      const next = computeClockState(evento.fechaISO);
      setClock(next);
      if (next.status === 'finished') {
        onEventFinished?.(evento);
      }
    };
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [evento, onEventFinished]);

  if (!evento) return null;

  const isChum = variant === 'chumbivilcas';
  const formattedDate = formatCalendarDate(evento.fechaISO, true);

  const hh = String(clock.hours).padStart(2, '0');
  const mm = String(clock.minutes).padStart(2, '0');
  const ss = String(clock.seconds).padStart(2, '0');

  return (
    <div className="w-full surface-hud rounded-2xl p-4">
      <button
        type="button"
        onClick={() => onFocus?.(evento)}
        className="w-full text-left cursor-pointer"
        aria-label={`Enfocar ${evento.titulo} en el globo 3D`}
      >
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#fbbf24]">
            {isChum ? (
              <Star className="w-4 h-4 text-[#fbbf24] shrink-0" strokeWidth={1.75} />
            ) : (
              <Globe2 className="w-4 h-4 text-[#22d3ee] shrink-0" strokeWidth={1.75} />
            )}
            <span>{badgeLabel}</span>
          </span>
          <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-[#fbbf24]/15 text-[#fbbf24] tabular-nums">
            {formattedDate}
          </span>
        </div>

        <p className="text-xs text-[#99cfc4] mt-1.5 truncate">{heading}</p>

        {clock.status === 'live' ? (
          <div className="mt-1 inline-flex items-center gap-2 font-display text-2xl font-bold text-[#fbbf24]">
            <Flame className="w-5 h-5 text-[#ef4444]" strokeWidth={1.75} />
            <span>En vivo ahora</span>
          </div>
        ) : clock.status === 'finished' ? (
          <div className="mt-1 font-display text-lg font-semibold text-[#99cfc4]">
            Finalizada
          </div>
        ) : (
          <div className="font-display text-2xl sm:text-[28px] font-bold tabular-nums leading-tight mt-0.5 text-[#fffbeb]">
            {clock.days}d {hh}h {mm}m {ss}s
          </div>
        )}

        <p className="text-xs text-[#d9f2ec] mt-1 truncate">
          {evento.titulo} · <span className="font-semibold text-[#fbbf24]">{evento.distritoOSede}</span>
        </p>
      </button>

      <div className="mt-2.5 pt-2.5 border-t border-[#fbbf24]/20">
        <QuickReactionBar
          targetId={evento.id}
          lat={evento.lat}
          lng={evento.lng}
          compact
          onReact={onReact}
        />
      </div>
    </div>
  );
}
