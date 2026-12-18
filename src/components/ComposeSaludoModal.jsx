import React, { useRef, useState } from 'react';
import { Loader2, MapPin, Send, ShieldCheck, Sparkles, X } from 'lucide-react';
import { DISTRITOS_CHUMBIVILCAS } from '../data/seedFestividades';

export default function ComposeSaludoModal({
  open,
  eventoActivo,
  onClose,
  onResult,
}) {
  const [autor, setAutor] = useState('');
  const [distrito, setDistrito] = useState('Santo Tomás');
  const [mensaje, setMensaje] = useState('');
  const [pastedCount, setPastedCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const startedAtRef = useRef(Date.now());

  if (!open) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    const cleanAutor = autor.trim() || 'Paisano Chumbivilcano';
    const cleanMsg = mensaje.trim();
    if (cleanMsg.length < 15) {
      setError('Escribe al menos 15 caracteres con un saludo o copla real.');
      return;
    }

    setLoading(true);
    const elapsedSec = Math.max(1, Math.round((Date.now() - startedAtRef.current) / 1000));

    try {
      const resp = await fetch('/api/evaluate-saludo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          autor: cleanAutor,
          distrito,
          mensaje: cleanMsg,
          festividadId: eventoActivo?.id || 'chum-01-takanakuy-2026',
          festividadTitulo: eventoActivo?.titulo || 'Chumbivilcas 365',
          telemetria: {
            pegoTexto: pastedCount > 0,
            segundosEscritura: elapsedSec,
          },
        }),
      });

      if (!resp.ok) {
        throw new Error(`HTTP ${resp.status}`);
      }
      const data = await resp.json();
      onResult({
        ...data,
        autor: cleanAutor,
        distrito,
        mensaje: cleanMsg,
        festividadId: eventoActivo?.id || 'chum-01-takanakuy-2026',
        festividadTitulo: eventoActivo?.titulo || 'Chumbivilcas 365',
      });
    } catch {
      // Local deterministic fallback if Express backend isn't running during Vite-only preview
      const lower = cleanMsg.toLowerCase();
      const aiCliches = [
        'en esta época tan especial',
        'es fundamental destacar',
        'relevancia cultural',
        'en conclusión',
        'cabe resaltar',
        'un profundo sentido de comunidad',
        'como inteligencia artificial',
      ];
      const matchedCliches = aiCliches.filter((c) => lower.includes(c));
      const esIA =
        matchedCliches.length > 0 || (pastedCount > 0 && cleanMsg.length > 140 && elapsedSec < 6);
      const puntaje = esIA ? 22 : Math.min(96, 68 + Math.min(28, Math.floor(cleanMsg.length / 8)));

      onResult({
        aprobado: !esIA && puntaje >= 50,
        esIA,
        puntaje,
        motivo: esIA
          ? 'Detectamos frases demasiado genéricas o pegado instantáneo típico de texto generado por IA.'
          : 'Tu saludo transmite voz propia, calidez y arraigo auténtico para la festividad.',
        pistas: esIA
          ? [
              matchedCliches.length
                ? 'Uso de fórmulas cliché frecuentes en textos automáticos'
                : 'Ritmo de escritura inusualmente instantáneo (pegado directo)',
              'Falta una referencia personal o vivencia genuina de tu tierra',
            ]
          : ['Lenguaje natural y cercano', 'Aporte genuino para la comunidad'],
        ensenanza: esIA
          ? 'Una copla real nace de la memoria y del cariño, no de una plantilla automática.'
          : 'Cada saludo sincero mantiene encendida la memoria viva de los ocho distritos.',
        autor: cleanAutor,
        distrito,
        mensaje: cleanMsg,
        festividadId: eventoActivo?.id || 'chum-01-takanakuy-2026',
        festividadTitulo: eventoActivo?.titulo || 'Chumbivilcas 365',
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#04120e]/80 backdrop-blur-sm">
      <div className="hud-panel-gold w-full max-w-lg rounded-2xl p-6 relative">
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 p-1.5 rounded-lg text-[#a7f3d0] hover:text-[#f0fdf4] hover:bg-emerald-900/60 transition-colors cursor-pointer"
          aria-label="Cerrar"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-2 text-xs uppercase tracking-wider font-semibold text-amber-400">
          <Sparkles className="w-4 h-4" />
          <span>Escáner de Autenticidad Gemini</span>
        </div>

        <h2 className="font-display text-xl font-bold text-[#f0fdf4] mt-1">
          Enviar saludo o copla
        </h2>
        <p className="text-xs text-[#a7f3d0] mt-1">
          Fiesta activa:{' '}
          <span className="text-[#f0fdf4] font-medium">
            {eventoActivo?.titulo || 'Chumbivilcas 365'}
          </span>
        </p>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#a7f3d0] mb-1">
                Tu nombre o seudónimo
              </label>
              <input
                type="text"
                value={autor}
                onChange={(e) => setAutor(e.target.value)}
                placeholder="Ej. Marx de Santo Tomás"
                className="w-full rounded-xl bg-[#061a14]/80 border border-emerald-400/25 px-3 py-2 text-sm text-[#f0fdf4] placeholder:text-emerald-300/40 focus:outline-none focus:border-emerald-400"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#a7f3d0] mb-1">
                Distrito al que sumas voto
              </label>
              <div className="relative">
                <MapPin className="w-4 h-4 text-amber-400 absolute left-3 top-2.5 pointer-events-none" />
                <select
                  value={distrito}
                  onChange={(e) => setDistrito(e.target.value)}
                  className="w-full rounded-xl bg-[#061a14]/90 border border-emerald-400/25 pl-9 pr-3 py-2 text-sm text-[#f0fdf4] focus:outline-none focus:border-emerald-400"
                >
                  {DISTRITOS_CHUMBIVILCAS.map((d) => (
                    <option key={d.id} value={d.nombre} className="bg-[#061a14]">
                      {d.nombre}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#a7f3d0] mb-1">
              Tu saludo o copla tradicional (sin usar IA)
            </label>
            <textarea
              rows={4}
              value={mensaje}
              onPaste={() => setPastedCount((c) => c + 1)}
              onChange={(e) => setMensaje(e.target.value)}
              placeholder="Escribe con tus propias palabras un saludo, recuerdo o copla para tu distrito o esta festividad..."
              className="w-full rounded-xl bg-[#061a14]/80 border border-emerald-400/25 px-3.5 py-2.5 text-sm text-[#f0fdf4] placeholder:text-emerald-300/40 focus:outline-none focus:border-emerald-400 resize-none"
            />
            <div className="mt-1.5 flex items-center justify-between text-[11px] text-[#a7f3d0]/80">
              <span className="inline-flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                Mínimo 50 pts de autenticidad para desbloquear sello
              </span>
              <span>{mensaje.length} caracteres</span>
            </div>
          </div>

          {error && (
            <div className="rounded-xl bg-[#ea580c]/15 border border-[#ea580c]/40 px-3 py-2 text-xs text-orange-200">
              {error}
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-medium text-[#a7f3d0] hover:bg-emerald-900/50 transition-colors cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={loading}
              className="cta-glow inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-amber-500 text-[#041812] font-display font-bold text-sm transition-transform active:scale-[0.98] disabled:opacity-60 cursor-pointer"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Analizando con Gemini...
                </>
              ) : (
                <>
                  <Send className="w-4 h-4" />
                  Evaluar y enviar
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
