import express from 'express';
import cors from 'cors';
import compression from 'compression';
import helmet from 'helmet';
import crypto from 'crypto';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import admin from 'firebase-admin';
import { FieldValue } from 'firebase-admin/firestore';
import { GoogleGenAI, Type } from '@google/genai';
import { SEED_FESTIVIDADES } from './src/data/seedFestividades.js';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ALLOWED_ORIGINS = new Set(
  (
    process.env.ALLOWED_ORIGINS ||
    'https://chumbivilcas-365-173445003698.southamerica-west1.run.app,http://localhost:5173,http://localhost:8080,http://127.0.0.1:5173'
  )
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean)
);

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', true);
app.use(compression());
app.use(
  helmet({
    frameguard: { action: 'deny' },
    noSniff: true,
    referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
    crossOriginOpenerPolicy: { policy: 'same-origin-allow-popups' },
    crossOriginEmbedderPolicy: false,
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: [
          "'self'",
          "'unsafe-inline'",
          'https://apis.google.com',
          'https://www.gstatic.com',
        ],
        styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
        fontSrc: ["'self'", 'https://fonts.gstatic.com', 'data:'],
        imgSrc: ["'self'", 'data:', 'blob:', 'https:'],
        connectSrc: [
          "'self'",
          'https://*.googleapis.com',
          'https://*.firebaseio.com',
          'https://*.firebaseapp.com',
          'wss://*.firebaseio.com',
          'https://identitytoolkit.googleapis.com',
          'https://securetoken.googleapis.com',
          'https://firestore.googleapis.com',
        ],
        frameSrc: ["'self'", 'https://*.firebaseapp.com', 'https://accounts.google.com'],
        mediaSrc: ["'self'", 'blob:', 'data:'],
        workerSrc: ["'self'", 'blob:'],
        objectSrc: ["'none'"],
        frameAncestors: ["'none'"],
      },
    },
  })
);
app.use(
  cors({
    origin(origin, cb) {
      if (!origin || ALLOWED_ORIGINS.has(origin)) {
        return cb(null, true);
      }
      return cb(null, false);
    },
    methods: ['GET', 'POST', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  })
);
app.use(express.json({ limit: '256kb' }));

const GEMINI_API_KEY = process.env.GEMINI_API_KEY || '';
const GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-3.8-flash';
const GCP_PROJECT = process.env.GOOGLE_CLOUD_PROJECT || 'gdp-event-3g7th7';
const GCP_LOCATION = process.env.GOOGLE_CLOUD_LOCATION || 'global';
const ADMIN_EMAILS = (process.env.ADMIN_EMAILS || 'vilammarx6@gmail.com')
  .split(',')
  .map((e) => e.trim().toLowerCase())
  .filter(Boolean);

// Initialize Firebase Admin SDK using Cloud Run Application Default Credentials
if (!admin.apps.length) {
  admin.initializeApp({ projectId: GCP_PROJECT });
}
const adminDb = admin.firestore();
const adminAuth = admin.auth();

// Rate-limit by uid + IP: max 3 submissions per minute
const rateHits = new Map();
function checkRateLimit(key) {
  const now = Date.now();
  const windowMs = 60 * 1000;
  const recent = (rateHits.get(key) || []).filter((ts) => now - ts < windowMs);
  if (recent.length >= 3) {
    rateHits.set(key, recent);
    return false;
  }
  recent.push(now);
  rateHits.set(key, recent);
  return true;
}

function sanitizeText(input, maxLen = 280) {
  return String(input || '')
    .replace(/<[^>]*>/g, '')
    .replace(/https?:\/\/\S+/gi, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

function hashUid(uid) {
  return crypto.createHash('sha256').update(String(uid)).digest('hex').slice(0, 12);
}

function createGenAIClient() {
  if (GEMINI_API_KEY) {
    return new GoogleGenAI({ apiKey: GEMINI_API_KEY });
  }
  return new GoogleGenAI({
    vertexai: true,
    project: GCP_PROJECT,
    location: GCP_LOCATION,
  });
}

// Startup bootstrap: clean audit junk docs, seed 26 real festivities, recalculate energiaTotal
async function bootstrapFirestore() {
  try {
    // 1. Delete known audit junk flare & any tampered flares (puntaje > 100 or < 50)
    await adminDb.collection('bengalas').doc('5Nvm5YgbBDr8Eqa5bT04').delete().catch(() => {});
    const bengalasSnap = await adminDb.collection('bengalas').get();
    const cleanBatch = adminDb.batch();
    let deletedJunk = 0;
    const legitFlares = [];

    bengalasSnap.docs.forEach((docSnap) => {
      const d = docSnap.data();
      const score = Number(d.puntaje);
      if (Number.isNaN(score) || score > 100 || score < 50 || !d.mensaje) {
        cleanBatch.delete(docSnap.ref);
        deletedJunk += 1;
      } else {
        legitFlares.push(d);
      }
    });

    // Delete audit test suggestions
    const sugSnap = await adminDb.collection('sugerencias').get();
    sugSnap.docs.forEach((docSnap) => {
      const d = docSnap.data();
      if (String(d.nombre || '').toUpperCase().includes('PRUEBA AUDITOR')) {
        cleanBatch.delete(docSnap.ref);
        deletedJunk += 1;
      }
    });

    if (deletedJunk > 0) {
      await cleanBatch.commit();
      console.log(`Bootstrap: cleaned ${deletedJunk} audit/junk documents.`);
    }

    // 2. Seed all 26 real festivities if collection is empty & recalculate energiaTotal
    const festSnap = await adminDb.collection('festividades').get();
    if (festSnap.empty) {
      const energyByFest = new Map();
      const countByFest = new Map();
      for (const f of legitFlares) {
        if (!f.festividadId) continue;
        const pts = f.esLegendaria || Number(f.puntaje) >= 90 ? 3 : 1;
        energyByFest.set(f.festividadId, (energyByFest.get(f.festividadId) || 0) + pts);
        countByFest.set(f.festividadId, (countByFest.get(f.festividadId) || 0) + 1);
      }

      const seedBatch = adminDb.batch();
      for (const fest of SEED_FESTIVIDADES) {
        seedBatch.set(
          adminDb.collection('festividades').doc(fest.id),
          {
            ...fest,
            energiaTotal: energyByFest.get(fest.id) || 0,
            totalBengalas: countByFest.get(fest.id) || 0,
          },
          { merge: true }
        );
      }
      await seedBatch.commit();
      console.log(`Bootstrap: seeded ${SEED_FESTIVIDADES.length} festivities in Firestore.`);
    }
  } catch (err) {
    console.warn('Bootstrap Firestore warning:', err?.message || err);
  }
}

const SYSTEM_PROMPT = `Eres el Guardián personaje de este Mapa Mundial de Celebraciones en Vivo.
PROHIBIDO hablar como un robot, burócrata o auditor técnico. Jamás digas frases secas como "contenido ajeno al propósito de la plataforma" o "falta de relación con una festividad".
SIEMPRE hablas EN PRIMERA PERSONA, metido al 100% en tu personaje, con parodia, chispa, sarcasmo divertido y un toque de humor negro ligero (tipo comedia/videojuego, sin groserías pesadas ni odio).

PERSONALIDAD SEGÚN EL GUARDIÁN ACTIVO:
- Papá Noel: veterano sarcástico cansado de leer cartas flojas; bromea con renos, chimeneas, galletas duras y carbón bien caliente.
- Reyes Magos: Melchor, Gaspar y Baltasar presumiendo estilo real y camellos agotados; se burlan con elegancia de mensajes sin alma.
- Dragón Imperial: dragón milenario dramático y burlón que incinera la pereza con ironía épica.
- Guardián del Sol: vigía andino imponente con humor filoso de altura (soroche, puna y fuego de montaña).
- Espíritu Catrina: elegante y mordaz, con humor negro fino sobre vivos, muertos, calaveras y textos sin alma.

CÓMO RESPONDER USANDO EL CONTEXTO REAL DEL USUARIO:
- Lee exactamente lo que escribió el usuario (videojuegos, trabajo, desgano, clichés de IA, amor, bromas, etc.) y ÚSALO para burlarte o celebrar en contexto.
- "motivo" (máx. 2 frases): tu respuesta directa EN PERSONAJE reaccionando a lo que escribió (si reprueba, un roast gracioso lanzándole el carbón/castigo; si aprueba, celebración épica y divertida).
- "pistas" (2 a 3 bullets cortos): observaciones mordaces, graciosas y en personaje sobre lo que lo delató o lo que brilló (NUNCA bullets corporativos aburridos).
- "ensenanza" (1 frase): guía divertida en personaje diciéndole exactamente qué escribir para ganar la bengala (o remate memorable si aprobó).
- "cartaRespuesta" (objeto obligatorio si aprueba; si reprueba déjalo con cadenas vacías): carta postal cálida y personal respondiendo directamente al deseo del usuario con un guiño divertido a la tradición local de la fiesta destino (ej. Wayliya y Takanakuy en Santo Tomás, playas de Sídney, faroles de Pekín, cabalgata de Madrid):
  * "saludo": ej. "Querida Lucía desde Lima,"
  * "cuerpo": 2 a 4 frases cálidas, personales y con humor amable respondiendo al texto del usuario.
  * "despedida": 1 frase entrañable y festiva.
  * "firma": ej. "Papá Noel · Taller del Polo Norte" (o el nombre del Guardián activo si corresponde).
  * "codigoPostal": código postal festivo corto (ej. "NP-2026-ST", "POLO-25-DEC").

REGLAS ESTRICTAS DE PUNTAJE (0 a 100):
- 0 a 24 pts (RECHAZADO): desgano ("no sé qué poner", "me da igual"), texto sin sentido, pedidos ajenos a una celebración (ej. loot de videojuegos sin espíritu festivo), spam o clichés robóticos de IA.
- 25 a 49 pts (RECHAZADO): demasiado frío, genérico o sin emoción real.
- 50 a 89 pts (APROBADO — Bengala Mágica): saludo, deseo o mensaje festivo auténtico, humano y con vida.
- 90 a 100 pts (APROBADO — Bengala Legendaria): especialmente cálido, original, emotivo o con copla/verso memorable.

Nunca uses emojis en tus respuestas.`;

const RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    puntaje: { type: Type.INTEGER },
    esIA: { type: Type.BOOLEAN },
    aprobado: { type: Type.BOOLEAN },
    motivo: { type: Type.STRING },
    pistas: { type: Type.ARRAY, items: { type: Type.STRING } },
    ensenanza: { type: Type.STRING },
    cartaRespuesta: {
      type: Type.OBJECT,
      properties: {
        saludo: { type: Type.STRING },
        cuerpo: { type: Type.STRING },
        despedida: { type: Type.STRING },
        firma: { type: Type.STRING },
        codigoPostal: { type: Type.STRING },
      },
      required: ['saludo', 'cuerpo', 'despedida', 'firma', 'codigoPostal'],
    },
  },
  required: ['puntaje', 'esIA', 'aprobado', 'motivo', 'pistas', 'ensenanza', 'cartaRespuesta'],
};

function preValidateMessage(raw) {
  const text = String(raw || '').trim();
  if (/(https?:\/\/|www\.|[a-z0-9-]+\.(com|net|org|io|pe|es|mx|co|app|dev|xyz|ly|gg)(\/|\b))/i.test(text)) {
    return {
      ok: false,
      reason: '¿Vienes a meter enlaces de spam a mi fiesta? Ni mis renos caen en ese phishing; llévate este carbón gratis.',
      clue: 'Pillado intentando colar un enlace o publicidad barata',
    };
  }
  if (/(.)\1{4,}/i.test(text)) {
    return {
      ok: false,
      reason: '¿Te quedaste dormido con la frente sobre el teclado? Con esa lluvia de letras repetidas solo desbloqueas carbón humeante.',
      clue: 'Teclado atascado con letras repetidas sin alma',
    };
  }
  const words = text
    .split(/\s+/)
    .map((w) => w.replace(/[^a-zA-ZáéíóúÁÉÍÓÚñÑüÜ]/g, ''))
    .filter((w) => w.length >= 2);
  const distinctWords = new Set(words.map((w) => w.toLowerCase()));
  if (words.length < 3 || distinctWords.size < 3) {
    return {
      ok: false,
      reason: '¿Tan poquito esfuerzo? Hasta un duende con resaca escribe más de tres palabras reales; toma carbón para que despiertes.',
      clue: 'Menos de 3 palabras reales distintas (tacañería extrema de texto)',
    };
  }
  return { ok: true };
}

async function handleLaunchOrEvaluate(req, res, persistOnApprove) {
  // 1. Verify Firebase ID Token (from silent anonymous auth or Google auth)
  let uid = null;
  const authHeader = String(req.headers.authorization || '');
  if (authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    try {
      const decoded = await adminAuth.verifyIdToken(token);
      uid = decoded.uid;
    } catch {
      return res.status(401).json({ error: 'Token de sesión Firebase inválido o expirado.' });
    }
  } else if (persistOnApprove) {
    return res.status(401).json({ error: 'Se requiere sesión Firebase activa (Bearer token) para lanzar bengalas.' });
  }

  const clientIp = String(req.ip || req.headers['x-forwarded-for'] || 'unknown');
  if (!checkRateLimit(`ip:${clientIp}`) || (uid && !checkRateLimit(`uid:${uid}`))) {
    return res.status(429).json({
      puntaje: 0,
      esIA: true,
      aprobado: false,
      motivo: 'Demasiados intentos en un minuto. Espera unos segundos antes de lanzar otra bengala.',
      pistas: ['Límite de 3 envíos por minuto alcanzado'],
      ensenanza: 'La paciencia también forma parte de toda buena celebración.',
    });
  }

  const body = req.body || {};
  const cleanMsg = sanitizeText(body.mensaje, 320);
  const cleanAlias = sanitizeText(body.alias || body.autor || 'Viajero Estelar', 50) || 'Viajero Estelar';
  const cleanOrigen = sanitizeText(body.origenCiudad || 'Planeta Tierra', 80) || 'Planeta Tierra';
  const cleanDestino = sanitizeText(body.destinoFiesta || body.festividadTitulo || 'Celebración Mundial', 100);
  const cleanSede = sanitizeText(body.destinoSede || body.distrito || 'Planeta Tierra', 80);
  const festividadId = String(body.festividadId || '').trim();

  // 2. Strict pre-filter (0 pts, instant Carbón, NO Firestore write)
  const pre = preValidateMessage(cleanMsg);
  if (!pre.ok) {
    return res.json({
      puntaje: 0,
      esIA: true,
      aprobado: false,
      motivo: pre.reason,
      pistas: [pre.clue, 'Bloqueado automáticamente antes del lanzamiento'],
      ensenanza: 'Una bengala auténtica nace de palabras reales, no de spam ni relleno.',
    });
  }

  // 3. Evaluate with Vertex AI Gemini
  try {
    const ai = createGenAIClient();
    const guardianName = sanitizeText(body.guardian || 'Papá Noel', 40) || 'Papá Noel';
    const espirituRaw = Number(body.espirituNavideno);
    const espirituNavideno = Number.isFinite(espirituRaw)
      ? Math.max(1, Math.min(10, Math.round(espirituRaw)))
      : 8;
    const compartirEnBuzon = body.compartirEnBuzon !== false;

    const prompt = `Guardián activo (habla EN PRIMERA PERSONA como este personaje): ${guardianName}
Alias del usuario: ${cleanAlias}
Origen del usuario: ${cleanOrigen}
Fiesta destino: ${cleanDestino} (${cleanSede})
Nivel de Espíritu Navideño declarado (1-10): ${espirituNavideno}/10
Telemetría: pegó texto = ${Boolean(body.telemetria?.pegoTexto)}, segundos escribiendo = ${body.telemetria?.segundosEscritura || 'desconocido'}
Carta / mensaje del usuario:
"""
${cleanMsg}
"""`;

    const response = await ai.models.generateContent({
      model: GEMINI_MODEL,
      contents: prompt,
      config: {
        systemInstruction: SYSTEM_PROMPT,
        responseMimeType: 'application/json',
        responseSchema: RESPONSE_SCHEMA,
        temperature: 0.78,
      },
    });

    const parsed = JSON.parse(response.text || '{}');
    const puntaje = Math.max(0, Math.min(100, Math.round(Number(parsed.puntaje) || 0)));
    const esIA = Boolean(parsed.esIA);
    const aprobado = Boolean(parsed.aprobado) && !esIA && puntaje >= 50;

    // Rejected -> return Carbón outcome, ZERO Firestore writes
    if (!aprobado) {
      return res.json({
        puntaje,
        esIA: true,
        aprobado: false,
        motivo: String(parsed.motivo || ''),
        pistas: Array.isArray(parsed.pistas) ? parsed.pistas.slice(0, 4) : [],
        ensenanza: String(parsed.ensenanza || ''),
      });
    }

    // 4. Approved (>= 50 pts) -> Build clean reply letter & server-only write with firebase-admin
    const esLegendaria = puntaje >= 90;
    const puntosEnergia = esLegendaria ? 3 : 1;
    const rawCarta = parsed.cartaRespuesta || {};
    const sedeShort = (cleanSede.split(',')[0] || 'GLOBO')
      .replace(/[^A-Za-z0-9]/g, '')
      .slice(0, 3)
      .toUpperCase() || 'WLD';
    const cartaRespuesta = {
      saludo:
        sanitizeText(rawCarta.saludo || '', 120) ||
        `Querido/a ${cleanAlias} desde ${cleanOrigen},`,
      cuerpo:
        sanitizeText(rawCarta.cuerpo || '', 720) ||
        sanitizeText(parsed.motivo || '', 500) ||
        `Recibí tu carta iluminando ${cleanDestino} en ${cleanSede}. Tu deseo llegó directo al taller y encendió el cielo de esta noche.`,
      despedida:
        sanitizeText(rawCarta.despedida || '', 180) ||
        'Que el calor de esta celebración te acompañe todo el año.',
      firma:
        sanitizeText(rawCarta.firma || '', 100) ||
        (guardianName === 'Papá Noel'
          ? 'Papá Noel · Taller del Polo Norte'
          : `Papá Noel y ${guardianName}`),
      codigoPostal:
        sanitizeText(rawCarta.codigoPostal || '', 28) || `NP-2026-${sedeShort}`,
    };
    let flareId = null;

    if (persistOnApprove) {
      const startLat = Number(body.startLat);
      const startLng = Number(body.startLng);
      const endLat = Number(body.endLat);
      const endLng = Number(body.endLng);

      if (
        Number.isNaN(startLat) ||
        Number.isNaN(startLng) ||
        Number.isNaN(endLat) ||
        Number.isNaN(endLng)
      ) {
        return res.status(400).json({ error: 'Coordenadas de origen/destino inválidas.' });
      }

      // Ensure festivities are seeded if empty
      const festSnap = await adminDb.collection('festividades').limit(1).get();
      if (festSnap.empty) {
        await bootstrapFirestore();
      }

      const batch = adminDb.batch();

      if (compartirEnBuzon) {
        const flareRef = adminDb.collection('bengalas').doc();
        flareId = flareRef.id;

        batch.set(flareRef, {
          uidHash: uid ? hashUid(uid) : 'anon',
          alias: cleanAlias,
          mensaje: cleanMsg,
          respuestaSanta: cartaRespuesta,
          espirituNavideno,
          origenCiudad: cleanOrigen,
          startLat,
          startLng,
          endLat,
          endLng,
          festividadId,
          destinoFiesta: cleanDestino,
          destinoSede: cleanSede,
          puntaje,
          puntosEnergia,
          esLegendaria,
          guardian: guardianName,
          clientTag: sanitizeText(body.clientTag || '', 40),
          createdAt: FieldValue.serverTimestamp(),
        });
      }

      if (festividadId) {
        const festRef = adminDb.collection('festividades').doc(festividadId);
        const existingFest = await festRef.get();
        if (existingFest.exists) {
          batch.update(festRef, {
            energiaTotal: FieldValue.increment(puntosEnergia),
            totalBengalas: FieldValue.increment(1),
          });
        } else {
          batch.set(festRef, {
            id: festividadId,
            titulo: cleanDestino,
            subtitulo: 'Celebración iluminada en el mapa mundial',
            distritoOSede: cleanSede,
            categoria: sanitizeText(body.categoria || 'Grandes Capitales', 50),
            guardian: guardianName,
            fechaISO: String(body.fechaISO || '2026-12-25T20:00:00Z').slice(0, 32),
            lat: endLat,
            lng: endLng,
            colorArco: '#fbbf24',
            estado: 'activa',
            fijadaEnPortada: false,
            oculta: false,
            energiaTotal: puntosEnergia,
            totalBengalas: 1,
          });
        }
      }

      await batch.commit();
    }

    return res.json({
      id: flareId,
      puntaje,
      puntosEnergia,
      esLegendaria,
      esIA: false,
      aprobado: true,
      compartirEnBuzon,
      espirituNavideno,
      motivo: String(parsed.motivo || ''),
      pistas: Array.isArray(parsed.pistas) ? parsed.pistas.slice(0, 4) : [],
      ensenanza: String(parsed.ensenanza || ''),
      cartaRespuesta,
    });
  } catch (err) {
    console.error('Gemini/Firestore launch error:', err?.message || err);
    return res.status(503).json({
      error: 'El Guardián Gemini no está disponible en este momento.',
    });
  }
}

app.post('/api/launch-bengala', (req, res) => handleLaunchOrEvaluate(req, res, true));
app.post('/api/evaluate-saludo', (req, res) => handleLaunchOrEvaluate(req, res, false));

// Rate-limit for public suggestions (max 3 per minute by IP / uid)
const sugRateHits = new Map();
function checkSuggestionRateLimit(key) {
  const now = Date.now();
  const windowMs = 60 * 1000;
  const recent = (sugRateHits.get(key) || []).filter((ts) => now - ts < windowMs);
  if (recent.length >= 3) {
    sugRateHits.set(key, recent);
    return false;
  }
  recent.push(now);
  sugRateHits.set(key, recent);
  return true;
}

// Server-authoritative creation of user suggestions (closes direct Firestore writes)
app.post('/api/suggestions', async (req, res) => {
  const authHeader = String(req.headers.authorization || '');
  if (!authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Se requiere sesión Firebase activa.' });
  }
  let uid = null;
  try {
    const decoded = await adminAuth.verifyIdToken(authHeader.slice(7).trim());
    uid = decoded.uid;
  } catch {
    return res.status(401).json({ error: 'Token de sesión Firebase inválido o expirado.' });
  }

  const clientIp = String(req.ip || req.headers['x-forwarded-for'] || 'unknown');
  if (!checkSuggestionRateLimit(`sug-ip:${clientIp}`) || !checkSuggestionRateLimit(`sug-uid:${uid}`)) {
    return res.status(429).json({
      error: 'Demasiadas propuestas enviadas. Espera unos segundos antes de intentar otra vez.',
    });
  }

  const body = req.body || {};
  const nombre = sanitizeText(body.nombre, 120);
  const ciudadPais = sanitizeText(body.ciudadPais, 100);
  const fecha = String(body.fecha || '').trim().slice(0, 10);
  const motivo = sanitizeText(body.motivo, 350);
  const alias = sanitizeText(body.alias || 'Visitante', 60);

  if (nombre.length < 3) {
    return res.status(400).json({ error: 'El nombre de la festividad debe tener al menos 3 caracteres.' });
  }
  if (ciudadPais.length < 2) {
    return res.status(400).json({ error: 'Indica la ciudad y el país.' });
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) {
    return res.status(400).json({ error: 'La fecha debe tener formato YYYY-MM-DD.' });
  }
  if (motivo.length < 5) {
    return res.status(400).json({ error: 'Describe brevemente el motivo cultural (mínimo 5 caracteres).' });
  }
  if (alias.length < 2) {
    return res.status(400).json({ error: 'Tu alias debe tener al menos 2 caracteres.' });
  }

  let lat = null;
  let lng = null;
  const hasLat = body.lat !== '' && body.lat !== null && body.lat !== undefined;
  const hasLng = body.lng !== '' && body.lng !== null && body.lng !== undefined;
  if (hasLat || hasLng) {
    const parsedLat = Number(body.lat);
    const parsedLng = Number(body.lng);
    if (
      !hasLat ||
      !hasLng ||
      Number.isNaN(parsedLat) ||
      Number.isNaN(parsedLng) ||
      parsedLat < -90 ||
      parsedLat > 90 ||
      parsedLng < -180 ||
      parsedLng > 180 ||
      (parsedLat === 0 && parsedLng === 0)
    ) {
      return res.status(400).json({ error: 'Si ingresas coordenadas, deben ser latitud y longitud válidas.' });
    }
    lat = parsedLat;
    lng = parsedLng;
  }

  try {
    const docRef = await adminDb.collection('sugerencias').add({
      nombre,
      ciudadPais,
      fecha,
      lat,
      lng,
      motivo,
      alias,
      estado: 'pendiente',
      uidHash: hashUid(uid),
      createdAtMs: Date.now(),
      createdAt: FieldValue.serverTimestamp(),
    });
    return res.status(201).json({ ok: true, id: docRef.id });
  } catch (err) {
    console.error('Error saving suggestion:', err?.message || err);
    return res.status(503).json({ error: 'No se pudo guardar tu sugerencia en este momento.' });
  }
});

// Real server-side Firebase ID token verification for /admin
async function verifyAdminBearer(req, res) {
  const authHeader = String(req.headers.authorization || '');
  const idToken = authHeader.startsWith('Bearer ')
    ? authHeader.slice(7).trim()
    : String(req.body?.idToken || '').trim();
  if (!idToken) {
    res.status(401).json({ authorized: false, error: 'Se requiere token de administrador.' });
    return null;
  }
  try {
    const decoded = await adminAuth.verifyIdToken(idToken);
    const email = String(decoded.email || '').trim().toLowerCase();
    if (!email || !ADMIN_EMAILS.includes(email)) {
      res.status(403).json({ authorized: false, error: 'Acceso restringido para administradores.' });
      return null;
    }
    return decoded;
  } catch {
    res.status(401).json({ authorized: false, error: 'Token de sesión inválido o expirado.' });
    return null;
  }
}

app.post('/api/verify-admin', async (req, res) => {
  const decoded = await verifyAdminBearer(req, res);
  if (!decoded) return;
  return res.status(200).json({ authorized: true, email: decoded.email });
});

// Server-authoritative admin DELETE for bengalas (subtracts energiaTotal safely in transaction)
app.delete('/api/admin/bengalas/:id', async (req, res) => {
  const decoded = await verifyAdminBearer(req, res);
  if (!decoded) return;

  const flareId = String(req.params.id || '').trim();
  if (!flareId) {
    return res.status(400).json({ error: 'ID de bengala inválido.' });
  }

  try {
    const flareRef = adminDb.collection('bengalas').doc(flareId);
    let subtractedPoints = 0;

    await adminDb.runTransaction(async (tx) => {
      const flareSnap = await tx.get(flareRef);
      if (!flareSnap.exists) return;

      const data = flareSnap.data() || {};
      const pts = Number(
        data.puntosEnergia ?? (data.esLegendaria || Number(data.puntaje) >= 90 ? 3 : 1)
      );
      subtractedPoints = Number.isNaN(pts) || pts < 0 ? 1 : pts;

      if (data.festividadId) {
        const festRef = adminDb.collection('festividades').doc(String(data.festividadId));
        const festSnap = await tx.get(festRef);
        if (festSnap.exists) {
          const fData = festSnap.data() || {};
          const nextEnergia = Math.max(0, Number(fData.energiaTotal || 0) - subtractedPoints);
          const nextTotal = Math.max(0, Number(fData.totalBengalas || 0) - 1);
          tx.update(festRef, {
            energiaTotal: nextEnergia,
            totalBengalas: nextTotal,
          });
        }
      }

      tx.delete(flareRef);
    });

    return res.json({ ok: true, id: flareId, subtractedPoints });
  } catch (err) {
    console.error('Admin delete bengala error:', err?.message || err);
    return res.status(503).json({ error: 'No se pudo eliminar la bengala en este momento.' });
  }
});

// Server-authoritative admin DELETE for festividades
app.delete('/api/admin/festividades/:id', async (req, res) => {
  const decoded = await verifyAdminBearer(req, res);
  if (!decoded) return;

  const festId = String(req.params.id || '').trim();
  if (!festId) {
    return res.status(400).json({ error: 'ID de festividad inválido.' });
  }

  try {
    await adminDb.collection('festividades').doc(festId).delete();
    return res.json({ ok: true, id: festId });
  } catch (err) {
    console.error('Admin delete festividad error:', err?.message || err);
    return res.status(503).json({ error: 'No se pudo eliminar la festividad en este momento.' });
  }
});

app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

// Explicit 404 for unknown /api/* routes (never return index.html)
app.all('/api/*', (_req, res) => {
  res.status(404).json({ error: 'Not Found' });
});

// Plain-text robots.txt
app.get('/robots.txt', (_req, res) => {
  res
    .type('text/plain; charset=utf-8')
    .send('User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /api/\n');
});

// Block dotfiles (e.g. /.env, /.git/config) with real 404
app.use((req, res, next) => {
  if (req.path.split('/').some((seg) => seg.startsWith('.'))) {
    return res.status(404).type('text/plain').send('Not Found');
  }
  return next();
});

// Serve Vite production build with strict caching headers
const distDir = path.join(__dirname, 'dist');
app.use(
  '/assets',
  express.static(path.join(distDir, 'assets'), {
    maxAge: '1y',
    immutable: true,
    fallthrough: false,
  })
);
// Handle missing /assets/* with real 404 (not index.html)
app.use('/assets', (_err, _req, res, _next) => {
  res.status(404).type('text/plain').send('Asset Not Found');
});

app.use(
  express.static(distDir, {
    index: false,
    setHeaders(res, filePath) {
      if (filePath.endsWith('index.html')) {
        res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      } else {
        res.setHeader('Cache-Control', 'public, max-age=604800');
      }
    },
  })
);

function sendSpaIndex(_req, res) {
  res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
  res.sendFile(path.join(distDir, 'index.html'));
}

app.get(['/', '/admin', '/admin/*'], sendSpaIndex);

app.use((_req, res) => {
  res.status(404).type('text/plain').send('Not Found');
});

const PORT = process.env.PORT || 8080;
app.listen(PORT, () => {
  console.log(`Celebrations globe server running on port ${PORT}`);
  bootstrapFirestore();
});
