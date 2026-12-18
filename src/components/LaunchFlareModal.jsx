import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Compass,
  Loader2,
  MapPin,
  Navigation,
  Send,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { CIUDADES_RESPALDO, resolveGuardian } from '../data/seedFestividades';
import { launchBengalaServer } from '../services/dataService';

export default function LaunchFlareModal({
  open,
  eventoActivo,
  clientTag,
  onClose,
  onEvaluated,
}) {
  const [step, setStep] = useState('gps'); // 'gps' | 'compose'
  const [origin, setOrigin] = useState(CIUDADES_RESPALDO[0]);
  const [gpsStatus, setGpsStatus] = useState('');
  const [gpsLoading, setGpsLoading] = useState(false);

  const [alias, setAlias] = useState('');
  const [mensaje, setMensaje] = useState('');
  const [pastedCount, setPastedCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const startedAtRef = useRef(Date.now());

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape' && !loading) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, loading, onClose]);

  if (!open || !eventoActivo) return null;

  const guardian = resolveGuardian(eventoActivo);

  const handleRequestGps = () => {
    setGpsStatus('');
    if (!navigator.geolocation) {
      setGpsStatus('Tu navegador no admite GPS; elige tu ciudad abajo');
      return;
    }
    setGpsLoading(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(4));
        const lng = Number(pos.coords.longitude.toFixed(4));
        setOrigin({
          nombre: `Mi ubicación (${lat}, ${lng})`,
          lat,
          lng,
        });
        setGpsLoading(false);
        startedAtRef.current = Date.now();
        setStep('compose');
      },
      () => {
        setGpsLoading(false);
        setGpsStatus('Permiso no concedido; selecciona una ciudad de respaldo abajo');
      },
      { enableHighAccuracy: false, timeout: 8000 }
    );
  };

  const handleSelectFallbackCity = (cityName) => {
    const found = CIUDADES_RESPALDO.find((c) => c.nombre === cityName);
    if (found) setOrigin(found);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    const cleanAlias = alias.trim() || 'Visitante';
    const cleanMsg = mensaje.trim();
    if (!cleanMsg) {
      setError('Escribe un saludo o deseo festivo antes de enviarlo');
      return;
    }

    setLoading(true);
    const elapsedSec = Math.max(1, Math.round((Date.now() - startedAtRef.current) / 1000));

    try {
      const data = await launchBengalaServer({
        alias: cleanAlias,
        origenCiudad: origin.nombre,
        startLat: origin.lat,
        startLng: origin.lng,
        endLat: eventoActivo.lat,
        endLng: eventoActivo.lng,
        festividadId: eventoActivo.id,
        destinoFiesta: eventoActivo.titulo,
        destinoSede: eventoActivo.distritoOSede,
        fechaISO: eventoActivo.fechaISO,
        categoria: eventoActivo.categoria,
        guardian: guardian.nombre,
        mensaje: cleanMsg,
        clientTag,
        telemetria: {
          pegoTexto: pastedCount > 0,
          segundosEscritura: elapsedSec,
        },
      });

      onEvaluated({
        ...data,
        alias: cleanAlias,
        mensaje: cleanMsg,
        origin,
        evento: eventoActivo,
        guardian,
      });
    } catch (err) {
      setError(
        err?.message || 'No se pudo conectar con el servicio de evaluación'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[#071826]/85 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="launch-flare-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !loading) onClose();
      }}
    >
      <div className="surface-raised w-full max-w-lg rounded-2xl p-5 sm:p-6 relative max-h-[90dvh] overflow-y-auto hud-scrollbar">
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 p-1.5 rounded-lg text-[#b6d1c6] hover:text-[#f2f7f4] cursor-pointer"
          aria-label="Cerrar"
        >
          <X className="w-4 h-4" strokeWidth={1.5} />
        </button>

        {step === 'gps' ? (
          <div className="space-y-4">
            <div className="inline-flex items-center gap-2 text-xs font-medium text-[#b6d1c6]">
              <Navigation className="w-4 h-4 text-[#7ea597]" strokeWidth={1.5} />
              <span>Paso 1 de 2 · Origen en el mapa</span>
            </div>

            <h2
              id="launch-flare-modal-title"
              className="font-editorial text-2xl font-medium text-[#f2f7f4]"
            >
              Activa tu punto de partida
            </h2>

            <p className="text-sm text-[#b6d1c6] leading-relaxed">
              Usamos tu ubicación aproximada únicamente para que tu bengala viaje en 3D desde tu
              ciudad real hasta la celebración elegida.
            </p>

            <button
              type="button"
              onClick={handleRequestGps}
              disabled={gpsLoading}
              className="w-full btn-primary inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg font-medium text-sm cursor-pointer disabled:opacity-60"
            >
              {gpsLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" strokeWidth={1.5} />
                  Obteniendo coordenadas
                </>
              ) : (
                <>
                  <Compass className="w-4 h-4" strokeWidth={1.5} />
                  Usar mi ubicación (GPS)
                </>
              )}
            </button>

            {gpsStatus && (
              <p className="text-xs text-[#f59e0b] bg-[#07231c]/80 border border-[#f59e0b]/30 rounded-lg px-3 py-2">
                {gpsStatus}
              </p>
            )}

            <div className="pt-3 border-t border-[#f2f7f4]/10 space-y-2">
              <label htmlFor="launch-fallback-city" className="block text-xs text-[#b6d1c6]">
                O elige una ciudad de respaldo
              </label>
              <div className="flex gap-2">
                <select
                  id="launch-fallback-city"
                  value={origin.nombre}
                  onChange={(e) => handleSelectFallbackCity(e.target.value)}
                  className="flex-1 rounded-lg bg-[#07231c] border border-[#f2f7f4]/14 px-3 py-2 text-xs text-[#f2f7f4]"
                >
                  {CIUDADES_RESPALDO.map((c) => (
                    <option key={c.nombre} value={c.nombre} className="bg-[#07231c]">
                      {c.nombre}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => {
                    startedAtRef.current = Date.now();
                    setStep('compose');
                  }}
                  className="btn-secondary px-4 py-2 rounded-lg text-xs font-medium cursor-pointer"
                >
                  Continuar
                </button>
              </div>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="flex items-center gap-2 text-xs font-medium text-[#b6d1c6]">
              <Sparkles className="w-4 h-4 text-[#7ea597]" strokeWidth={1.5} />
              <span>Guardián activo: {guardian.nombre}</span>
            </div>

            <h2
              id="launch-flare-modal-title"
              className="font-editorial text-xl font-medium text-[#f2f7f4]"
            >
              Enviar bengala desde tu ciudad
            </h2>

            <div className="rounded-xl bg-[#07231c]/80 border border-[#f2f7f4]/10 p-3 flex flex-wrap items-center gap-2 text-xs">
              <span className="inline-flex items-center gap-1.5 text-[#b6d1c6]">
                <MapPin className="w-3.5 h-3.5 text-[#7ea597]" strokeWidth={1.5} />
                Origen: <span className="font-medium text-[#f2f7f4]">{origin.nombre}</span>
              </span>
              <ArrowRight className="w-3.5 h-3.5 text-[#7ea597] shrink-0" strokeWidth={1.5} />
              <span className="text-[#b6d1c6]">
                Destino: <span className="font-medium text-[#f59e0b]">{eventoActivo.titulo}</span>
              </span>
              <button
                type="button"
                onClick={() => setStep('gps')}
                className="ml-auto text-xs underline text-[#7ea597] hover:text-[#f2f7f4] cursor-pointer"
              >
                Cambiar origen
              </button>
            </div>

            <div>
              <label htmlFor="launch-alias-input" className="block text-xs font-medium text-[#b6d1c6] mb-1">
                Tu nombre o alias
              </label>
              <input
                id="launch-alias-input"
                type="text"
                maxLength={50}
                value={alias}
                onChange={(e) => setAlias(e.target.value)}
                placeholder="Ej. Lucía M."
                className="w-full rounded-lg bg-[#07231c] border border-[#f2f7f4]/14 px-3 py-2 text-sm text-[#f2f7f4] placeholder:text-[#7ea597] focus:outline-none focus:border-[#f59e0b]/60"
              />
            </div>

            <div>
              <label htmlFor="launch-message-input" className="block text-xs font-medium text-[#b6d1c6] mb-1">
                Tu recuerdo, copla o deseo festivo
              </label>
              <textarea
                id="launch-message-input"
                rows={3}
                maxLength={320}
                value={mensaje}
                onPaste={() => setPastedCount((c) => c + 1)}
                onChange={(e) => setMensaje(e.target.value)}
                placeholder="Escribe un saludo o recuerdo sincero para esta celebración"
                className="w-full rounded-lg bg-[#07231c] border border-[#f2f7f4]/14 px-3.5 py-2.5 text-sm text-[#f2f7f4] placeholder:text-[#7ea597] focus:outline-none focus:border-[#f59e0b]/60 resize-none"
              />
              <p className="mt-1.5 text-xs text-[#7ea597] inline-flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-[#7ea597]" strokeWidth={1.5} />
                Sin enlaces ni texto automático · 50 pts o más la enciende en el mapa
              </p>
            </div>

            {error && (
              <div className="rounded-lg bg-[#ea580c]/15 border border-[#ea580c]/40 px-3 py-2 text-xs text-[#f2f7f4]">
                {error}
              </div>
            )}

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-lg text-xs text-[#b6d1c6] hover:text-[#f2f7f4] cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={loading}
                className="btn-primary inline-flex items-center gap-2 px-5 py-2.5 rounded-lg font-medium text-sm cursor-pointer disabled:opacity-60"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" strokeWidth={1.5} />
                    Evaluando mensaje
                  </>
                ) : (
                  <>
                    <Send className="w-4 h-4" strokeWidth={1.5} />
                    Enviar bengala
                  </>
                )}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
