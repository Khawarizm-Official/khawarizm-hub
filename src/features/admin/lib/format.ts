/** Short Arabic date for list meta; anything that is not an ISO date is returned unchanged. */
export function formatShortDate(value: unknown): string {
  const text = value == null ? '' : String(value);
  return /^\d{4}-\d{2}-\d{2}/.test(text)
    ? new Date(text).toLocaleDateString('ar-EG', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      })
    : text;
}

/** Short Arabic date and time, or a dash when there is no value. */
export function formatDateTime(value: string | undefined): string {
  return value
    ? new Date(value).toLocaleString('ar-EG', { dateStyle: 'short', timeStyle: 'short' })
    : '—';
}

/** Today as `YYYY-MM-DD` in UTC (the day tokens count their quota against). */
export function todayUtc(): string {
  return new Date().toISOString().slice(0, 10);
}
