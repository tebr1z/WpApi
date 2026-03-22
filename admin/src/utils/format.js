export function formatDate(iso) {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleString('az-AZ', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  } catch {
    return String(iso);
  }
}

export function toIsoFromLocalInput(localDatetime) {
  if (!localDatetime) return null;
  return new Date(localDatetime).toISOString();
}

/** datetime-local üçün: ISO → yyyy-MM-ddTHH:mm */
export function isoToLocalInput(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
