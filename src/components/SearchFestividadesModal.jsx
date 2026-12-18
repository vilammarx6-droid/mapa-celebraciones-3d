import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, MapPin, Search, X, Zap } from 'lucide-react';
import { formatCalendarDate } from '../utils/dateLabel';

const PAGE_SIZE = 24;

export default function SearchFestividadesModal({
  open,
  festividades = [],
  eventoActivoId,
  onSelect,
  onClose,
}) {
  const [queryText, setQueryText] = useState('');
  const [page, setPage] = useState(0);
  const inputRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    setPage(0);
    setTimeout(() => inputRef.current?.focus(), 40);
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const filtered = useMemo(() => {
    const q = queryText.trim().toLowerCase();
    if (!q) return festividades;
    return festividades.filter((f) => {
      const hay = `${f.titulo || ''} ${f.distritoOSede || ''} ${f.pais || ''} ${f.categoria || ''} ${f.subtitulo || ''} ${f.descripcionCultural || ''}`.toLowerCase();
      return hay.includes(q);
    });
  }, [festividades, queryText]);

  useEffect(() => {
    setPage(0);
  }, [queryText]);

  if (!open) return null;

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages - 1);
  const visible = filtered.slice(safePage * PAGE_SIZE, (safePage + 1) * PAGE_SIZE);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[#071826]/85 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="search-festividades-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="surface-raised w-full max-w-xl rounded-2xl flex flex-col max-h-[90dvh] overflow-hidden">
        <div className="px-5 py-4 border-b border-[#fbbf24]/20 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Search className="w-4 h-4 text-[#fbbf24] shrink-0" strokeWidth={1.75} />
            <h2
              id="search-festividades-title"
              className="font-editorial text-xl font-semibold text-[#fffbeb]"
            >
              Explorar todas ({festividades.length.toLocaleString('es-PE')})
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl text-[#d9f2ec] hover:text-[#fffbeb] cursor-pointer"
            aria-label="Cerrar buscador de fiestas"
          >
            <X className="w-5 h-5" strokeWidth={1.75} />
          </button>
        </div>

        <div className="p-4 border-b border-[#fbbf24]/15">
          <label htmlFor="search-fest-input" className="sr-only">
            Buscar por país, ciudad o costumbre
          </label>
          <div className="relative">
            <Search
              className="w-4 h-4 text-[#fbbf24] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              strokeWidth={1.75}
            />
            <input
              ref={inputRef}
              id="search-fest-input"
              type="search"
              value={queryText}
              onChange={(e) => setQueryText(e.target.value)}
              placeholder="Buscar por país, ciudad o costumbre"
              className="w-full rounded-xl bg-[#0b253a] border border-[#fbbf24]/30 pl-9 pr-3 py-2.5 text-sm text-[#fffbeb] placeholder:text-[#99cfc4] focus:outline-none focus:border-[#fbbf24]"
            />
          </div>
          <p className="mt-2 text-xs text-[#99cfc4] tabular-nums">
            Mostrando {visible.length} de {filtered.length.toLocaleString('es-PE')} celebraciones
          </p>
        </div>

        <div className="p-3 overflow-y-auto hud-scrollbar space-y-2 flex-1">
          {visible.length === 0 ? (
            <p className="text-sm text-[#d9f2ec] text-center py-8">
              No se encontraron celebraciones para «{queryText}».
            </p>
          ) : (
            visible.map((f) => {
              const isSelected = f.id === eventoActivoId;
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => {
                    onSelect(f);
                    onClose();
                  }}
                  className={`w-full text-left rounded-xl px-4 py-3 border transition-colors flex items-center justify-between gap-3 cursor-pointer ${
                    isSelected
                      ? 'bg-[#ef4444]/20 border-[#fbbf24]'
                      : 'bg-[#0b253a]/80 border-[#fbbf24]/20 hover:border-[#fbbf24]/55'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <MapPin className="w-4 h-4 text-[#fbbf24] shrink-0" strokeWidth={1.75} />
                      <span className="font-semibold text-sm text-[#fffbeb] truncate">
                        {f.titulo}
                      </span>
                    </div>
                    <p className="text-xs text-[#d9f2ec] truncate mt-0.5">
                      {f.distritoOSede} · {f.categoria}
                    </p>
                  </div>
                  <div className="text-right shrink-0 space-y-0.5">
                    <span className="block tabular-nums text-xs font-semibold text-[#d9f2ec]">
                      {formatCalendarDate(f.fechaISO, true)}
                    </span>
                    <span className="inline-flex items-center gap-1 tabular-nums text-xs font-semibold text-[#fbbf24]">
                      <Zap className="w-3.5 h-3.5" strokeWidth={1.75} />
                      {Number(f.energiaTotal || 0)} pts
                    </span>
                  </div>
                </button>
              );
            })
          )}
        </div>

        {totalPages > 1 && (
          <div className="px-4 py-3 border-t border-[#fbbf24]/20 bg-[#0b253a]/90 flex items-center justify-between text-xs text-[#d9f2ec]">
            <button
              type="button"
              disabled={safePage === 0}
              onClick={() => setPage((p) => Math.max(0, p - 1))}
              className="btn-secondary inline-flex items-center gap-1 px-3 py-1.5 rounded-xl disabled:opacity-40 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" strokeWidth={1.75} />
              Anterior
            </button>
            <span className="tabular-nums font-semibold">
              Página {safePage + 1} / {totalPages}
            </span>
            <button
              type="button"
              disabled={safePage >= totalPages - 1}
              onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
              className="btn-secondary inline-flex items-center gap-1 px-3 py-1.5 rounded-xl disabled:opacity-40 cursor-pointer"
            >
              Siguiente
              <ChevronRight className="w-4 h-4" strokeWidth={1.75} />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
