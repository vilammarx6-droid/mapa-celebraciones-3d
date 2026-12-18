import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Crown,
  Inbox,
  MapPin,
  Sparkles,
  Stamp,
  X,
} from 'lucide-react';
import QuickReactionBar from './QuickReactionBar';

/**
 * Controlled Mailbox / Saludos modal showing the last 25 live flares.
 * Clicking any entry opens both the user's sent letter and Santa's official reply (if saved).
 */
export default function LiveFlareStream({
  bengalas = [],
  open = false,
  stampCount = 0,
  onClose,
  onSelectFlare,
  onReact,
}) {
  const [selectedLetter, setSelectedLetter] = useState(null);

  useEffect(() => {
    if (!open) {
      setSelectedLetter(null);
      return undefined;
    }
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        if (selectedLetter) setSelectedLetter(null);
        else onClose?.();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, selectedLetter, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[#071826]/85 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="expanded-flares-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <div className="surface-raised w-full max-w-xl rounded-3xl flex flex-col max-h-[86dvh] overflow-hidden">
        <div className="px-5 py-4 border-b border-[#fbbf24]/20 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Inbox className="w-5 h-5 text-[#fbbf24] shrink-0" strokeWidth={1.75} />
            <h2
              id="expanded-flares-title"
              className="font-editorial text-lg sm:text-xl font-bold text-[#fffbeb] truncate"
            >
              {selectedLetter ? 'Carta y respuesta de Santa' : `Buzón de Saludos (${Math.min(25, bengalas.length)})`}
            </h2>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span className="hidden sm:inline-flex items-center gap-1 rounded-full bg-[#fbbf24]/15 border border-[#fbbf24]/40 px-2.5 py-0.5 text-[11px] font-bold text-[#fbbf24]">
              <Stamp className="w-3 h-3" />
              {Math.min(5, stampCount)}/5
            </span>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-xl text-[#d9f2ec] hover:text-[#fffbeb] cursor-pointer"
              aria-label="Cerrar Buzón"
            >
              <X className="w-5 h-5" strokeWidth={1.75} />
            </button>
          </div>
        </div>

        <div className="p-4 overflow-y-auto hud-scrollbar space-y-2.5">
          {selectedLetter ? (
            <div className="space-y-3">
              <button
                type="button"
                onClick={() => setSelectedLetter(null)}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#fbbf24] hover:underline cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Volver al Buzón
              </button>

              {/* Original user letter */}
              <div className="rounded-2xl border border-[#fbbf24]/30 bg-[#0b253a]/90 p-4 space-y-1.5">
                <div className="flex flex-wrap items-center gap-1.5 text-xs text-[#99cfc4]">
                  <span className="font-bold text-[#fffbeb]">{selectedLetter.alias}</span>
                  <span>desde {selectedLetter.origenCiudad}</span>
                  <span>→</span>
                  <span className="text-[#fbbf24] font-semibold">
                    {selectedLetter.destinoSede || selectedLetter.destinoFiesta}
                  </span>
                </div>
                <p className="text-sm text-[#f0fdf4] leading-relaxed">
                  «{selectedLetter.mensaje}»
                </p>
              </div>

              {/* Santa's reply parchment (if saved in Firestore) */}
              {selectedLetter.respuestaSanta ? (
                <div className="rounded-2xl border-2 border-[#c89b3c] bg-gradient-to-br from-[#fffaf0] via-[#f7ecd2] to-[#efe1bf] p-4 text-[#2d1e12] space-y-2">
                  <div className="flex items-center justify-between gap-2 text-xs font-bold text-[#8b1e2d]">
                    <span>Respuesta del Taller</span>
                    <span>{selectedLetter.respuestaSanta.codigoPostal || 'NP-2026'}</span>
                  </div>
                  <p className="font-editorial italic font-bold text-sm">
                    {selectedLetter.respuestaSanta.saludo}
                  </p>
                  <p className="font-editorial text-sm leading-relaxed">
                    {selectedLetter.respuestaSanta.cuerpo}
                  </p>
                  <p className="font-editorial italic text-xs text-[#4a321e]">
                    {selectedLetter.respuestaSanta.despedida}
                  </p>
                  <p className="font-editorial font-bold text-sm text-[#8b1e2d] pt-1 border-t border-[#9b1c2c]/20">
                    — {selectedLetter.respuestaSanta.firma}
                  </p>
                </div>
              ) : (
                <div className="rounded-2xl border border-[#fbbf24]/20 bg-[#0b253a]/60 px-4 py-3 text-xs text-[#99cfc4]">
                  Esta bengala se lanzó antes de activar las postales de respuesta en el buzón.
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <QuickReactionBar
                  targetId={selectedLetter.id}
                  lat={selectedLetter.endLat}
                  lng={selectedLetter.endLng}
                  compact
                  onReact={onReact}
                />
                <button
                  type="button"
                  onClick={() => {
                    onSelectFlare?.(selectedLetter);
                    onClose?.();
                  }}
                  className="btn-secondary inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold text-[#fbbf24] cursor-pointer"
                >
                  <MapPin className="w-3.5 h-3.5" />
                  Volar a esta sede
                </button>
              </div>
            </div>
          ) : bengalas.length === 0 ? (
            <p className="py-8 text-center text-sm text-[#99cfc4]">
              Aún no hay cartas en el buzón. Sé el primero en enviar la tuya.
            </p>
          ) : (
            bengalas.slice(0, 25).map((b) => {
              const isLegendary = Boolean(b.esLegendaria);
              return (
                <div
                  key={b.id}
                  className={`rounded-2xl px-4 py-3 bg-[#0b253a]/85 border transition-colors ${
                    isLegendary ? 'border-[#fbbf24]/60' : 'border-[#fbbf24]/20 hover:border-[#fbbf24]/45'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setSelectedLetter(b)}
                    className="w-full text-left cursor-pointer"
                  >
                    <div className="flex items-center gap-2 text-xs">
                      {isLegendary ? (
                        <Crown className="w-4 h-4 text-[#fbbf24] shrink-0" strokeWidth={1.75} />
                      ) : (
                        <Sparkles className="w-4 h-4 text-[#22d3ee] shrink-0" strokeWidth={1.75} />
                      )}
                      <span className="font-semibold text-[#fffbeb]">{b.alias}</span>
                      <span className="text-[#99cfc4] truncate">
                        → <span className="text-[#fbbf24] font-semibold">{b.destinoFiesta}</span>
                      </span>
                      {b.respuestaSanta && (
                        <span className="ml-auto shrink-0 rounded-full bg-[#9b1c2c]/30 border border-[#fbbf24]/40 px-2 py-0.5 text-[10px] font-semibold text-[#fbbf24]">
                          Ver respuesta
                        </span>
                      )}
                    </div>
                    <p className="mt-1.5 text-sm text-[#d9f2ec] line-clamp-2 leading-snug">
                      «{b.mensaje}»
                    </p>
                  </button>
                  <div className="mt-2 flex items-center justify-between gap-2">
                    <QuickReactionBar
                      targetId={b.id}
                      lat={b.endLat}
                      lng={b.endLng}
                      compact
                      onReact={onReact}
                    />
                    <button
                      type="button"
                      onClick={() => {
                        onSelectFlare?.(b);
                        onClose?.();
                      }}
                      className="text-[11px] font-semibold text-[#22d3ee] hover:underline cursor-pointer shrink-0"
                    >
                      Volar
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
