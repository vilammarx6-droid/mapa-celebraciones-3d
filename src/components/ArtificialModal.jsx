import React from 'react';
import { AlertTriangle, RefreshCw, ShieldAlert, X } from 'lucide-react';

export default function ArtificialModal({ result, onClose, onRetry }) {
  if (!result) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#04120e]/85 backdrop-blur-sm">
      <div className="w-full max-w-lg rounded-2xl bg-[#121c18]/95 border border-[#ea580c]/55 shadow-[0_0_45px_rgba(234,88,12,0.22)] p-6 relative">
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 p-1.5 rounded-lg text-orange-200/70 hover:text-[#f0fdf4] hover:bg-orange-950/60 transition-colors cursor-pointer"
          aria-label="Cerrar"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-xl bg-[#ea580c]/20 border border-[#ea580c]/50 flex items-center justify-center shrink-0">
            <ShieldAlert className="w-6 h-6 text-[#ea580c]" />
          </div>
          <div>
            <span className="text-[11px] uppercase tracking-widest font-semibold text-[#ea580c]">
              Filtro Anti-IA Activado
            </span>
            <h2 className="font-display text-xl font-bold text-[#f0fdf4]">
              Mensaje Artificial Detectado
            </h2>
          </div>
        </div>

        <div className="mt-4 rounded-xl bg-[#ea580c]/10 border border-[#ea580c]/35 p-4">
          <div className="flex items-center justify-between text-xs mb-2">
            <span className="text-orange-200 font-medium">Índice de Autenticidad</span>
            <span className="font-mono font-bold text-[#ea580c]">
              {result.puntaje}/100 pts (Mínimo 50)
            </span>
          </div>
          <div className="w-full h-2 rounded-full bg-[#061a14] overflow-hidden">
            <div
              className="h-full bg-[#ea580c] transition-all duration-500"
              style={{ width: `${Math.max(8, Math.min(100, result.puntaje))}%` }}
            />
          </div>
          <p className="mt-3 text-sm text-[#f0fdf4]/95 leading-relaxed">
            {result.motivo}
          </p>
        </div>

        {Array.isArray(result.pistas) && result.pistas.length > 0 && (
          <div className="mt-4 space-y-1.5">
            <p className="text-xs uppercase tracking-wider font-semibold text-orange-300/90">
              Señales detectadas por Gemini
            </p>
            <ul className="space-y-1.5">
              {result.pistas.map((pista, idx) => (
                <li
                  key={idx}
                  className="flex items-start gap-2 text-xs text-[#a7f3d0]"
                >
                  <AlertTriangle className="w-3.5 h-3.5 text-[#ea580c] shrink-0 mt-0.5" />
                  <span>{pista}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {result.ensenanza && (
          <div className="mt-4 rounded-xl bg-[#061a14]/70 border border-emerald-400/20 px-4 py-3 text-xs text-[#a7f3d0] italic">
            "{result.ensenanza}"
          </div>
        )}

        <div className="mt-6 flex flex-wrap items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-xs font-medium text-[#a7f3d0] hover:bg-emerald-950/60 transition-colors cursor-pointer"
          >
            Volver a la Arena
          </button>
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#ea580c] hover:bg-orange-500 text-[#f0fdf4] font-display font-bold text-sm transition-colors cursor-pointer"
          >
            <RefreshCw className="w-4 h-4" />
            Reescribir con autenticidad
          </button>
        </div>
      </div>
    </div>
  );
}
