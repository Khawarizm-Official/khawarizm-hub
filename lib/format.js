/* Small shared formatting/URL helpers used by server and client components. */

export function esc(s) {
  return String(s == null ? '' : s).replace(
    /[&<>"]/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c],
  );
}

export function safeUrl(u) {
  return /^(https?:\/\/|mailto:|\/|#)/.test(u || '') ? u : '#';
}

export function isPlaceholder(t) {
  return /^\[/.test(String(t == null ? '' : t));
}

export function fmtDate(d) {
  return /^\d{4}-\d{2}-\d{2}$/.test(d || '')
    ? new Date(d + 'T00:00:00').toLocaleDateString('ar-EG', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      })
    : d || '';
}

export function today() {
  const d = new Date();
  return (
    d.getFullYear() +
    '-' +
    String(d.getMonth() + 1).padStart(2, '0') +
    '-' +
    String(d.getDate()).padStart(2, '0')
  );
}

export function effectiveStatus(o) {
  return o &&
    o.status === 'open' &&
    /^\d{4}-\d{2}-\d{2}$/.test(o.deadline || '') &&
    o.deadline < today()
    ? Object.assign({}, o, { status: 'ended' })
    : o;
}

export function rank(a, b) {
  return (
    (b.featured ? 1 : 0) - (a.featured ? 1 : 0) ||
    String(b.updatedAt || '').localeCompare(String(a.updatedAt || ''))
  );
}

export const byDate = (a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || ''));
export const byOrder = (a, b) => (a.order || 0) - (b.order || 0);

export function arabicNumber(n) {
  return Number(n).toLocaleString('ar-EG');
}
