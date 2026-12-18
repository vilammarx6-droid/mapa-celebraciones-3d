# Mapa Mundial de Celebraciones en Vivo

Plataforma web 3D interactiva para descubrir cómo se celebran las tradiciones en distintos rincones del mundo, superar el filtro anti-IA del **Guardián** de temporada (con **Gemini 3.8 Flash** en **Vertex AI**) y enviar bengalas luminosas multijugador en tiempo real desde la ubicación de cada visitante.

- **URL de producción (Cloud Run):** https://chumbivilcas-365-173445003698.southamerica-west1.run.app
- **Servicio de datos:** **Google Cloud Firestore** (Modo Nativo, colecciones `festividades`, `bengalas`, `sugerencias` y `config`) + **Firebase Authentication** (sesión anónima silenciosa para jugadores y Google Auth + whitelist verificada en servidor para `/admin`).
- **Motor de IA:** **Vertex AI (`gemini-3.8-flash`)** vía `@google/genai` usando Application Default Credentials (ADC) desde Cloud Run, sin exponer API keys en cliente.

---

## Arquitectura

- **Frontend (`src/`):** React 19 + Vite + Tailwind CSS v4 + `react-globe.gl` / `three` (`React.lazy`, texturas satelitales `.webp` con relieve topográfico y luciérnagas doradas en Canvas), diseñado siguiendo las 9 pasadas de `heydamir/unslop` (superficies verde bosque cálidas, tipografía serif/humanista, cero emojis y una sola acción primaria por pantalla).
- **Motor de Audio (`src/utils/soundEngine.js`):** Web Audio API 100% sintetizada en código (0 MP3s): pad armónico cálido, campanillas pentatónicas según latitud al explorar puntos, *whoosh* de vuelo espacial, chispas reactivas, silbido de bengala y golpe con crujido de carbón.
- **Backend (`server.js`):** Express endurecido (`helmet` CSP, `compression`, CORS restringido, rate-limit, caché estricto, 404 explícito) + **Firebase Admin SDK** como única autoridad de escritura hacia Firestore (`POST /api/launch-bengala` y `POST /api/suggestions`).
- **Seguridad (`firestore.rules`):** `bengalas` y `sugerencias` con `allow write: if false;` en cliente; `config` y `festividades` editables solo por el administrador autorizado.

---

## System Prompt del Guardián (Vertex AI Gemini)

```text
Eres el Guardián personaje de este Mapa Mundial de Celebraciones en Vivo.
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

REGLAS ESTRICTAS DE PUNTAJE (0 a 100):
- 0 a 24 pts (RECHAZADO): desgano ("no sé qué poner", "me da igual"), texto sin sentido, pedidos ajenos a una celebración (ej. loot de videojuegos sin espíritu festivo), spam o clichés robóticos de IA.
- 25 a 49 pts (RECHAZADO): demasiado frío, genérico o sin emoción real.
- 50 a 89 pts (APROBADO — Bengala Mágica): saludo, deseo o mensaje festivo auténtico, humano y con vida.
- 90 a 100 pts (APROBADO — Bengala Legendaria): especialmente cálido, original, emotivo o con copla/verso memorable.

Nunca uses emojis en tus respuestas.
```
