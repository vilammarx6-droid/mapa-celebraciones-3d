import React, { useEffect, useState } from 'react';
import { CheckCircle2, PlusCircle, X } from 'lucide-react';
import { submitSugerencia } from '../services/dataService';

export default function SuggestEventModal({ open, onClose }) {
  const [nombre, setNombre] = useState('');
  const [ciudadPais, setCiudadPais] = useState('');
  const [fecha, setFecha] = useState('');
  const [lat, setLat] = useState('');
  const [lng, setLng] = useState('');
  const [motivo, setMotivo] = useState('');
  const [alias, setAlias] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  const handleClose = () => {
    setDone(false);
    setError('');
    setNombre('');
    setCiudadPais('');
    setFecha('');
    setLat('');
    setLng('');
    setMotivo('');
    setAlias('');
    onClose();
  };

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape' && !saving) handleClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, saving]);

  if (!open) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      await submitSugerencia({ nombre, ciudadPais, fecha, lat, lng, motivo, alias });
      setDone(true);
    } catch (err) {
      setError(err?.message || 'No se pudo enviar tu propuesta');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[#041410]/80 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="suggest-event-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !saving) handleClose();
      }}
    >
      <div className="surface-raised w-full max-w-md rounded-2xl p-5 sm:p-6 relative max-h-[90dvh] overflow-y-auto hud-scrollbar">
        <button
          type="button"
          onClick={handleClose}
          className="absolute top-4 right-4 p-1.5 rounded-lg text-[#b6d1c6] hover:text-[#f2f7f4] cursor-pointer"
          aria-label="Cerrar sugerencia"
        >
          <X className="w-4 h-4" strokeWidth={1.5} />
        </button>

        {done ? (
          <div className="text-center py-4 space-y-3">
            <CheckCircle2 className="w-10 h-10 text-[#34d399] mx-auto" strokeWidth={1.5} />
            <h2
              id="suggest-event-modal-title"
              className="font-editorial text-xl font-medium text-[#f2f7f4]"
            >
              Propuesta enviada
            </h2>
            <p className="text-sm text-[#b6d1c6]">
              Tu celebración quedó en revisión. Una vez aprobada aparecerá iluminada en el mapa.
            </p>
            <button
              type="button"
              onClick={handleClose}
              className="btn-primary mt-2 px-5 py-2.5 rounded-lg font-medium text-xs cursor-pointer"
            >
              Volver al mapa
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-3">
            <div className="inline-flex items-center gap-2 text-xs font-medium text-[#b6d1c6]">
              <PlusCircle className="w-4 h-4 text-[#7ea597]" strokeWidth={1.5} />
              <span>Buzón de celebraciones</span>
            </div>
            <h2
              id="suggest-event-modal-title"
              className="font-editorial text-xl font-medium text-[#f2f7f4]"
            >
              Sugerir una festividad
            </h2>

            <div>
              <label htmlFor="sug-nombre" className="block text-xs text-[#b6d1c6] mb-1">
                Nombre de la festividad
              </label>
              <input
                id="sug-nombre"
                required
                minLength={3}
                maxLength={120}
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
                placeholder="Ej. Festival de la Primavera"
                className="w-full rounded-lg bg-[#07231c] border border-[#f2f7f4]/14 px-3 py-2 text-xs text-[#f2f7f4] placeholder:text-[#7ea597]"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="sug-ciudad" className="block text-xs text-[#b6d1c6] mb-1">
                  Ciudad o país
                </label>
                <input
                  id="sug-ciudad"
                  required
                  minLength={2}
                  maxLength={100}
                  value={ciudadPais}
                  onChange={(e) => setCiudadPais(e.target.value)}
                  placeholder="Ej. Trujillo, Perú"
                  className="w-full rounded-lg bg-[#07231c] border border-[#f2f7f4]/14 px-3 py-2 text-xs text-[#f2f7f4] placeholder:text-[#7ea597]"
                />
              </div>
              <div>
                <label htmlFor="sug-fecha" className="block text-xs text-[#b6d1c6] mb-1">
                  Fecha
                </label>
                <input
                  id="sug-fecha"
                  required
                  type="date"
                  value={fecha}
                  onChange={(e) => setFecha(e.target.value)}
                  className="w-full rounded-lg bg-[#07231c] border border-[#f2f7f4]/14 px-3 py-2 text-xs text-[#f2f7f4]"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="sug-lat" className="block text-xs text-[#b6d1c6] mb-1">
                  Latitud (opcional)
                </label>
                <input
                  id="sug-lat"
                  type="number"
                  step="any"
                  min={-90}
                  max={90}
                  value={lat}
                  onChange={(e) => setLat(e.target.value)}
                  placeholder="-8.1116"
                  className="w-full rounded-xl bg-[#0b253a] border border-[#fbbf24]/25 px-3 py-2 text-xs tabular-nums text-[#fffbeb] placeholder:text-[#99cfc4]"
                />
              </div>
              <div>
                <label htmlFor="sug-lng" className="block text-xs text-[#d9f2ec] mb-1">
                  Longitud (opcional)
                </label>
                <input
                  id="sug-lng"
                  type="number"
                  step="any"
                  min={-180}
                  max={180}
                  value={lng}
                  onChange={(e) => setLng(e.target.value)}
                  placeholder="-79.0287"
                  className="w-full rounded-xl bg-[#0b253a] border border-[#fbbf24]/25 px-3 py-2 text-xs tabular-nums text-[#fffbeb] placeholder:text-[#99cfc4]"
                />
              </div>
            </div>

            <div>
              <label htmlFor="sug-motivo" className="block text-xs text-[#b6d1c6] mb-1">
                Costumbre o motivo cultural
              </label>
              <textarea
                id="sug-motivo"
                required
                minLength={5}
                maxLength={350}
                rows={2}
                value={motivo}
                onChange={(e) => setMotivo(e.target.value)}
                placeholder="Describe brevemente qué se celebra ese día"
                className="w-full rounded-lg bg-[#07231c] border border-[#f2f7f4]/14 px-3 py-2 text-xs text-[#f2f7f4] placeholder:text-[#7ea597] resize-none"
              />
            </div>

            <div>
              <label htmlFor="sug-alias" className="block text-xs text-[#b6d1c6] mb-1">
                Tu alias
              </label>
              <input
                id="sug-alias"
                required
                minLength={2}
                maxLength={60}
                value={alias}
                onChange={(e) => setAlias(e.target.value)}
                placeholder="Ej. Ana P."
                className="w-full rounded-lg bg-[#07231c] border border-[#f2f7f4]/14 px-3 py-2 text-xs text-[#f2f7f4] placeholder:text-[#7ea597]"
              />
            </div>

            {error && (
              <div className="rounded-lg bg-[#ea580c]/15 border border-[#ea580c]/40 px-3 py-2 text-xs text-[#f2f7f4]">
                {error}
              </div>
            )}

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={handleClose}
                className="px-4 py-2 rounded-lg text-xs text-[#b6d1c6] hover:text-[#f2f7f4] cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={saving}
                className="btn-primary px-5 py-2 rounded-lg font-medium text-xs cursor-pointer disabled:opacity-60"
              >
                {saving ? 'Enviando' : 'Enviar propuesta'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
