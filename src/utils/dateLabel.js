const SHORT_MONTHS = [
  'ene',
  'feb',
  'mar',
  'abr',
  'may',
  'jun',
  'jul',
  'ago',
  'sep',
  'oct',
  'nov',
  'dic',
];

/**
 * Formats calendar date directly from `YYYY-MM-DD` (fechaISO.slice(0, 10))
 * without applying local browser timezone offset, preventing Sydney Jan 1 from
 * displaying as Dec 31 or Madrid Jan 6 from displaying as Jan 5 in Lima.
 */
export function formatCalendarDate(fechaISO, includeYear = false) {
  const ymd = String(fechaISO || '').slice(0, 10);
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd);
  if (!match) return ymd || '—';
  const year = match[1];
  const monthIdx = Number(match[2]) - 1;
  const day = Number(match[3]);
  const monthLabel = SHORT_MONTHS[monthIdx] || match[2];
  if (includeYear) {
    return `${String(day).padStart(2, '0')} ${monthLabel} ${year}`;
  }
  return `${day} ${monthLabel}`;
}
