import React, { useEffect, useState } from 'react';
import { Crown, Eye, EyeOff, List, MessageSquare, Sparkles, X } from 'lucide-react';
import QuickReactionBar from './QuickReactionBar';

// Embedded flex child inside the bottom-left vertical container (zero overlap with countdown clock)
export default function LiveFlareStream({ bengalas = [], onSelectFlare, onReact }) {
  const [visible, setVisible] = useState(true);
  const [expandedOpen, setExpandedOpen] = useState(false);
  const recent = bengalas.slice(0, 3);

  useEffect(() => {
    if (!expandedOpen) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setExpandedOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [expandedOpen]);

  return (
    <div className="pointer-events-none w-full flex flex-col gap-2">
      <div className="pointer-events-auto flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-2 rounded-lg surface-hud px-3 py-1.5 text-xs font-medium text-[#b6d1c6]">
          <MessageSquare className="w-4 h-4 text-[#7ea597] shrink-0" strokeWidth={1.5} />
          <span>Saludos viajando ahora</span>
        </span>
        <div className="flex items-center gap-1.5">
          {bengalas.length > 3 && (
            <button
              type="button"
              onClick={() => setExpandedOpen(true)}
              className="btn-secondary inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-[#b6d1c6] hover:text-[#f2f7f4] cursor-pointer"
              aria-label="Ver últimos 25 saludos"
            >
              <List className="w-3.5 h-3.5 text-[#7ea597]" strokeWidth={1.5} />
              <span>Ver últimos {Math.min(25, bengalas.length)}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setVisible((v) => !v)}
            className="btn-secondary p-1.5 rounded-lg text-[#b6d1c6] hover:text-[#f2f7f4] cursor-pointer"
            title={visible ? 'Ocultar saludos' : 'Mostrar saludos'}
            aria-label={visible ? 'Ocultar saludos' : 'Mostrar saludos'}
          >
            {visible ? (
              <EyeOff className="w-4 h-4" strokeWidth={1.5} />
            ) : (
              <Eye className="w-4 h-4" strokeWidth={1.5} />
            )}
          </button>
        </div>
      </div>

      {visible && recent.length > 0 && (
        <div className="flex flex-col-reverse gap-2">
          {recent.map((b, idx) => {
            const isLegendary = Boolean(b.esLegendaria);
            // Max 2 bubbles on mobile (< 768px), 3 on tablet/desktop
            const mobileHide = idx >= 2 ? 'hidden md:block' : '';
            const opacityClass =
              idx === 0 ? 'opacity-100' : idx === 1 ? 'opacity-90' : 'opacity-80';

            return (
              <div
                key={b.id}
                className={`${mobileHide} pointer-events-auto animate-fade-in-up surface-hud rounded-xl px-3.5 py-2.5 transition-[border-color,opacity] duration-200 hover:opacity-100 ${opacityClass} ${
                  isLegendary ? 'border-[#f59e0b]/40' : ''
                }`}
              >
                <button
                  type="button"
                  onClick={() => onSelectFlare?.(b)}
                  className="w-full text-left cursor-pointer"
                >
                  <div className="flex items-center gap-1.5 text-xs leading-tight">
                    {isLegendary ? (
                      <Crown className="w-3.5 h-3.5 text-[#f59e0b] shrink-0" strokeWidth={1.5} />
                    ) : (
                      <Sparkles className="w-3.5 h-3.5 text-[#7ea597] shrink-0" strokeWidth={1.5} />
                    )}
                    <span className="font-medium text-[#f2f7f4] truncate">{b.alias}</span>
                    <span className="text-[#7ea597] truncate">
                      desde {b.origenCiudad} hacia{' '}
                      <span className="text-[#b6d1c6] font-medium">{b.destinoFiesta}</span>
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-[#b6d1c6] line-clamp-2 leading-snug">
                    «{b.mensaje}»
                  </p>
                </button>

                <div className="mt-2 hidden sm:block">
                  <QuickReactionBar
                    targetId={b.id}
                    lat={b.endLat}
                    lng={b.endLng}
                    compact
                    onReact={onReact}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}

      {expandedOpen && (
        <div
          className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#041410]/80 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="expanded-flares-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setExpandedOpen(false);
          }}
        >
          <div className="surface-raised w-full max-w-lg rounded-2xl flex flex-col max-h-[85dvh] overflow-hidden">
            <div className="px-5 py-4 border-b border-[#f2f7f4]/10 flex items-center justify-between">
              <h2
                id="expanded-flares-title"
                className="font-editorial text-lg font-medium text-[#f2f7f4]"
              >
                Últimas {Math.min(25, bengalas.length)} bengalas en vivo
              </h2>
              <button
                type="button"
                onClick={() => setExpandedOpen(false)}
                className="p-1.5 rounded-lg text-[#b6d1c6] hover:text-[#f2f7f4] cursor-pointer"
                aria-label="Cerrar historial de saludos"
              >
                <X className="w-4 h-4" strokeWidth={1.5} />
              </button>
            </div>
            <div className="p-4 overflow-y-auto hud-scrollbar space-y-2">
              {bengalas.slice(0, 25).map((b) => {
                const isLegendary = Boolean(b.esLegendaria);
                return (
                  <div
                    key={b.id}
                    className={`rounded-xl px-4 py-3 bg-[#0b2820]/90 border ${
                      isLegendary ? 'border-[#f59e0b]/40' : 'border-[#f2f7f4]/10'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        onSelectFlare?.(b);
                        setExpandedOpen(false);
                      }}
                      className="w-full text-left cursor-pointer"
                    >
                      <div className="flex items-center gap-2 text-xs">
                        {isLegendary ? (
                          <Crown className="w-4 h-4 text-[#f59e0b] shrink-0" strokeWidth={1.5} />
                        ) : (
                          <Sparkles className="w-4 h-4 text-[#7ea597] shrink-0" strokeWidth={1.5} />
                        )}
                        <span className="font-medium text-[#f2f7f4]">{b.alias}</span>
                        <span className="text-[#7ea597] truncate">
                          desde {b.origenCiudad} hacia{' '}
                          <span className="text-[#b6d1c6]">{b.destinoFiesta}</span>
                        </span>
                      </div>
                      <p className="mt-1.5 text-sm text-[#b6d1c6] leading-snug">«{b.mensaje}»</p>
                    </button>
                    <div className="mt-2">
                      <QuickReactionBar
                        targetId={b.id}
                        lat={b.endLat}
                        lng={b.endLng}
                        compact
                        onReact={onReact}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
