import React from 'react';
import {
  Award,
  CheckCircle2,
  Crown,
  Flame,
  MapPin,
  Music,
  Sparkles,
  Stamp,
  X,
} from 'lucide-react';
import { INSIGNIAS_TRADICIONALES } from '../data/seedFestividades';

const ICON_MAP = {
  Music,
  Flame,
  Award,
  Crown,
};

export default function ApprovedPassportModal({
  result,
  passport,
  totalFestividades = 26,
  onEquipInsignia,
  onClose,
}) {
  if (!result) return null;

  const sellosDesbloqueados = passport?.sellos?.length || 1;
  const equipped = passport?.insigniaEquipada || 'Zapateo de Wayliya';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#04120e]/85 backdrop-blur-sm">
      <div className="hud-panel-gold w-full max-w-xl rounded-2xl p-6 relative max-h-[90vh] overflow-y-auto hud-scrollbar">
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 p-1.5 rounded-lg text-[#a7f3d0] hover:text-[#f0fdf4] hover:bg-emerald-900/60 transition-colors cursor-pointer"
          aria-label="Cerrar"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-xl bg-emerald-500/20 border border-emerald-400/50 flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-6 h-6 text-emerald-400" />
          </div>
          <div>
            <span className="text-[11px] uppercase tracking-widest font-semibold text-amber-400">
              Pasaporte Festivo 2026–2027
            </span>
            <h2 className="font-display text-xl font-bold text-[#f0fdf4]">
              Saludo Aprobado y Sello Desbloqueado
            </h2>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <div className="rounded-xl bg-[#061a14]/80 border border-emerald-400/25 p-3">
            <p className="text-[11px] text-[#a7f3d0]">Autenticidad Gemini</p>
            <p className="font-display text-xl font-bold text-emerald-400 mt-0.5">
              {result.puntaje}/100
            </p>
          </div>
          <div className="rounded-xl bg-[#061a14]/80 border border-amber-400/30 p-3">
            <p className="text-[11px] text-[#a7f3d0]">Voto sumado a</p>
            <p className="font-display text-sm font-bold text-amber-300 mt-1 inline-flex items-center gap-1">
              <MapPin className="w-3.5 h-3.5" />
              {result.distrito}
            </p>
          </div>
          <div className="rounded-xl bg-[#061a14]/80 border border-emerald-400/25 p-3">
            <p className="text-[11px] text-[#a7f3d0]">Progreso del Ciclo</p>
            <p className="font-display text-lg font-bold text-[#f0fdf4] mt-0.5 inline-flex items-center gap-1.5">
              <Stamp className="w-4 h-4 text-amber-400" />
              Sello {sellosDesbloqueados}/{totalFestividades}
            </p>
          </div>
        </div>

        <div className="mt-4 rounded-xl bg-emerald-950/70 border border-emerald-400/25 p-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-emerald-300 inline-flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-amber-400" />
            Mensaje verificado en {result.festividadTitulo}
          </p>
          <p className="mt-2 text-sm text-[#f0fdf4] leading-relaxed">
            "{result.mensaje}"
          </p>
          {result.ensenanza && (
            <p className="mt-2.5 pt-2.5 border-t border-emerald-400/15 text-xs text-[#a7f3d0]">
              {result.ensenanza}
            </p>
          )}
        </div>

        <div className="mt-5">
          <p className="text-xs uppercase tracking-wider font-semibold text-amber-300 mb-2.5">
            Equipa tu insignia tradicional
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {INSIGNIAS_TRADICIONALES.map((ins) => {
              const Icon = ICON_MAP[ins.icon] || Award;
              const isSelected = equipped === ins.nombre;
              return (
                <button
                  key={ins.id}
                  type="button"
                  onClick={() => onEquipInsignia(ins.nombre)}
                  className={`text-left rounded-xl p-3 border transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-emerald-900/70 border-amber-400 shadow-[0_0_16px_rgba(245,158,11,0.22)]'
                      : 'bg-[#061a14]/70 border-emerald-400/20 hover:border-emerald-400/50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-2 font-display text-xs font-bold text-[#f0fdf4]">
                      <Icon
                        className={`w-4 h-4 ${
                          isSelected ? 'text-amber-400' : 'text-emerald-400'
                        }`}
                      />
                      {ins.nombre}
                    </span>
                    {isSelected && (
                      <span className="text-[10px] font-semibold uppercase px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-400/40">
                        Equipada
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-[#a7f3d0]/85 mt-1 leading-snug">
                    {ins.descripcion}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-6 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="cta-glow px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-amber-500 text-[#041812] font-display font-bold text-sm cursor-pointer"
          >
            Continuar explorando el planeta
          </button>
        </div>
      </div>
    </div>
  );
}
