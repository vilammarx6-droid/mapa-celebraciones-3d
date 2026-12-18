import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Database,
  Download,
  Edit3,
  Eye,
  EyeOff,
  FileSpreadsheet,
  Flame,
  Inbox,
  Lock,
  LogOut,
  Pin,
  Plus,
  Save,
  ShieldCheck,
  Star,
  Trash2,
  Type,
  Upload,
  X,
} from 'lucide-react';
import {
  ADMIN_EMAILS,
  auth,
  googleProvider,
  isAuthorizedAdminEmail,
  isFirebaseConfigured,
} from '../lib/firebase';
import { GUARDIANES } from '../data/seedFestividades';
import { resolvePortadaCopy } from '../utils/headline';
import {
  batchUpsertFestividades,
  deleteBengala,
  deleteFestividad,
  saveFestividad,
  savePortadaConfig,
  seedInitialFestividades,
  subscribeBengalas,
  subscribeFestividades,
  subscribePortadaConfig,
  subscribeSugerencias,
  updateSugerenciaEstado,
} from '../services/dataService';

const EMPTY_FORM = {
  id: '',
  titulo: '',
  subtitulo: '',
  descripcionCultural: '',
  distritoOSede: '',
  pais: '',
  categoria: 'Tradición & Cultura',
  guardian: 'Papá Noel',
  fechaISO: '2027-06-21T09:00:00-05:00',
  lat: '',
  lng: '',
  colorArco: '#f59e0b',
  estado: 'proxima',
  fijadaEnPortada: false,
  oculta: false,
};

function isValidCoordPair(latVal, lngVal) {
  const latStr = String(latVal ?? '').trim();
  const lngStr = String(lngVal ?? '').trim();
  if (!latStr || !lngStr) return false;
  const lat = Number(latStr);
  const lng = Number(lngStr);
  if (Number.isNaN(lat) || Number.isNaN(lng)) return false;
  if (lat === 0 && lng === 0) return false;
  return lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180;
}

function normalizeImportedDate(raw) {
  const trimmed = String(raw ?? '').trim();
  if (!trimmed) return { ok: false, value: '' };
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return { ok: true, value: `${trimmed}T10:00:00-05:00` };
  }
  if (/^\d{4}-\d{2}-\d{2}T/.test(trimmed)) {
    const d = new Date(trimmed);
    if (!Number.isNaN(d.getTime())) {
      return { ok: true, value: trimmed };
    }
  }
  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) return { ok: false, value: trimmed };
  const y = parsed.getFullYear();
  const m = String(parsed.getMonth() + 1).padStart(2, '0');
  const day = String(parsed.getDate()).padStart(2, '0');
  return { ok: true, value: `${y}-${m}-${day}T10:00:00-05:00` };
}

function validateImportedRow(row, index) {
  const errors = [];
  const titulo = String(row.titulo || '').trim();
  const subtitulo = String(row.subtitulo || '').trim();
  const descripcionCultural = String(row.descripcionCultural || '').trim();
  const distritoOSede = String(row.distritoOSede || '').trim();
  const pais = String(row.pais || '').trim();
  const categoriaRaw = String(row.categoria || 'Tradición & Cultura').trim();
  const dateNorm = normalizeImportedDate(row.fechaISO);

  const latStr = String(row.lat ?? '').trim();
  const lngStr = String(row.lng ?? '').trim();
  const lat = latStr === '' ? Number.NaN : Number(latStr);
  const lng = lngStr === '' ? Number.NaN : Number(lngStr);

  if (!titulo) errors.push('Falta título');
  if (!distritoOSede) errors.push('Falta sede o ciudad');
  if (!dateNorm.ok) errors.push('Fecha inválida (use YYYY-MM-DD o ISO)');
  if (latStr === '' || Number.isNaN(lat) || lat < -90 || lat > 90) errors.push('Latitud inválida');
  if (lngStr === '' || Number.isNaN(lng) || lng < -180 || lng > 180) errors.push('Longitud inválida');
  if (!Number.isNaN(lat) && !Number.isNaN(lng) && lat === 0 && lng === 0) {
    errors.push('Coordenadas (0, 0) inválidas');
  }

  const categoria = ['Tradición & Cultura', 'Grandes Capitales'].includes(categoriaRaw)
    ? categoriaRaw
    : 'Tradición & Cultura';

  const guardian = GUARDIANES[row.guardian] ? row.guardian : 'Guardián del Sol';
  const colorArco = String(row.colorArco || '#10b981').trim();

  return {
    rowNum: index + 2,
    valid: errors.length === 0,
    errors,
    data: {
      titulo,
      subtitulo,
      descripcionCultural,
      distritoOSede,
      pais,
      categoria,
      guardian,
      fechaISO: dateNorm.value,
      lat,
      lng,
      colorArco,
      estado: String(row.estado || 'proxima').trim() || 'proxima',
      fijadaEnPortada: false,
      oculta: false,
    },
  };
}

