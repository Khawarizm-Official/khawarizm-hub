/** An all-day Google Calendar event on the deadline, one click and no account wiring. */
export function deadlineCalendarUrl(deadline: string, title: string, url: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(deadline)) return '';
  const start = new Date(deadline + 'T00:00:00Z');
  if (Number.isNaN(start.getTime())) return '';
  const compact = (date: Date) => date.toISOString().slice(0, 10).replace(/-/g, '');
  const next = new Date(start.getTime() + 86_400_000);
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: 'آخر موعد: ' + title,
    dates: compact(start) + '/' + compact(next),
    details: url,
  });
  return 'https://calendar.google.com/calendar/render?' + params.toString();
}
