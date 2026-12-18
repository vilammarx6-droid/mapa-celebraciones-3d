const DEC25_TEMPLATES = [
  ['Nochebuena y Comparsas', 'Música tradicional, luces en la plaza y celebración navideña'],
  ['Vigilia de Navidad', 'Coros vecinales, faroles de invierno y reunión del 25 de diciembre'],
  ['Plaza Navideña Viva', 'Danzas folklóricas, chocolate caliente y música en comunidad'],
  ['Feria de Luces de Diciembre', 'Artesanía navideña, pesebres iluminados y cantos nocturnos'],
  ['Noche del 25 de Diciembre', 'Brindis familiar, villancicos y paseo bajo las luces'],
];

const CALENDAR_TEMPLATES = new Map([
  [5, { md: '12-31', year: '2026', guardian: 'Papá Noel', cat: 'Grandes Capitales', title: 'Fin de Año', desc: 'Reunión al aire libre y cuenta regresiva hacia medianoche' }],
  [6, { md: '01-01', year: '2027', guardian: 'Reyes Magos', cat: 'Grandes Capitales', title: 'Año Nuevo', desc: 'Fuegos artificiales y celebración comunitaria de inicio de año' }],
  [7, { md: '01-06', year: '2027', guardian: 'Reyes Magos', cat: 'Tradición & Cultura', title: 'Bajada de Reyes', desc: 'Desfiles festivos, música callejera y dulces tradicionales' }],
  [8, { md: '02-08', year: '2027', guardian: 'Dragón Imperial', cat: 'Grandes Capitales', title: 'Festival de Faroles', desc: 'Danzas de comparsa, faroles encendidos y tambores' }],
  [9, { md: '02-14', year: '2027', guardian: 'Dragón Imperial', cat: 'Tradición & Cultura', title: 'Carnaval Popular', desc: 'Coplas alegres, serpentinas y desfiles en la plaza' }],
  [10, { md: '06-21', year: '2027', guardian: 'Guardián del Sol', cat: 'Tradición & Cultura', title: 'Fiesta del Solsticio', desc: 'Danzas al aire libre y música regional de estación' }],
  [11, { md: '07-20', year: '2027', guardian: 'Guardián del Sol', cat: 'Tradición & Cultura', title: 'Fiesta de Cosecha', desc: 'Feria gastronómica, música folklórica y encuentro cultural' }],
  [12, { md: '09-15', year: '2027', guardian: 'Guardián del Sol', cat: 'Tradición & Cultura', title: 'Festival de Tradición', desc: 'Desfiles con trajes típicos, bandas y verbena popular' }],
  [13, { md: '10-31', year: '2027', guardian: 'Espíritu Catrina', cat: 'Tradición & Cultura', title: 'Noche de Altares y Faroles', desc: 'Flores, música tradicional y velas en memoria alegre' }],
  [14, { md: '11-18', year: '2027', guardian: 'Espíritu Catrina', cat: 'Grandes Capitales', title: 'Velada de Luces de Otoño', desc: 'Encuentros nocturnos de arte, feria y música en la ciudad' }],
]);

let cachedCatalog = null;
let loadPromise = null;

function createCountryFormatter() {
  try {
    return new Intl.DisplayNames(['es'], { type: 'region' });
  } catch {
    return null;
  }
}

export async function loadWorldCatalog5000() {
  if (cachedCatalog) return cachedCatalog;
  if (!loadPromise) {
    loadPromise = fetch('/data/world-festivals-5000.json')
      .then((resp) => {
        if (!resp.ok) throw new Error('No catalog');
        return resp.json();
      })
      .then((tuples) => {
        if (!Array.isArray(tuples)) return [];
        const fmt = createCountryFormatter();
        cachedCatalog = tuples.map((row, idx) => {
          const [lat, lng, cityName, countryCode, slot] = row;
          const pais = fmt ? fmt.of(countryCode) || countryCode : countryCode;
          const sede = `${cityName}, ${pais}`;
          if (slot < 5) {
            const tpl = DEC25_TEMPLATES[slot] || DEC25_TEMPLATES[0];
            return {
              id: `w5k-${idx + 1}`,
              titulo: `${tpl[0]} en ${cityName}`,
              subtitulo: tpl[1],
              descripcionCultural: `${tpl[1]} en ${sede}`,
              distritoOSede: sede,
              pais,
              categoria: countryCode === 'PE' ? 'Tradición & Cultura' : 'Grandes Capitales',
              guardian: 'Papá Noel',
              fechaISO: '2026-12-25T20:00:00Z',
              lat,
              lng,
              colorArco: countryCode === 'PE' ? '#fbbf24' : '#38bdf8',
              energiaTotal: 0,
              totalBengalas: 0,
              isWorldCatalog: true,
            };
          }
          const cal = CALENDAR_TEMPLATES.get(slot) || CALENDAR_TEMPLATES.get(6);
          return {
            id: `w5k-${idx + 1}`,
            titulo: `${cal.title} en ${cityName}`,
            subtitulo: cal.desc,
            descripcionCultural: `${cal.desc} en ${sede}`,
            distritoOSede: sede,
            pais,
            categoria: cal.cat,
            guardian: cal.guardian,
            fechaISO: `${cal.year}-${cal.md}T18:00:00Z`,
            lat,
            lng,
            colorArco: '#22d3ee',
            energiaTotal: 0,
            totalBengalas: 0,
            isWorldCatalog: true,
          };
        });
        return cachedCatalog;
      })
      .catch(() => []);
  }
  return loadPromise;
}

/**
 * Merges live Firestore festivities (priority, preserving /admin edits and energiaTotal)
 * with the static 5,000-location catalog in memory with zero extra Firestore reads.
 */
export function mergeFirestoreWithCatalog(firestoreItems = [], catalog5000 = []) {
  if (!catalog5000.length) return firestoreItems;
  const seenKey = new Set();
  for (const f of firestoreItems) {
    const cityHead = String(f.distritoOSede || '').split(',')[0].trim().toLowerCase();
    const coordKey = `${Number(f.lat).toFixed(1)},${Number(f.lng).toFixed(1)}`;
    seenKey.add(`${cityHead}::${String(f.fechaISO || '').slice(0, 10)}`);
    seenKey.add(coordKey);
  }
  const extra = catalog5000.filter((item) => {
    const cityHead = String(item.distritoOSede || '').split(',')[0].trim().toLowerCase();
    const coordKey = `${Number(item.lat).toFixed(1)},${Number(item.lng).toFixed(1)}`;
    return !seenKey.has(`${cityHead}::${item.fechaISO.slice(0, 10)}`) && !seenKey.has(coordKey);
  });
  return [...firestoreItems, ...extra];
}
