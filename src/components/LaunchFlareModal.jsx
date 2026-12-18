import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Compass,
  Feather,
  Glasses,
  Loader2,
  Mail,
  MapPin,
  Navigation,
  Send,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import {
  CIUDADES_RESPALDO,
  GUARDIAN_REWARD_IMAGES,
  resolveGuardian,
} from '../data/seedFestividades';
import { launchBengalaServer } from '../services/dataService';
import { playOptionalAudioCue } from '../utils/audioPlayer';
import { formatCalendarDate } from '../utils/dateLabel';
import LetterReplyCard from './LetterReplyCard';

const READING_STAGES = [
  { text: 'Recibiendo tu carta-bengala...', Icon: Mail },
  { text: 'Leyendo tu deseo...', Icon: Glasses },
  { text: 'Escribiendo tu respuesta...', Icon: Feather },
];

function buildQuickIdeas(evento) {
  const sede = evento?.distritoOSede || 'esta ciudad';
  const titulo = evento?.titulo || 'esta celebración';
  const lower = `${sede} ${titulo}`.toLowerCase();

  if (lower.includes('santo tomás') || lower.includes('santo tomas') || lower.includes('wayliya')) {
    return [
      'Querido Santa, este 25 de diciembre quiero abrazar a mi familia bailando Wayliya en Santo Tomás y empezar el año en paz.',
      'Deseo salud y unión para toda mi tierra en el Takanakuy, dejando atrás los rencores con música de violín y arpa.',
      'Ojalá esta Navidad la alegría de Chumbivilcas llegue a todos los hogares lejos de casa y nunca falte el cariño.',
      'Prometo ser más paciente este 2027, agradecer lo que tengo y brindar con quienes quiero en la plaza.',
    ];
  }
  if (lower.includes('sídney') || lower.includes('sidney')) {
    return [
      `Querido Santa, sueño con ver los fuegos iluminando ${sede} mientras brindo por un año lleno de salud y aventuras.`,
      'Deseo empezar el nuevo año con energía renovada, rodeado de buenos amigos y tardes alegres junto al mar.',
      'Esta Navidad agradezco cada viaje y aprendizaje del año y pido serenidad para quienes más quiero.',
      'Que las luces del nuevo año lleguen con esperanza, trabajo bonito y buenas noticias para todos.',
    ];
  }
  if (lower.includes('madrid') || lower.includes('reyes')) {
    return [
      'Querido Santa y Reyes Magos, pido salud para mi familia y una noche llena de risas y caramelos en la cabalgata.',
      'Este año trabajé con ganas y solo quiero reencontrarme con los míos, compartir pan dulce y soñar en grande.',
      'Deseo que ningún niño pierda la ilusión y que la magia de enero ilumine cada rincón del barrio.',
      'Agradezco las segundas oportunidades de este año y prometo ayudar a quien lo necesite en 2027.',
    ];
  }
  if (lower.includes('pekín') || lower.includes('pekin') || lower.includes('lunar')) {
    return [
      'Querido Santa, enciendo mi farol hacia Pekín pidiendo prosperidad, salud y alegría para mi familia todo el año.',
      'Deseo fuerza para cumplir mis metas con paciencia y buen humor, rodeado de personas que suman luz.',
      'Que esta celebración renueve nuestras energías y traiga paz a todos los hogares del planeta.',
      'Agradezco lo vivido y quiero compartir esperanza y buenos deseos desde mi ciudad hasta el otro lado del mundo.',
    ];
  }
  if (lower.includes('méxico') || lower.includes('mexico') || lower.includes('oaxaca')) {
    return [
      'Querido Santa, recuerdo con cariño a quienes ya no están y agradezco poder celebrarlos con música y flores.',
      `Envío un abrazo hasta ${sede} pidiendo que la mesa nunca falte alegría, salud y recuerdos bonitos.`,
      'Esta temporada quiero valorar las pequeñas cosas, reír más fuerte y cuidar a mi familia con todo el corazón.',
      'Deseo que el brillo de las velas y los colores de esta fiesta nos llenen de esperanza para el próximo año.',
    ];
  }

  return [
    `Querido Santa, envío un abrazo hasta ${sede} deseando salud, paz y unión para todas las familias en ${titulo}.`,
    'Este año aprendí muchísimo y agradezco a quienes estuvieron cerca; para 2027 pido fuerzas y alegría diaria.',
    'Deseo que la luz de esta celebración ilumine a quienes están lejos de casa y les recuerde que no están solos.',
    'Prometo ser más amable, escuchar con paciencia y celebrar cada pequeño logro con gratitud.',
  ];
}