export default function AdminPage() {
  const [user, setUser] = useState(null);
  const [serverAuthorized, setServerAuthorized] = useState(false);
  const [authLoading, setAuthLoading] = useState(true);
  const [authError, setAuthError] = useState('');

  const [tab, setTab] = useState('festividades'); // 'festividades' | 'sugerencias' | 'import' | 'bengalas' | 'portada'
  const [festividades, setFestividades] = useState([]);
  const [sugerencias, setSugerencias] = useState([]);
  const [sugLimit, setSugLimit] = useState(25);
  const [bengalas, setBengalas] = useState([]);

  // Editable seasonal headline config
  const [headlineTitulo, setHeadlineTitulo] = useState('');
  const [headlineSubtitulo, setHeadlineSubtitulo] = useState('');

  // Floating centered modal editor
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState('');
  const [approvingSugId, setApprovingSugId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState('');

  // Excel / CSV import state (1,000+ rows in batches of 400)
  const [previewRows, setPreviewRows] = useState([]);
  const [importing, setImporting] = useState(false);
  const [importProgress, setImportProgress] = useState('');

  useEffect(() => {
    if (!isFirebaseConfigured || !auth) {
      setServerAuthorized(false);
      setAuthLoading(false);
      return;
    }
    const unsub = onAuthStateChanged(auth, async (u) => {
      setUser(u);
      if (!u) {
        setServerAuthorized(false);
        setAuthLoading(false);
        return;
      }
      try {
        const idToken = await u.getIdToken();
        const resp = await fetch('/api/verify-admin', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: u.email, idToken }),
        });
        const data = await resp.json();
        setServerAuthorized(Boolean(resp.ok && data.authorized));
      } catch {
        setServerAuthorized(false);
      } finally {
        setAuthLoading(false);
      }
    });
    return () => unsub();
  }, []);

  const isAuthorized = Boolean(
    isFirebaseConfigured && user && serverAuthorized && isAuthorizedAdminEmail(user.email)
  );

  useEffect(() => {
    if (!isAuthorized) return;
    const unsubF = subscribeFestividades(setFestividades);
    const unsubB = subscribeBengalas(setBengalas);
    const unsubP = subscribePortadaConfig((cfg) => {
      setHeadlineTitulo(cfg?.tituloPersonalizado || '');
      setHeadlineSubtitulo(cfg?.subtituloPersonalizado || '');
    });
    return () => {
      unsubF();
      unsubB();
      unsubP();
    };
  }, [isAuthorized]);

  useEffect(() => {
    if (!isAuthorized) return;
    const unsubS = subscribeSugerencias(setSugerencias, sugLimit);
    return () => unsubS();
  }, [isAuthorized, sugLimit]);

  useEffect(() => {
    if (!modalOpen) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape' && !saving) setModalOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [modalOpen, saving]);

  const handleGoogleSignIn = async () => {
    setAuthError('');
    try {
      const res = await signInWithPopup(auth, googleProvider);
      if (!isAuthorizedAdminEmail(res.user.email)) {
        setAuthError('Acceso restringido únicamente para administradores');
        await signOut(auth);
      }
    } catch (err) {
      setAuthError(err.message || 'No se pudo iniciar sesión con Google');
    }
  };

  const openNewModal = () => {
    setApprovingSugId(null);
    setFormError('');
    setForm(EMPTY_FORM);
    setModalOpen(true);
  };

  const openEditModal = (fest) => {
    setApprovingSugId(null);
    setFormError('');
    setForm({
      ...EMPTY_FORM,
      ...fest,
    });
    setModalOpen(true);
  };

  const openApproveSuggestionModal = (sug) => {
    if (saving) return;
    setApprovingSugId(sug.id);
    setFormError('');
    const hasCoords = isValidCoordPair(sug.lat, sug.lng);
    setForm({
      ...EMPTY_FORM,
      id: '',
      titulo: sug.nombre || '',
      subtitulo: sug.motivo || '',
      descripcionCultural: sug.motivo || '',
      distritoOSede: sug.ciudadPais || '',
      fechaISO: sug.fecha ? `${String(sug.fecha).slice(0, 10)}T10:00:00-05:00` : '2027-06-21T10:00:00-05:00',
      lat: hasCoords ? sug.lat : '',
      lng: hasCoords ? sug.lng : '',
      categoria: 'Tradición & Cultura',
      guardian: 'Guardián del Sol',
    });
    setModalOpen(true);
  };

  const handleSaveFestividad = async (e) => {
    e.preventDefault();
    if (saving) return;
    setFormError('');
    if (!isValidCoordPair(form.lat, form.lng)) {
      setFormError(
        'Ingresa coordenadas válidas (latitud entre -90 y 90, longitud entre -180 y 180, distintas de 0,0) antes de publicar'
      );
      return;
    }
    setSaving(true);
    setNotice('');
    try {
      await saveFestividad(form);
      if (approvingSugId) {
        await updateSugerenciaEstado(approvingSugId, 'aprobada');
      }
      setModalOpen(false);
      setApprovingSugId(null);
      setForm(EMPTY_FORM);
      setNotice('Cambios guardados en vivo');
    } catch (err) {
      setNotice(`Error al guardar: ${err.message}`);
    } finally {
      setSaving(false);
    }
  };

  const handleSavePortada = async (e) => {
    e.preventDefault();
    setSaving(true);
    setNotice('');
    try {
      await savePortadaConfig({
        tituloPersonalizado: headlineTitulo,
        subtituloPersonalizado: headlineSubtitulo,
      });
      setNotice('Título y subtítulo de portada actualizados en vivo');
    } catch (err) {
      setNotice(`Error al guardar portada: ${err.message}`);
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteFestividad = async (fest) => {
    if (!window.confirm(`¿Eliminar permanentemente «${fest.titulo}» (${fest.distritoOSede})?`)) {
      return;
    }
    setNotice('');
    try {
      await deleteFestividad(fest.id);
      setNotice(`Festividad «${fest.titulo}» eliminada definitivamente`);
    } catch (err) {
      setNotice(`Error al eliminar festividad: ${err.message}`);
    }
  };

  const handleDiscardSugerencia = async (sug) => {
    if (!window.confirm(`¿Descartar la sugerencia «${sug.nombre}»?`)) {
      return;
    }
    try {
      await updateSugerenciaEstado(sug.id, 'descartada');
      setNotice(`Sugerencia «${sug.nombre}» marcada como descartada`);
    } catch (err) {
      setNotice(`Error al descartar: ${err.message}`);
    }
  };

  const handleDeleteBengala = async (b) => {
    if (!window.confirm(`¿Eliminar la bengala de ${b.alias} («${String(b.mensaje || '').slice(0, 50)}»)?`)) {
      return;
    }
    setNotice('');
    try {
      const res = await deleteBengala(b.id);
      setNotice(
        res?.subtractedPoints
          ? `Bengala eliminada (-${res.subtractedPoints} pts descontados de la sede)`
          : 'Bengala eliminada definitivamente'
      );
    } catch (err) {
      setNotice(`Error al eliminar bengala: ${err.message}`);
    }
  };

  const handleSeedInitial = async () => {
    setSaving(true);
    setNotice('');
    try {
      const res = await seedInitialFestividades();
      setNotice(
        `Semilla cargada: ${res.inserted} festividades nuevas (${res.skipped} ya existían)`
      );
    } catch (err) {
      setNotice(`Error al cargar semilla: ${err.message}`);
    } finally {
      setSaving(false);
    }
  };

  const handleDownloadTemplate = async () => {
    const XLSX = await import('xlsx');
    const sampleRows = [
      {
        titulo: 'Festival Cultural de Ejemplo',
        subtitulo: 'Celebración tradicional sincronizada en vivo',
        descripcionCultural: 'Música de arpas, danzas locales y encuentro en la plaza mayor',
        distritoOSede: 'Cusco, Perú',
        pais: 'Perú',
        categoria: 'Tradición & Cultura',
        guardian: 'Guardián del Sol',
        fechaISO: '2027-08-15',
        lat: -13.5319,
        lng: -71.9675,
        colorArco: '#f59e0b',
        estado: 'proxima',
      },
    ];
    const sheet = XLSX.utils.json_to_sheet(sampleRows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, sheet, 'Festividades');
    XLSX.writeFile(wb, 'plantilla_celebraciones_1000.xlsx');
  };

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setNotice('');
    setImportProgress('');
    try {
      const XLSX = await import('xlsx');
      const buffer = await file.arrayBuffer();
      const isCsv = file.name.toLowerCase().endsWith('.csv');
      const workbook = isCsv
        ? XLSX.read(new TextDecoder('utf-8').decode(buffer), {
            type: 'string',
            codepage: 65001,
          })
        : XLSX.read(buffer, { type: 'array', codepage: 65001 });
      const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
      const rows = XLSX.utils.sheet_to_json(firstSheet, { defval: '' });
      setPreviewRows(rows.map((r, i) => validateImportedRow(r, i)));
    } catch (err) {
      setNotice(`Error al leer archivo Excel o CSV: ${err.message}`);
    }
  };

  const handleCommitImport = async () => {
    const validItems = previewRows.filter((r) => r.valid).map((r) => r.data);
    if (!validItems.length) return;
    setImporting(true);
    setNotice('');
    setImportProgress('Preparando lotes de 400 registros...');
    try {
      const res = await batchUpsertFestividades(validItems, (prog) => {
        setImportProgress(
          `Subiendo lote ${prog.chunkIndex} de ${prog.totalChunks} (${prog.written}/${prog.total})`
        );
      });
      setNotice(
        `Carga completada: ${res.inserted} guardadas en ${res.batches || 1} lote(s), ${res.skipped} duplicadas omitidas`
      );
      setPreviewRows([]);
      setImportProgress('');
    } catch (err) {
      setNotice(`Error en carga masiva: ${err.message}`);
    } finally {
      setImporting(false);
    }
  };

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center text-[#b6d1c6] text-sm">
        Verificando acceso de administrador
      </div>
    );
  }

  if (!isAuthorized) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <div className="surface-raised w-full max-w-md rounded-2xl p-6 text-center">
          <div className="w-12 h-12 mx-auto rounded-xl bg-[#ea580c]/15 border border-[#ea580c]/40 flex items-center justify-center">
            <Lock className="w-5 h-5 text-[#ea580c]" strokeWidth={1.5} />
          </div>
          <h1 className="font-editorial text-2xl font-medium text-[#f2f7f4] mt-4">
            Acceso restringido para administradores
          </h1>
          <p className="text-xs text-[#b6d1c6] mt-2 leading-relaxed">
            Inicia sesión con tu correo autorizado ({ADMIN_EMAILS.join(', ')}) para administrar
            el mapa mundial de celebraciones.
          </p>

          {authError && (
            <div className="mt-4 rounded-lg bg-[#ea580c]/15 border border-[#ea580c]/40 p-3 text-xs text-[#f2f7f4]">
              {authError}
            </div>
          )}

          <button
            type="button"
            disabled={!isFirebaseConfigured}
            onClick={handleGoogleSignIn}
            className="btn-primary mt-5 w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg font-medium text-sm cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
          >
            <ShieldCheck className="w-4 h-4" strokeWidth={1.5} />
            {isFirebaseConfigured
              ? 'Iniciar sesión como administrador'
              : 'Firebase Auth no configurado'}
          </button>

          <Link
            to="/"
            className="mt-4 inline-flex items-center gap-1.5 text-xs text-[#b6d1c6] hover:text-[#f2f7f4]"
          >
            <ArrowLeft className="w-4 h-4" strokeWidth={1.5} />
            Volver al mapa mundial
          </Link>
        </div>
      </div>
    );
  }

  const pendingSuggestions = sugerencias.filter(
    (s) => s.estado !== 'aprobada' && s.estado !== 'descartada'
  );
  const defaultPortada = resolvePortadaCopy(null);

  return (
    <div className="min-h-screen px-4 py-6 text-[#f2f7f4]">
      <div className="max-w-7xl mx-auto space-y-4">
        {/* Header */}
        <header className="surface-hud rounded-2xl px-5 py-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link
              to="/"
              className="btn-secondary p-2 rounded-lg text-[#b6d1c6] hover:text-[#f2f7f4]"
              title="Volver al mapa mundial"
              aria-label="Volver al mapa mundial"
            >
              <ArrowLeft className="w-4 h-4" strokeWidth={1.5} />
            </Link>
            <div>
              <h1 className="font-editorial text-xl font-medium text-[#f2f7f4]">
                Centro de control del mapa mundial
              </h1>
              <p className="text-xs text-[#b6d1c6]">
                Cloud Firestore activo · {user?.email}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={openNewModal}
              className="btn-primary inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-medium cursor-pointer"
            >
              <Plus className="w-4 h-4" strokeWidth={1.5} />
              Nueva festividad
            </button>
            {festividades.length === 0 && (
              <button
                type="button"
                onClick={handleSeedInitial}
                disabled={saving}
                className="btn-secondary inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium cursor-pointer"
              >
                <Database className="w-4 h-4 text-[#7ea597]" strokeWidth={1.5} />
                Cargar semilla
              </button>
            )}
            {isFirebaseConfigured && user && (
              <button
                type="button"
                onClick={() => signOut(auth)}
                className="btn-secondary inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs text-[#b6d1c6] cursor-pointer"
              >
                <LogOut className="w-4 h-4 text-[#7ea597]" strokeWidth={1.5} />
                Salir
              </button>
            )}
          </div>
        </header>

        {notice && (
          <div className="surface-raised rounded-xl px-4 py-3 text-xs text-[#f2f7f4] flex items-center justify-between">
            <span className="inline-flex items-center gap-2 font-medium">
              <CheckCircle2 className="w-4 h-4 text-[#34d399]" strokeWidth={1.5} />
              {notice}
            </span>
            <button
              type="button"
              onClick={() => setNotice('')}
              className="text-[#b6d1c6] hover:text-[#f2f7f4] cursor-pointer"
            >
              Cerrar
            </button>
          </div>
        )}

        {/* Navigation Tabs */}
        <div className="flex flex-wrap items-center gap-2">
          {[
            { id: 'festividades', label: `Festividades (${festividades.length})`, Icon: Star },
            { id: 'sugerencias', label: `Sugerencias (${pendingSuggestions.length})`, Icon: Inbox },
            { id: 'import', label: 'Importar Excel o CSV', Icon: FileSpreadsheet },
            { id: 'bengalas', label: `Bengalas en vivo (${bengalas.length})`, Icon: Flame },
            { id: 'portada', label: 'Pregunta de portada', Icon: Type },
          ].map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`px-4 py-2 rounded-lg text-xs font-medium inline-flex items-center gap-2 cursor-pointer transition-colors border ${
                tab === id
                  ? 'bg-[#17483a] border-[#f59e0b]/50 text-[#f2f7f4]'
                  : 'surface-hud text-[#b6d1c6] hover:text-[#f2f7f4]'
              }`}
            >
              <Icon className="w-4 h-4 text-[#7ea597]" strokeWidth={1.5} />
              {label}
            </button>
          ))}
        </div>

        {/* TAB 1: FESTIVIDADES TABLE */}
        {tab === 'festividades' && (
          <div className="surface-hud rounded-2xl p-4 overflow-x-auto hud-scrollbar">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#f2f7f4]/10 text-[#b6d1c6]">
                  <th className="py-2 pr-3 font-medium">Festividad y sede</th>
                  <th className="py-2 pr-3 font-medium">Guardián</th>
                  <th className="py-2 pr-3 font-medium">Fecha</th>
                  <th className="py-2 pr-3 font-medium">Coordenadas</th>
                  <th className="py-2 text-right font-medium">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f2f7f4]/10">
                {festividades.map((f) => (
                  <tr key={f.id} className={f.oculta ? 'opacity-50' : ''}>
                    <td className="py-2.5 pr-3">
                      <div className="flex items-center gap-2">
                        <span
                          className="w-2 h-2 rounded-full shrink-0"
                          style={{ backgroundColor: f.colorArco || '#10b981' }}
                        />
                        <span className="font-medium text-[#f2f7f4]">{f.titulo}</span>
                        {f.fijadaEnPortada && (
                          <span className="text-[11px] px-2 py-0.5 rounded bg-[#f59e0b]/20 text-[#f59e0b]">
                            Portada
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-[#7ea597] mt-0.5">
                        {f.distritoOSede}
                        {f.pais ? ` · ${f.pais}` : ''} · {f.categoria}
                      </p>
                    </td>
                    <td className="py-2.5 pr-3 text-[#b6d1c6] whitespace-nowrap">
                      {f.guardian || 'Auto'}
                    </td>
                    <td className="py-2.5 pr-3 tabular-nums text-[11px] text-[#d9f2ec] whitespace-nowrap">
                      {String(f.fechaISO).slice(0, 10)}
                    </td>
                    <td className="py-2.5 pr-3 tabular-nums text-[11px] text-[#99cfc4] whitespace-nowrap">
                      {Number(f.lat).toFixed(2)}, {Number(f.lng).toFixed(2)}
                    </td>
                    <td className="py-2.5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEditModal(f)}
                          className="p-1.5 rounded-lg hover:bg-[#17483a] text-[#b6d1c6] cursor-pointer"
                          title="Editar"
                          aria-label={`Editar ${f.titulo}`}
                        >
                          <Edit3 className="w-4 h-4" strokeWidth={1.5} />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            saveFestividad({ ...f, fijadaEnPortada: !f.fijadaEnPortada })
                          }
                          className={`p-1.5 rounded-lg hover:bg-[#17483a] cursor-pointer ${
                            f.fijadaEnPortada ? 'text-[#f59e0b]' : 'text-[#7ea597]'
                          }`}
                          title="Fijar en portada"
                          aria-label={`Fijar ${f.titulo} en portada`}
                        >
                          <Pin className="w-4 h-4" strokeWidth={1.5} />
                        </button>
                        <button
                          type="button"
                          onClick={() => saveFestividad({ ...f, oculta: !f.oculta })}
                          className="p-1.5 rounded-lg hover:bg-[#17483a] text-[#b6d1c6] cursor-pointer"
                          title={f.oculta ? 'Mostrar' : 'Ocultar'}
                          aria-label={f.oculta ? `Mostrar ${f.titulo}` : `Ocultar ${f.titulo}`}
                        >
                          {f.oculta ? (
                            <EyeOff className="w-4 h-4 text-[#ea580c]" strokeWidth={1.5} />
                          ) : (
                            <Eye className="w-4 h-4" strokeWidth={1.5} />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteFestividad(f)}
                          className="p-1.5 rounded-lg hover:bg-[#ea580c]/20 text-[#ea580c] cursor-pointer"
                          title="Eliminar"
                          aria-label={`Eliminar ${f.titulo}`}
                        >
                          <Trash2 className="w-4 h-4" strokeWidth={1.5} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* TAB 2: SUGERENCIAS DE USUARIOS */}
        {tab === 'sugerencias' && (
          <div className="surface-hud rounded-2xl p-4 space-y-3">
            {pendingSuggestions.length === 0 ? (
              <p className="text-xs text-[#b6d1c6] py-6 text-center">
                No hay sugerencias pendientes por revisar.
              </p>
            ) : (
              pendingSuggestions.map((s) => (
                <div
                  key={s.id}
                  className="rounded-xl bg-[#07231c]/75 border border-[#f2f7f4]/10 p-4 flex flex-wrap items-start justify-between gap-3"
                >
                  <div className="space-y-1 max-w-2xl">
                    <p className="text-sm font-medium text-[#f2f7f4]">{s.nombre}</p>
                    <p className="text-xs text-[#f59e0b]">
                      {s.ciudadPais} · Fecha: {s.fecha} · Por: {s.alias}
                    </p>
                    <p className="text-xs text-[#b6d1c6]">{s.motivo}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => openApproveSuggestionModal(s)}
                      className="btn-primary px-3.5 py-2 rounded-lg font-medium text-xs cursor-pointer disabled:opacity-50"
                    >
                      Aprobar y publicar
                    </button>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => handleDiscardSugerencia(s)}
                      className="btn-secondary px-3 py-2 rounded-lg text-[#f2f7f4] text-xs font-medium cursor-pointer disabled:opacity-50"
                    >
                      Descartar
                    </button>
                  </div>
                </div>
              ))
            )}
            {sugerencias.length >= sugLimit && (
              <div className="pt-2 text-center">
                <button
                  type="button"
                  onClick={() => setSugLimit((n) => n + 25)}
                  className="btn-secondary px-4 py-2 rounded-lg text-xs font-medium cursor-pointer"
                >
                  Cargar más sugerencias
                </button>
              </div>
            )}
          </div>
        )}

        {/* TAB 3: BULK EXCEL / CSV IMPORT (Supports 1,000+ rows in chunks of 400) */}
        {tab === 'import' && (
          <div className="surface-hud rounded-2xl p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-medium text-[#f2f7f4]">
                  Carga masiva desde Excel (.xlsx) o CSV (hasta 1,000+ filas)
                </h2>
                <p className="text-xs text-[#b6d1c6] mt-1">
                  Valida fechas, país, descripción cultural y coordenadas, y escribe en lotes de
                  400 documentos para evitar límites de Firestore.
                </p>
              </div>
              <button
                type="button"
                onClick={handleDownloadTemplate}
                className="btn-secondary inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-medium cursor-pointer"
              >
                <Download className="w-4 h-4 text-[#7ea597]" strokeWidth={1.5} />
                Descargar plantilla Excel
              </button>
            </div>

            <label className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-[#f2f7f4]/20 bg-[#07231c]/60 p-8 hover:border-[#f59e0b]/45 transition-colors cursor-pointer">
              <Upload className="w-6 h-6 text-[#b6d1c6]" strokeWidth={1.5} />
              <span className="text-sm font-medium text-[#f2f7f4]">
                Selecciona un archivo .xlsx o .csv
              </span>
              <input
                type="file"
                accept=".xlsx,.xls,.csv"
                onChange={handleFileUpload}
                className="hidden"
              />
            </label>

            {previewRows.length > 0 && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs text-[#b6d1c6] tabular-nums">
                    <span className="font-medium text-[#34d399]">
                      {previewRows.filter((r) => r.valid).length} válidas
                    </span>{' '}
                    ·{' '}
                    <span className="font-medium text-[#ea580c]">
                      {previewRows.filter((r) => !r.valid).length} con error
                    </span>
                    {importProgress ? ` · ${importProgress}` : ''}
                  </p>
                  <button
                    type="button"
                    disabled={importing || !previewRows.some((r) => r.valid)}
                    onClick={handleCommitImport}
                    className="btn-primary inline-flex items-center gap-2 px-5 py-2 rounded-lg font-medium text-xs cursor-pointer disabled:opacity-50"
                  >
                    <Database className="w-4 h-4" strokeWidth={1.5} />
                    {importing ? 'Subiendo por lotes de 400...' : 'Guardar filas válidas en Firestore'}
                  </button>
                </div>

                <div className="overflow-x-auto max-h-[420px] hud-scrollbar rounded-xl border border-[#f2f7f4]/10">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[#07231c]/90 text-[#b6d1c6] sticky top-0">
                      <tr>
                        <th className="p-2.5 font-medium">Fila</th>
                        <th className="p-2.5 font-medium">Estado</th>
                        <th className="p-2.5 font-medium">Título</th>
                        <th className="p-2.5 font-medium">Sede y país</th>
                        <th className="p-2.5 font-medium">Coordenadas</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#f2f7f4]/10">
                      {previewRows.slice(0, 200).map((r) => (
                        <tr key={r.rowNum}>
                          <td className="p-2.5 tabular-nums">#{r.rowNum}</td>
                          <td className="p-2.5">
                            {r.valid ? (
                              <span className="text-[#34d399] inline-flex items-center gap-1">
                                <CheckCircle2 className="w-3.5 h-3.5" strokeWidth={1.5} /> OK
                              </span>
                            ) : (
                              <span className="text-[#ea580c] inline-flex items-center gap-1">
                                <AlertTriangle className="w-3.5 h-3.5" strokeWidth={1.5} /> {r.errors.join(', ')}
                              </span>
                            )}
                          </td>
                          <td className="p-2.5">{r.data.titulo || '—'}</td>
                          <td className="p-2.5 text-[#d9f2ec]">
                            {r.data.distritoOSede || '—'}
                            {r.data.pais ? ` · ${r.data.pais}` : ''}
                          </td>
                          <td className="p-2.5 tabular-nums">
                            {Number.isNaN(r.data.lat) ? '—' : r.data.lat},{' '}
                            {Number.isNaN(r.data.lng) ? '—' : r.data.lng}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {previewRows.length > 200 && (
                    <p className="p-3 text-center text-xs text-[#7ea597] border-t border-[#f2f7f4]/10">
                      Vista previa limitada a las primeras 200 filas (se subirán todas las{' '}
                      {previewRows.filter((r) => r.valid).length} filas válidas)
                    </p>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 4: BENGALAS MODERATION */}
        {tab === 'bengalas' && (
          <div className="surface-hud rounded-2xl p-4 space-y-2.5">
            {bengalas.map((b) => (
              <div
                key={b.id}
                className="rounded-xl bg-[#07231c]/75 border border-[#f2f7f4]/10 p-3.5 flex flex-wrap items-start justify-between gap-3"
              >
                <div className="space-y-1 max-w-2xl">
                  <p className="text-xs font-medium text-[#f2f7f4]">
                    {b.alias}{' '}
                    <span className="text-[#7ea597] font-normal">({b.origenCiudad})</span> hacia{' '}
                    <span className="text-[#f59e0b]">{b.destinoFiesta}</span>
                  </p>
                  <p className="text-xs text-[#b6d1c6]">«{b.mensaje}»</p>
                </div>
                <button
                  type="button"
                  onClick={() => handleDeleteBengala(b)}
                  className="p-2 rounded-lg hover:bg-[#ea580c]/20 text-[#ea580c] cursor-pointer"
                  title="Eliminar bengala"
                  aria-label={`Eliminar bengala de ${b.alias}`}
                >
                  <Trash2 className="w-4 h-4" strokeWidth={1.5} />
                </button>
              </div>
            ))}
          </div>
        )}

        {/* TAB 5: EDITABLE PORTADA HEADLINE */}
        {tab === 'portada' && (
          <form onSubmit={handleSavePortada} className="surface-hud rounded-2xl p-6 max-w-2xl space-y-4">
            <div>
              <h2 className="text-base font-medium text-[#f2f7f4]">
                Pregunta de bienvenida en portada
              </h2>
              <p className="text-xs text-[#b6d1c6] mt-1">
                Si dejas los campos vacíos se usa automáticamente la pregunta según la fecha
                (Navidad, Año Nuevo o celebraciones del mundo).
              </p>
            </div>

            <div>
              <label htmlFor="portada-titulo" className="block text-xs text-[#b6d1c6] mb-1">
                Pregunta principal (automática actual: {defaultPortada.defaultTitulo})
              </label>
              <input
                id="portada-titulo"
                maxLength={140}
                value={headlineTitulo}
                onChange={(e) => setHeadlineTitulo(e.target.value)}
                placeholder={defaultPortada.defaultTitulo}
                className="w-full rounded-lg bg-[#07231c] border border-[#f2f7f4]/14 px-3 py-2 text-sm text-[#f2f7f4] placeholder:text-[#7ea597]"
              />
            </div>

            <div>
              <label htmlFor="portada-subtitulo" className="block text-xs text-[#b6d1c6] mb-1">
                Subtítulo de ayuda
              </label>
              <textarea
                id="portada-subtitulo"
                rows={2}
                maxLength={220}
                value={headlineSubtitulo}
                onChange={(e) => setHeadlineSubtitulo(e.target.value)}
                placeholder={defaultPortada.defaultSubtitulo}
                className="w-full rounded-lg bg-[#07231c] border border-[#f2f7f4]/14 px-3 py-2 text-xs text-[#f2f7f4] placeholder:text-[#7ea597] resize-none"
              />
            </div>

            <div className="flex flex-wrap gap-2 justify-end">
              <button
                type="button"
                onClick={() => {
                  setHeadlineTitulo('');
                  setHeadlineSubtitulo('');
                }}
                className="btn-secondary px-4 py-2 rounded-lg text-xs font-medium cursor-pointer"
              >
                Restaurar automático por fecha
              </button>
              <button
                type="submit"
                disabled={saving}
                className="btn-primary inline-flex items-center gap-2 px-5 py-2 rounded-lg font-medium text-xs cursor-pointer disabled:opacity-60"
              >
                <Save className="w-4 h-4" strokeWidth={1.5} />
                {saving ? 'Guardando' : 'Guardar portada'}
              </button>
            </div>
          </form>
        )}
      </div>

      {/* CENTERED FLOATING MODAL FOR EDIT / CREATE / APPROVE */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[#041410]/85 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="admin-fest-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget && !saving) setModalOpen(false);
          }}
        >
          <div className="surface-raised w-full max-w-lg rounded-2xl flex flex-col max-h-[90dvh] overflow-hidden">
            <div className="px-5 py-4 border-b border-[#f2f7f4]/10 flex items-center justify-between">
              <h2
                id="admin-fest-modal-title"
                className="font-editorial text-lg font-medium text-[#f2f7f4]"
              >
                {approvingSugId
                  ? 'Confirmar y publicar sugerencia'
                  : form.id
                    ? 'Editar festividad'
                    : 'Nueva festividad'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-lg text-[#b6d1c6] hover:text-[#f2f7f4] cursor-pointer"
                aria-label="Cerrar modal de festividad"
              >
                <X className="w-4 h-4" strokeWidth={1.5} />
              </button>
            </div>

            <form
              id="festividad-modal-form"
              onSubmit={handleSaveFestividad}
              className="p-5 space-y-3 overflow-y-auto hud-scrollbar"
            >
              {formError && (
                <div className="rounded-lg bg-[#ea580c]/15 border border-[#ea580c]/40 px-3 py-2 text-xs text-[#f2f7f4]">
                  {formError}
                </div>
              )}

              <div>
                <label htmlFor="admin-titulo" className="block text-xs text-[#b6d1c6] mb-1">
                  Título
                </label>
                <input
                  id="admin-titulo"
                  required
                  value={form.titulo}
                  onChange={(e) => setForm({ ...form, titulo: e.target.value })}
                  className="w-full rounded-lg bg-[#07231c] border border-[#f2f7f4]/14 px-3 py-2 text-xs text-[#f2f7f4]"
                />
              </div>

              <div>
                <label htmlFor="admin-subtitulo" className="block text-xs text-[#b6d1c6] mb-1">
                  Subtítulo corto
                </label>
                <input
                  id="admin-subtitulo"
                  value={form.subtitulo}
                  onChange={(e) => setForm({ ...form, subtitulo: e.target.value })}
                  className="w-full rounded-lg bg-[#07231c] border border-[#f2f7f4]/14 px-3 py-2 text-xs text-[#f2f7f4]"
                />
              </div>

              <div>
                <label htmlFor="admin-desc-cultural" className="block text-xs text-[#b6d1c6] mb-1">
                  Reseña cultural (Viaje sorpresa)
                </label>
                <textarea
                  id="admin-desc-cultural"
                  rows={2}
                  value={form.descripcionCultural || ''}
                  onChange={(e) => setForm({ ...form, descripcionCultural: e.target.value })}
                  placeholder="Describe brevemente la costumbre de ese lugar"
                  className="w-full rounded-lg bg-[#07231c] border border-[#f2f7f4]/14 px-3 py-2 text-xs text-[#f2f7f4] resize-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="admin-sede" className="block text-xs text-[#b6d1c6] mb-1">
                    Ciudad o sede
                  </label>
                  <input
                    id="admin-sede"
                    required
                    value={form.distritoOSede}
                    onChange={(e) => setForm({ ...form, distritoOSede: e.target.value })}
                    className="w-full rounded-lg bg-[#07231c] border border-[#f2f7f4]/14 px-3 py-2 text-xs text-[#f2f7f4]"
                  />
                </div>
                <div>
                  <label htmlFor="admin-pais" className="block text-xs text-[#b6d1c6] mb-1">
                    País
                  </label>
                  <input
                    id="admin-pais"
                    value={form.pais || ''}
                    onChange={(e) => setForm({ ...form, pais: e.target.value })}
                    placeholder="Ej. Perú"
                    className="w-full rounded-lg bg-[#07231c] border border-[#f2f7f4]/14 px-3 py-2 text-xs text-[#f2f7f4]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="admin-categoria" className="block text-xs text-[#b6d1c6] mb-1">
                    Categoría
                  </label>
                  <select
                    id="admin-categoria"
                    value={form.categoria}
                    onChange={(e) => setForm({ ...form, categoria: e.target.value })}
                    className="w-full rounded-lg bg-[#07231c] border border-[#f2f7f4]/14 px-3 py-2 text-xs text-[#f2f7f4]"
                  >
                    <option value="Tradición & Cultura">Tradición y cultura</option>
                    <option value="Grandes Capitales">Grandes capitales</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="admin-guardian" className="block text-xs text-[#b6d1c6] mb-1">
                    Guardián dominante
                  </label>
                  <select
                    id="admin-guardian"
                    value={form.guardian}
                    onChange={(e) => setForm({ ...form, guardian: e.target.value })}
                    className="w-full rounded-lg bg-[#07231c] border border-[#f2f7f4]/14 px-3 py-2 text-xs text-[#f2f7f4]"
                  >
                    {Object.keys(GUARDIANES).map((g) => (
                      <option key={g} value={g}>
                        {g}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="admin-fecha" className="block text-xs text-[#d9f2ec] mb-1">
                  Fecha / Hora ISO
                </label>
                <input
                  id="admin-fecha"
                  required
                  value={form.fechaISO}
                  onChange={(e) => setForm({ ...form, fechaISO: e.target.value })}
                  className="w-full rounded-xl bg-[#0b253a] border border-[#fbbf24]/25 px-3 py-2 text-xs tabular-nums text-[#fffbeb]"
                />
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label htmlFor="admin-lat" className="block text-xs text-[#d9f2ec] mb-1">
                    Latitud
                  </label>
                  <input
                    id="admin-lat"
                    type="number"
                    step="any"
                    required
                    placeholder="-13.5319"
                    value={form.lat}
                    onChange={(e) => setForm({ ...form, lat: e.target.value })}
                    className="w-full rounded-xl bg-[#0b253a] border border-[#fbbf24]/25 px-2.5 py-2 text-xs tabular-nums text-[#fffbeb]"
                  />
                </div>
                <div>
                  <label htmlFor="admin-lng" className="block text-xs text-[#d9f2ec] mb-1">
                    Longitud
                  </label>
                  <input
                    id="admin-lng"
                    type="number"
                    step="any"
                    required
                    placeholder="-71.9675"
                    value={form.lng}
                    onChange={(e) => setForm({ ...form, lng: e.target.value })}
                    className="w-full rounded-xl bg-[#0b253a] border border-[#fbbf24]/25 px-2.5 py-2 text-xs tabular-nums text-[#fffbeb]"
                  />
                </div>
                <div>
                  <label htmlFor="admin-color" className="block text-xs text-[#b6d1c6] mb-1">
                    Color arco
                  </label>
                  <input
                    id="admin-color"
                    type="color"
                    value={form.colorArco}
                    onChange={(e) => setForm({ ...form, colorArco: e.target.value })}
                    className="w-full h-[34px] rounded-lg bg-[#07231c] border border-[#f2f7f4]/14 p-1 cursor-pointer"
                  />
                </div>
              </div>

              <label
                htmlFor="admin-fijada"
                className="inline-flex items-center gap-2 text-xs pt-1 cursor-pointer text-[#b6d1c6]"
              >
                <input
                  id="admin-fijada"
                  type="checkbox"
                  checked={form.fijadaEnPortada}
                  onChange={(e) => setForm({ ...form, fijadaEnPortada: e.target.checked })}
                  className="accent-[#f59e0b]"
                />
                Fijar como festividad inicial en portada
              </label>
            </form>

            <div className="px-5 py-3.5 border-t border-[#f2f7f4]/10 bg-[#07231c]/95 flex flex-col sm:flex-row gap-2 justify-end">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="btn-secondary px-4 py-2 rounded-lg text-xs font-medium cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                form="festividad-modal-form"
                disabled={saving}
                className="btn-primary inline-flex items-center justify-center gap-2 px-5 py-2 rounded-lg font-medium text-xs cursor-pointer disabled:opacity-60"
              >
                <Save className="w-4 h-4" strokeWidth={1.5} />
                {saving ? 'Guardando' : 'Guardar y confirmar cambios'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
