export function formatUzDate(isoDate?: string | null): string {
  if (!isoDate) return '—';
  const trimmed = isoDate.trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(trimmed)) {
    const [y, m, d] = trimmed.slice(0, 10).split('-');
    return `${d}.${m}.${y}`;
  }
  const dObj = new Date(trimmed);
  if (Number.isNaN(dObj.getTime())) return trimmed;
  const dd = String(dObj.getDate()).padStart(2, '0');
  const mm = String(dObj.getMonth() + 1).padStart(2, '0');
  const yyyy = dObj.getFullYear();
  return `${dd}.${mm}.${yyyy}`;
}

export function formatUzTimestamp(ts: unknown): string {
  if (!ts) return '—';
  try {
    let date: Date;
    if (
      typeof ts === 'object' &&
      ts !== null &&
      'toDate' in ts &&
      typeof (ts as { toDate: () => Date }).toDate === 'function'
    ) {
      date = (ts as { toDate: () => Date }).toDate();
    } else if (typeof ts === 'string' || typeof ts === 'number') {
      date = new Date(ts);
    } else if (ts instanceof Date) {
      date = ts;
    } else {
      return '—';
    }
    if (Number.isNaN(date.getTime())) return '—';
    const dd = String(date.getDate()).padStart(2, '0');
    const mm = String(date.getMonth() + 1).padStart(2, '0');
    const yyyy = date.getFullYear();
    const hh = String(date.getHours()).padStart(2, '0');
    const min = String(date.getMinutes()).padStart(2, '0');
    return `${dd}.${mm}.${yyyy} ${hh}:${min}`;
  } catch {
    return '—';
  }
}

export function isCertificateExpired(expiryDate?: string | null): boolean {
  if (!expiryDate || !expiryDate.trim()) return false;
  const todayIso = new Date().toISOString().slice(0, 10);
  return expiryDate.trim().slice(0, 10) < todayIso;
}

export function sanitizeEmailDocId(email: string): string {
  return email.trim().toLowerCase().replace(/[^a-z0-9]/g, '_');
}

export function makeSafeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now()}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '_');
}