export default function LaunchFlareModal({
  open,
  eventoActivo,
  clientTag,
  stampCount = 0,
  onClose,
  onCoalRejected,
  onFlareLaunched,
  onOpenMailbox,
}) {
  const [step, setStep] = useState('gps'); // 'gps' | 'compose' | 'reading' | 'reply'
  const [origin, setOrigin] = useState(CIUDADES_RESPALDO[0]);
  const [gpsStatus, setGpsStatus] = useState('');
  const [gpsLoading, setGpsLoading] = useState(false);

  const [alias, setAlias] = useState('');
  const [mensaje, setMensaje] = useState('');
  const [espiritu, setEspiritu] = useState(8);
  const [compartir, setCompartir] = useState(true);
  const [pastedCount, setPastedCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [readingIdx, setReadingIdx] = useState(0);
  const [error, setError] = useState('');
  const [replyResult, setReplyResult] = useState(null);
  const startedAtRef = useRef(Date.now());

  const quickIdeas = useMemo(() => buildQuickIdeas(eventoActivo), [eventoActivo]);

  useEffect(() => {
    if (open) {
      setStep('gps');
      setError('');
      setGpsStatus('');
      setReplyResult(null);
      setReadingIdx(0);
      startedAtRef.current = Date.now();
    }
  }, [open, eventoActivo?.id]);

  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape' && step !== 'reading' && !loading) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, step, loading, onClose]);

  useEffect(() => {
    if (step !== 'reading') return undefined;
    setReadingIdx(0);
    const t1 = setTimeout(() => setReadingIdx(1), 1000);
    const t2 = setTimeout(() => setReadingIdx(2), 2100);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [step]);

  if (!open || !eventoActivo) return null;

  const guardian = resolveGuardian(eventoActivo);
  const fechaLabel = formatCalendarDate(eventoActivo.fechaISO);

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
      setError('Escribe tu carta o toca una idea rápida antes de enviarla.');
      return;
    }

    setLoading(true);
    setStep('reading');
    const startedReadAt = Date.now();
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
        espirituNavideno: espiritu,
        compartirEnBuzon: compartir,
        clientTag,
        telemetria: {
          pegoTexto: pastedCount > 0,
          segundosEscritura: elapsedSec,
        },
      });

      const passed = Boolean(data?.aprobado) && !data?.esIA && Number(data?.puntaje || 0) >= 50;

      // Ensure smooth theatrical pacing on approved letters (hide abrupt flashes)
      const waitRemaining = passed ? Math.max(0, 2600 - (Date.now() - startedReadAt)) : 0;
      if (waitRemaining > 0) {
        await new Promise((resolve) => setTimeout(resolve, waitRemaining));
      }

      const payload = {
        ...data,
        alias: cleanAlias,
        mensaje: cleanMsg,
        origin,
        evento: eventoActivo,
        guardian,
        compartirEnBuzon: compartir,
        espirituNavideno: espiritu,
      };

      if (!passed) {
        setLoading(false);
        onCoalRejected?.(payload);
        return;
      }

      playOptionalAudioCue('/audio/celebrate.mp3', 0.55, { force: true });
      navigator.vibrate?.([80, 40, 180]);

      const cartaRespuesta = data.cartaRespuesta || {
        saludo: `Querido/a ${cleanAlias} desde ${origin.nombre},`,
        cuerpo:
          data.motivo ||
          `Tu carta iluminó ${eventoActivo.titulo} en ${eventoActivo.distritoOSede}. Gracias por compartir tus deseos reales esta temporada.`,
        despedida: 'Que esta luz te acompañe todo el año nuevo.',
        firma:
          guardian.nombre === 'Papá Noel'
            ? 'Papá Noel · Taller del Polo Norte'
            : `Papá Noel y ${guardian.nombre}`,
        codigoPostal: 'NP-2026',
      };

      setReplyResult({ ...payload, cartaRespuesta });
      onFlareLaunched?.({ ...payload, cartaRespuesta });
      setStep('reply');
    } catch (err) {
      setError(err?.message || 'No se pudo conectar con el Taller de Santa.');
      setStep('compose');
    } finally {
      setLoading(false);
    }
  };

  const readingMeta = READING_STAGES[readingIdx] || READING_STAGES[0];
  const ReadingIcon = readingMeta.Icon;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[#071826]/85 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="launch-flare-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && step !== 'reading' && !loading) onClose();
      }}
    >
      {/* Warm Postal Parchment Container */}
      <div className="w-full max-w-xl rounded-3xl border-2 border-[#c89b3c] bg-gradient-to-br from-[#fdf6e7] via-[#f7ecd2] to-[#efe1bf] p-5 sm:p-6 relative max-h-[92dvh] overflow-y-auto hud-scrollbar text-[#2d1e12] shadow-[0_24px_60px_rgba(0,0,0,0.55)]">
        {/* Decorative top postal stripe */}
        <div
          aria-hidden="true"
          className="absolute top-0 left-0 right-0 h-1.5 rounded-t-3xl bg-gradient-to-r from-[#9b1c2c] via-[#c89b3c] to-[#0f3832]"
        />

        {step !== 'reading' && (
          <button
            type="button"
            onClick={onClose}
            className="absolute top-4 right-4 p-1.5 rounded-xl text-[#6e5239] hover:text-[#2d1e12] hover:bg-[#2d1e12]/10 cursor-pointer"
            aria-label="Cerrar"
          >
            <X className="w-5 h-5" strokeWidth={1.75} />
          </button>
        )}

        {step === 'gps' && (
          <div className="space-y-4 pt-1">
            <div className="inline-flex items-center gap-2 text-xs font-bold text-[#8b1e2d]">
              <Navigation className="w-4 h-4" strokeWidth={1.75} />
              <span>Paso 1 de 2 · Origen de tu carta</span>
            </div>

            <h2
              id="launch-flare-modal-title"
              className="font-editorial text-2xl font-bold text-[#2d1e12]"
            >
              ¿Desde dónde despegará tu carta?
            </h2>

            <p className="text-sm text-[#563e29] leading-relaxed">
              Usamos tu ubicación aproximada únicamente para que tu carta-bengala viaje en 3D hasta{' '}
              <span className="font-semibold text-[#0f3832]">{eventoActivo.distritoOSede}</span>.
            </p>

            <button
              type="button"
              onClick={handleRequestGps}
              disabled={gpsLoading}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#9b1c2c] hover:bg-[#821625] text-[#fffbeb] font-semibold text-sm cursor-pointer disabled:opacity-60 transition-colors shadow-md"
            >
              {gpsLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" strokeWidth={1.75} />
                  Obteniendo coordenadas...
                </>
              ) : (
                <>
                  <Compass className="w-4 h-4" strokeWidth={1.75} />
                  Usar mi ubicación (GPS)
                </>
              )}
            </button>

            {gpsStatus && (
              <p className="text-xs text-[#8b1e2d] bg-[#9b1c2c]/10 border border-[#9b1c2c]/30 rounded-xl px-3 py-2">
                {gpsStatus}
              </p>
            )}

            <div className="pt-3 border-t border-[#c89b3c]/35 space-y-2">
              <label htmlFor="launch-fallback-city" className="block text-xs font-semibold text-[#563e29]">
                O elige una ciudad de respaldo
              </label>
              <div className="flex gap-2">
                <select
                  id="launch-fallback-city"
                  value={origin.nombre}
                  onChange={(e) => handleSelectFallbackCity(e.target.value)}
                  className="flex-1 rounded-xl bg-[#fffaf0] border border-[#c89b3c]/60 px-3 py-2 text-xs text-[#2d1e12] focus:outline-none focus:border-[#9b1c2c]"
                >
                  {CIUDADES_RESPALDO.map((c) => (
                    <option key={c.nombre} value={c.nombre}>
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
                  className="px-4 py-2 rounded-xl bg-[#0f3832] hover:bg-[#144a42] text-[#fffbeb] text-xs font-semibold cursor-pointer"
                >
                  Continuar
                </button>
              </div>
            </div>
          </div>
        )}

        {step === 'compose' && (
          <form onSubmit={handleSubmit} className="space-y-3 pt-1">
            <div className="flex items-center gap-2 text-xs font-bold text-[#0f3832]">
              <Sparkles className="w-4 h-4 text-[#9b1c2c]" strokeWidth={1.75} />
              <span>Paso 2 de 2 · Guardián destino: {guardian.nombre}</span>
            </div>

            <h2
              id="launch-flare-modal-title"
              className="font-editorial text-2xl font-bold text-[#2d1e12]"
            >
              Escribe tu carta a Santa
            </h2>

            <div className="rounded-xl bg-[#fffaf0] border border-[#c89b3c]/45 p-3 flex flex-wrap items-center gap-2 text-xs">
              <span className="inline-flex items-center gap-1.5 text-[#563e29]">
                <MapPin className="w-3.5 h-3.5 text-[#9b1c2c]" strokeWidth={1.75} />
                <span className="font-semibold text-[#2d1e12]">{origin.nombre}</span>
              </span>
              <ArrowRight className="w-3.5 h-3.5 text-[#c89b3c] shrink-0" strokeWidth={2} />
              <span className="font-semibold text-[#0f3832]">{eventoActivo.distritoOSede}</span>
              <button
                type="button"
                onClick={() => setStep('gps')}
                className="ml-auto text-xs font-semibold underline text-[#9b1c2c] hover:text-[#2d1e12] cursor-pointer"
              >
                Cambiar origen
              </button>
            </div>

            {/* 4 Quick Idea Chips tailored to the active festivity */}
            <div className="space-y-1.5">
              <span className="block text-xs font-semibold text-[#563e29]">
                Ideas rápidas de carta (toca una para empezar):
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {quickIdeas.map((idea, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      setMensaje(idea);
                      setError('');
                    }}
                    className="text-left rounded-xl border border-[#c89b3c]/50 bg-[#fffaf0] hover:bg-[#f2e4c4] hover:border-[#9b1c2c]/60 px-2.5 py-1.5 text-[11px] leading-snug text-[#46311f] cursor-pointer transition-colors line-clamp-2"
                  >
                    {idea}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label htmlFor="launch-alias-input" className="block text-xs font-semibold text-[#563e29] mb-1">
                Tu nombre o alias
              </label>
              <input
                id="launch-alias-input"
                type="text"
                maxLength={50}
                value={alias}
                onChange={(e) => setAlias(e.target.value)}
                placeholder="Ej. Lucía M."
                className="w-full rounded-xl bg-[#fffaf0] border border-[#c89b3c]/60 px-3 py-2 text-sm text-[#2d1e12] placeholder:text-[#9c8267] focus:outline-none focus:border-[#9b1c2c]"
              />
            </div>

            <div>
              <label htmlFor="launch-message-input" className="block text-xs font-semibold text-[#563e29] mb-1">
                Tu carta, recuerdo o deseo para esta Navidad
              </label>
              <textarea
                id="launch-message-input"
                rows={3}
                maxLength={320}
                value={mensaje}
                onPaste={() => setPastedCount((c) => c + 1)}
                onChange={(e) => setMensaje(e.target.value)}
                placeholder="Cuéntale a Santa qué deseas o qué te hace feliz en esta época..."
                className="w-full rounded-xl bg-[#fffaf0] border border-[#c89b3c]/60 px-3.5 py-2.5 text-sm text-[#2d1e12] placeholder:text-[#9c8267] focus:outline-none focus:border-[#9b1c2c] resize-none"
              />
              <p className="mt-1 text-[11px] text-[#6e5239] inline-flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-[#0f3832]" strokeWidth={1.75} />
                Si es genuina (50+ pts), recibes carta de respuesta y enciendes la bengala.
              </p>
            </div>

            {/* Playful Holiday Spirit slider (1-10) */}
            <div className="rounded-xl bg-[#fffaf0] border border-[#c89b3c]/40 px-3.5 py-2.5 space-y-1.5">
              <div className="flex items-center justify-between text-xs font-semibold text-[#2d1e12]">
                <label htmlFor="launch-spirit-slider">Espíritu Navideño</label>
                <span className="tabular-nums rounded-full bg-[#9b1c2c] text-[#fffbeb] px-2 py-0.5 text-[11px]">
                  {espiritu} / 10
                </span>
              </div>
              <input
                id="launch-spirit-slider"
                type="range"
                min={1}
                max={10}
                value={espiritu}
                onChange={(e) => setEspiritu(Number(e.target.value))}
                className="w-full accent-[#9b1c2c] cursor-pointer"
              />
            </div>

            {/* Share in live mailbox checkbox */}
            <label className="flex items-center gap-2.5 text-xs text-[#46311f] cursor-pointer select-none">
              <input
                type="checkbox"
                checked={compartir}
                onChange={(e) => setCompartir(e.target.checked)}
                className="w-4 h-4 accent-[#0f3832] rounded cursor-pointer"
              />
              <span>Compartir mi carta y la respuesta en el Buzón en vivo</span>
            </label>

            {error && (
              <div className="rounded-xl bg-[#9b1c2c]/12 border border-[#9b1c2c]/45 px-3 py-2 text-xs font-medium text-[#8b1e2d]">
                {error}
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-[#6e5239] hover:text-[#2d1e12] cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={loading}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#9b1c2c] hover:bg-[#821625] text-[#fffbeb] font-semibold text-sm cursor-pointer disabled:opacity-60 transition-colors shadow-md"
              >
                <Send className="w-4 h-4" strokeWidth={1.75} />
                Enviar carta y lanzar bengala
              </button>
            </div>
          </form>
        )}

        {step === 'reading' && (
          <div className="py-8 flex flex-col items-center text-center gap-4">
            <div className="flex items-center justify-center gap-3">
              <img
                src="/guardians/santa.webp"
                alt="Papá Noel"
                className="w-24 h-24 sm:w-28 sm:h-28 rounded-2xl object-cover object-top border-2 border-[#c89b3c] shadow-xl animate-guardian-hop"
              />
              {guardian.nombre !== 'Papá Noel' && (
                <img
                  src={GUARDIAN_REWARD_IMAGES[guardian.nombre] || '/guardians/sol.webp'}
                  alt={guardian.nombre}
                  className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl object-cover object-top border-2 border-[#0f3832]/60 shadow-lg"
                />
              )}
            </div>

            <div className="inline-flex items-center gap-2 rounded-full bg-[#0f3832] text-[#fbbf24] px-4 py-1.5 text-xs font-semibold">
              <ReadingIcon className="w-4 h-4 animate-pulse" strokeWidth={1.75} />
              <span>{readingMeta.text}</span>
            </div>

            <p className="text-xs text-[#563e29] max-w-xs leading-relaxed">
              Tu deseo está viajando desde <strong>{origin.nombre}</strong> hasta{' '}
              <strong>{eventoActivo.distritoOSede}</strong>...
            </p>
          </div>
        )}

        {step === 'reply' && replyResult?.cartaRespuesta && (
          <div className="space-y-3 pt-1">
            <h2
              id="launch-flare-modal-title"
              className="font-editorial text-xl sm:text-2xl font-bold text-[#2d1e12] pr-8"
            >
              ¡Santa te respondió!
            </h2>
            <LetterReplyCard
              carta={replyResult.cartaRespuesta}
              mensajeOriginal={replyResult.mensaje}
              destino={eventoActivo.titulo}
              sede={eventoActivo.distritoOSede}
              fechaLabel={fechaLabel}
              guardianName={guardian.nombre}
              puntaje={replyResult.puntaje}
              esLegendaria={replyResult.esLegendaria}
              stampCount={stampCount}
              onClose={onClose}
              onOpenMailbox={onOpenMailbox}
            />
          </div>
        )}
      </div>
    </div>
  );
}
