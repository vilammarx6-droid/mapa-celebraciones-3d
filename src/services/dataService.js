import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import {
  db,
  ensureAnonymousAuth,
  getAdminBearerToken,
  getAuthBearerToken,
  isFirebaseConfigured,
} from '../lib/firebase';
import { SEED_FESTIVIDADES } from '../data/seedFestividades';

function requireFirestore() {
  if (!isFirebaseConfigured || !db) {
    throw new Error(
      'Cloud Firestore no está configurado en este entorno (faltan variables VITE_FIREBASE_*).'
    );
  }
  return db;
}

export function sortFestividades(list) {
  return [...list].sort(
    (a, b) => new Date(a.fechaISO).getTime() - new Date(b.fechaISO).getTime()
  );
}

// === FESTIVIDADES (Real Cloud Firestore onSnapshot) ===
export function subscribeFestividades(callback) {
  if (!isFirebaseConfigured || !db) {
    callback(
      sortFestividades(SEED_FESTIVIDADES.map((f) => ({ energiaTotal: 0, totalBengalas: 0, ...f })))
    );
    return () => {};
  }

  return onSnapshot(
    collection(db, 'festividades'),
    (snap) => {
      if (snap.empty) {
        callback(
          sortFestividades(
            SEED_FESTIVIDADES.map((f) => ({ energiaTotal: 0, totalBengalas: 0, ...f }))
          )
        );
        return;
      }
      callback(
        sortFestividades(
          snap.docs.map((d) => ({
            energiaTotal: 0,
            totalBengalas: 0,
            id: d.id,
            ...d.data(),
          }))
        )
      );
    },
    (err) => {
      console.error('Error leyendo festividades en Firestore:', err);
      callback(
        sortFestividades(SEED_FESTIVIDADES.map((f) => ({ energiaTotal: 0, totalBengalas: 0, ...f })))
      );
    }
  );
}

// === PORTADA CONFIG (Editable seasonal question & subtitle from /admin) ===
export function subscribePortadaConfig(callback) {
  if (!isFirebaseConfigured || !db) {
    callback(null);
    return () => {};
  }

  return onSnapshot(
    doc(db, 'config', 'portada'),
    (snap) => {
      callback(snap.exists() ? snap.data() : null);
    },
    () => callback(null)
  );
}

export async function savePortadaConfig(config) {
  const firestore = requireFirestore();
  const payload = {
    tituloPersonalizado: String(config?.tituloPersonalizado || '').trim(),
    subtituloPersonalizado: String(config?.subtituloPersonalizado || '').trim(),
    updatedAtMs: Date.now(),
  };
  await setDoc(doc(firestore, 'config', 'portada'), payload, { merge: true });
  return payload;
}

// Admin-only writes (protected by firestore.rules isAdmin())
export async function saveFestividad(festividad) {
  const firestore = requireFirestore();
  const id =
    festividad.id ||
    `fest-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const payload = {
    ...festividad,
    id,
    lat: Number(festividad.lat),
    lng: Number(festividad.lng),
    energiaTotal: Number(festividad.energiaTotal || 0),
    totalBengalas: Number(festividad.totalBengalas || 0),
    fijadaEnPortada: Boolean(festividad.fijadaEnPortada),
    oculta: Boolean(festividad.oculta),
  };

  await setDoc(doc(firestore, 'festividades', id), payload, { merge: true });
  return payload;
}

export async function deleteFestividad(id) {
  const token = await getAdminBearerToken();
  if (!token) {
    throw new Error('Tu sesión de administrador expiró. Vuelve a iniciar sesión.');
  }
  const resp = await fetch(`/api/admin/festividades/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    throw new Error(data.error || 'No se pudo eliminar la festividad.');
  }
  return data;
}

// Supports 1,000+ rows by chunking into multiple writeBatch commits of max 400 docs each
const MAX_BATCH_OPS = 400;

