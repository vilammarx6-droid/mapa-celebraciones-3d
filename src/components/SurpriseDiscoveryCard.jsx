import React, { useEffect } from 'react';
import { Award, Compass, Globe2, MapPin, Send, Shuffle, Sparkles, X } from 'lucide-react';
import { formatCalendarDate } from '../utils/dateLabel';

const MILESTONES = [
  { min: 25, label: 'Guardián del mundo' },
  { min: 10, label: 'Cronista global' },
  { min: 3, label: 'Viajero curioso' },
];

export default function SurpriseDiscoveryCard({
  evento,
  discoveredCount = 1,
  spinning = false,
  onRollAgain,
  onLaunchHere,
  onClose,
}) {
  useEffect(() => {
    if (!evento) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [evento, onClose]);

  if (!evento) return null;

  const badge = MILESTONES.find((m) => discoveredCount >= m.min);

  return (
    <div
      className="fixed top-28 left-1/2 -translate-x-1/2 z-30 w-[92%] max-w-md surface-raised rounded-2xl p-5 animate-fade-in-up"
      role="region"
      aria-label="Descubrimiento cultural sorpresa"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="inline-flex items-center gap-2 text-xs font-medium text-[#b6d1c6]">
          <Compass className="w-4 h-4 text-[#7ea597]" strokeWidth={1.5} />
          <span>Viaje sorpresa</span>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-1.5 rounded-lg text-[#7ea597] hover:text-[#f2f7f4] cursor-pointer"
          aria-label="Cerrar tarjeta de descubrimiento"
        >
          <X className="w-4 h-4" strokeWidth={1.5} />
        </button>
      </div>

      <h3 className="font-editorial text-xl font-medium text-[#f2f7f4] mt-2 leading-snug">
        {evento.titulo}
      </h3>
      <p className="text-xs text-[#b6d1c6] flex items-center gap-1.5 mt-1">
        <MapPin className="w-3.5 h-3.5 text-[#7ea597] shrink-0" strokeWidth={1.5} />
        <span>
          {evento.distritoOSede}
          {evento.pais ? `, ${evento.pais}` : ''} · {formatCalendarDate(evento.fechaISO, true)}
        </span>
      </p>

      <p className="mt-3 text-sm text-[#f2f7f4]/90 leading-relaxed bg-[#07231c]/70 border border-[#f2f7f4]/10 rounded-xl px-3.5 py-3">
        {evento.descripcionCultural ||
          evento.subtitulo ||
          'Tradición viva compartida en tiempo real sobre este mapa mundial.'}
      </p>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex items-center gap-2 text-xs text-[#b6d1c6]">
          <Globe2 className="w-4 h-4 text-[#7ea597] shrink-0" strokeWidth={1.5} />
          <span>
            Has descubierto <span className="font-mono tabular-nums font-medium text-[#f59e0b]">{discoveredCount}</span>{' '}
            {discoveredCount === 1 ? 'tradición' : 'tradiciones'} hoy
          </span>
        </div>
        {badge && (
          <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#f2f7f4]/15 bg-[#07231c]/75 px-2.5 py-1 text-xs font-medium text-[#f2f7f4]">
            <Award className="w-3.5 h-3.5 text-[#f59e0b]" strokeWidth={1.5} />
            {badge.label}
          </span>
        )}
      </div>

      <div className="mt-2.5 flex items-center gap-2 text-xs">
        {[3, 10, 25].map((m) => (
          <span
            key={m}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border font-mono tabular-nums text-[11px] ${
              discoveredCount >= m
                ? 'border-[#f59e0b]/45 bg-[#f59e0b]/15 text-[#f2f7f4]'
                : 'border-[#f2f7f4]/10 bg-[#07231c]/60 text-[#7ea597]'
            }`}
          >
            <Sparkles className="w-3 h-3 text-[#7ea597]" strokeWidth={1.5} />
            {m} culturas
          </span>
        ))}
      </div>

      <div className="mt-4 flex flex-wrap gap-2 justify-end">
        <button
          type="button"
          disabled={spinning}
          onClick={onRollAgain}
          className="btn-secondary inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-medium cursor-pointer disabled:opacity-50"
        >
          <Shuffle className="w-4 h-4 text-[#7ea597]" strokeWidth={1.5} />
          Otro destino
        </button>
        <button
          type="button"
          onClick={onLaunchHere}
          className="btn-primary inline-flex items-center gap-2 px-4 py-2 rounded-lg font-medium text-xs cursor-pointer"
        >
          <Send className="w-4 h-4" strokeWidth={1.5} />
          Enviar bengala aquí
        </button>
      </div>
    </div>
  );
}
