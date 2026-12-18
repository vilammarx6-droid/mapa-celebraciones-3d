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
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#b6d1c6]">
            {isChum ? (
              <Star className="w-4 h-4 text-[#7ea597] shrink-0" strokeWidth={1.5} />
            ) : (
              <Globe2 className="w-4 h-4 text-[#7ea597] shrink-0" strokeWidth={1.5} />
            )}
            <span>{badgeLabel}</span>
          </span>
          <span className="text-xs font-mono tabular-nums text-[#b6d1c6]">
            {formattedDate}
          </span>
        </div>

        <p className="text-xs text-[#7ea597] mt-2 truncate">{heading}</p>

        {clock.status === 'live' ? (
          <div className="mt-1 inline-flex items-center gap-2 text-xl font-medium text-[#f59e0b]">
            <Flame className="w-4 h-4 text-[#ea580c]" strokeWidth={1.5} />
            <span>En vivo ahora</span>
          </div>
        ) : clock.status === 'finished' ? (
          <div className="mt-1 text-lg font-medium text-[#7ea597]">
            Finalizada
          </div>
        ) : (
          <div className="text-2xl font-medium tabular-nums leading-tight mt-1 text-[#f2f7f4]">
            {clock.days}d {hh}h {mm}m {ss}s
          </div>
        )}

        <p className="text-xs text-[#b6d1c6] mt-1 truncate">
          {evento.titulo} · <span className="text-[#f2f7f4]">{evento.distritoOSede}</span>
        </p>
      </button>

      <div className="mt-3 pt-3 border-t border-[#f2f7f4]/10">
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