export async function batchUpsertFestividades(items, onProgress) {
  const firestore = requireFirestore();
  const normalizeKey = (item) =>
    `${(item.titulo || '').trim().toLowerCase()}::${(item.fechaISO || '').slice(0, 10)}`;

  const existingSnap = await getDocs(collection(firestore, 'festividades'));
  const existingKeys = new Set(existingSnap.docs.map((d) => normalizeKey(d.data())));

  const toInsert = [];
  let skipped = 0;

  for (const item of items) {
    const k = normalizeKey(item);
    if (existingKeys.has(k)) {
      skipped += 1;
      continue;
    }
    existingKeys.add(k);
    const id = item.id || `imp-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    toInsert.push({ energiaTotal: 0, totalBengalas: 0, ...item, id });
  }

  const totalChunks = Math.ceil(toInsert.length / MAX_BATCH_OPS);
  for (let i = 0; i < toInsert.length; i += MAX_BATCH_OPS) {
    const chunk = toInsert.slice(i, i + MAX_BATCH_OPS);
    const batch = writeBatch(firestore);
    for (const entry of chunk) {
      batch.set(doc(firestore, 'festividades', entry.id), entry, { merge: true });
    }
    await batch.commit();
    onProgress?.({
      chunkIndex: Math.floor(i / MAX_BATCH_OPS) + 1,
      totalChunks,
      written: Math.min(i + chunk.length, toInsert.length),
      total: toInsert.length,
    });
  }

  return { inserted: toInsert.length, skipped, batches: totalChunks };
}

export async function seedInitialFestividades() {
  return batchUpsertFestividades(SEED_FESTIVIDADES);
}

// === BENGALAS MULTIJUGADOR (Read-only in client; ALL writes go exclusively through /api/launch-bengala) ===
export function subscribeBengalas(callback, onRemoteFlareAdded) {
  if (!isFirebaseConfigured || !db) {
    callback([]);
    return () => {};
  }

  let initialLoaded = false;
  const q = query(
    collection(db, 'bengalas'),
    orderBy('createdAt', 'desc'),
    limit(25)
  );

  return onSnapshot(
    q,
    (snap) => {
      const rows = snap.docs.map((d) => {
        const data = d.data();
        const tsMs = data.createdAt?.toMillis?.() || data.createdAtMs || Date.now();
        return { id: d.id, ...data, createdAtMs: tsMs };
      });

      if (initialLoaded && onRemoteFlareAdded) {
        const now = Date.now();
        snap.docChanges().forEach((change) => {
          if (change.type === 'added') {
            const data = change.doc.data();
            const tsMs = data.createdAt?.toMillis?.() || data.createdAtMs || now;
            if (now - tsMs < 10000) {
              onRemoteFlareAdded({ id: change.doc.id, ...data, createdAtMs: tsMs });
            }
          }
        });
      }
      initialLoaded = true;
      callback(rows);
    },
    (err) => {
      console.error('Error leyendo bengalas en Firestore:', err);
      callback([]);
    }
  );
}

// Authoritative server-side Gemini evaluation + Admin SDK Firestore write + atomic energiaTotal increment
export async function launchBengalaServer(payload) {
  await ensureAnonymousAuth();
  const token = await getAuthBearerToken();
  const headers = { 'Content-Type': 'application/json' };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const resp = await fetch('/api/launch-bengala', {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  });

  if (resp.status === 429) {
    const rateErr = new Error('Espera unos segundos antes de lanzar otra bengala.');
    rateErr.status = 429;
    throw rateErr;
  }

  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    throw new Error(
      data.error ||
        'El Guardián Gemini no está disponible o tu sesión expiró. Recarga e intenta de nuevo.'
    );
  }
  return data;
}

export async function deleteBengala(id) {
  const token = await getAdminBearerToken();
  if (!token) {
    throw new Error('Tu sesión de administrador expiró. Vuelve a iniciar sesión.');
  }
  const resp = await fetch(`/api/admin/bengalas/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    throw new Error(data.error || 'No se pudo eliminar la bengala.');
  }
  return data;
}

// === SUGERENCIAS DE USUARIOS (Creation strictly via backend POST /api/suggestions; Admin reads paginated) ===
export function subscribeSugerencias(callback, pageLimit = 25) {
  if (!isFirebaseConfigured || !db) {
    callback([]);
    return () => {};
  }

  const q = query(
    collection(db, 'sugerencias'),
    orderBy('createdAtMs', 'desc'),
    limit(pageLimit)
  );

  return onSnapshot(
    q,
    (snap) => {
      const rows = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      callback(rows);
    },
    () => callback([])
  );
}

export async function submitSugerencia(sug) {
  await ensureAnonymousAuth();
  const token = await getAuthBearerToken();
  const headers = { 'Content-Type': 'application/json' };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const resp = await fetch('/api/suggestions', {
    method: 'POST',
    headers,
    body: JSON.stringify({
      nombre: String(sug.nombre || '').trim(),
      ciudadPais: String(sug.ciudadPais || '').trim(),
      fecha: String(sug.fecha || '').trim(),
      lat: sug.lat !== '' && sug.lat !== undefined ? sug.lat : null,
      lng: sug.lng !== '' && sug.lng !== undefined ? sug.lng : null,
      motivo: String(sug.motivo || '').trim(),
      alias: String(sug.alias || 'Visitante').trim(),
    }),
  });

  const data = await resp.json().catch(() => ({}));
  if (resp.status === 429) {
    throw new Error('Espera unos segundos antes de enviar otra sugerencia.');
  }
  if (!resp.ok) {
    throw new Error(data.error || 'No se pudo enviar tu propuesta. Intenta nuevamente.');
  }
  return data;
}

export async function updateSugerenciaEstado(id, estado) {
  const firestore = requireFirestore();
  await updateDoc(doc(firestore, 'sugerencias', id), { estado });
}

export async function deleteSugerencia(id) {
  const firestore = requireFirestore();
  await deleteDoc(doc(firestore, 'sugerencias', id));
}
