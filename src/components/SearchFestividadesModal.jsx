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
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[#041410]/80 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="search-festividades-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="surface-raised w-full max-w-xl rounded-2xl flex flex-col max-h-[90dvh] overflow-hidden">
        <div className="px-5 py-4 border-b border-[#f2f7f4]/10 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Search className="w-4 h-4 text-[#7ea597] shrink-0" strokeWidth={1.5} />
            <h2
              id="search-festividades-title"
              className="font-editorial text-lg font-medium text-[#f2f7f4]"
            >
              Explorar todas ({festividades.length})
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#b6d1c6] hover:text-[#f2f7f4] cursor-pointer"
            aria-label="Cerrar buscador de fiestas"
          >
            <X className="w-4 h-4" strokeWidth={1.5} />
          </button>
        </div>

        <div className="p-4 border-b border-[#f2f7f4]/10">
          <label htmlFor="search-fest-input" className="sr-only">
            Buscar por país, ciudad o costumbre
          </label>
          <div className="relative">
            <Search
              className="w-4 h-4 text-[#7ea597] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              strokeWidth={1.5}
            />
            <input
              ref={inputRef}
              id="search-fest-input"
              type="search"
              value={queryText}
              onChange={(e) => setQueryText(e.target.value)}
              placeholder="Buscar por país, ciudad o costumbre"
              className="w-full rounded-lg bg-[#07231c] border border-[#f2f7f4]/12 pl-9 pr-3 py-2 text-sm text-[#f2f7f4] placeholder:text-[#7ea597] focus:outline-none focus:border-[#f59e0b]/60"
            />
          </div>
          <p className="mt-2 text-xs text-[#7ea597] tabular-nums">
            Mostrando {visible.length} de {filtered.length} resultados
          </p>
        </div>

        <div className="p-3 overflow-y-auto hud-scrollbar space-y-2 flex-1">
          {visible.length === 0 ? (
            <p className="text-sm text-[#b6d1c6] text-center py-8">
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
                      ? 'bg-[#17483a] border-[#f59e0b]/50'
                      : 'bg-[#0b2820]/80 border-[#f2f7f4]/10 hover:border-[#f2f7f4]/25'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <MapPin className="w-4 h-4 text-[#7ea597] shrink-0" strokeWidth={1.5} />
                      <span className="font-medium text-sm text-[#f2f7f4] truncate">
                        {f.titulo}
                      </span>
                    </div>
                    <p className="text-xs text-[#b6d1c6] truncate mt-0.5">
                      {f.distritoOSede}
                      {f.pais ? ` · ${f.pais}` : ''} · {f.categoria}
                    </p>
                  </div>
                  <div className="text-right shrink-0 space-y-0.5">
                    <span className="block font-mono tabular-nums text-xs text-[#b6d1c6]">
                      {formatCalendarDate(f.fechaISO, true)}
                    </span>
                    <span className="inline-flex items-center gap-1 font-mono tabular-nums text-xs text-[#f59e0b]">
                      <Zap className="w-3.5 h-3.5 text-[#7ea597]" strokeWidth={1.5} />
                      {Number(f.energiaTotal || 0)} pts
                    </span>
                  </div>
                </button>
              );
            })
          )}
        </div>

        {totalPages > 1 && (
          <div className="px-4 py-3 border-t border-[#f2f7f4]/10 bg-[#07231c]/90 flex items-center justify-between text-xs text-[#b6d1c6]">
            <button
              type="button"
              disabled={safePage === 0}
              onClick={() => setPage((p) => Math.max(0, p - 1))}
              className="btn-secondary inline-flex items-center gap-1 px-3 py-1.5 rounded-lg disabled:opacity-40 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" strokeWidth={1.5} />
              Anterior
            </button>
            <span className="font-mono tabular-nums">
              Página {safePage + 1} / {totalPages}
            </span>
            <button
              type="button"
              disabled={safePage >= totalPages - 1}
              onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
              className="btn-secondary inline-flex items-center gap-1 px-3 py-1.5 rounded-lg disabled:opacity-40 cursor-pointer"
            >
              Siguiente
              <ChevronRight className="w-4 h-4" strokeWidth={1.5} />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
