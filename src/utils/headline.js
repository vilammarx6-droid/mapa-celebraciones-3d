/**
 * Returns the warm seasonal question headline and subtitle for the current date,
 * unless overridden by an administrator configuration in Firestore (`config/portada`).
 */
export function resolvePortadaCopy(portadaConfig, nowDate = new Date()) {
  const customTitulo = String(portadaConfig?.tituloPersonalizado || '').trim();
  const customSubtitulo = String(portadaConfig?.subtituloPersonalizado || '').trim();

  const month = nowDate.getMonth() + 1;
  const day = nowDate.getDate();

  let defaultTitulo = '¿Y qué están celebrando hoy en otros lugares del mundo?';
  if ((month === 12 && day >= 28) || (month === 1 && day <= 2)) {
    defaultTitulo = '¿Y cómo reciben el Año Nuevo en otros rincones?';
  } else if (month === 12) {
    defaultTitulo = '¿Y cómo celebran la Navidad en otros lugares?';
  }

  const defaultSubtitulo =
    'Gira el planeta, toca cualquiera de las luces para descubrir costumbres reales o envía una bengala desde tu ciudad';

  return {
    titulo: customTitulo || defaultTitulo,
    subtitulo: customSubtitulo || defaultSubtitulo,
    defaultTitulo,
    defaultSubtitulo,
  };
}
