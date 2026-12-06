import type { Opportunity } from '@/shared/types/domain';

const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export function isIsoDate(value: string | undefined | null): boolean {
  return ISO_DATE_PATTERN.test(value || '');
}

/** Formats `YYYY-MM-DD` as an Arabic long date; any other text is returned unchanged. */
export function fmtDate(date: string | undefined | null): string {
  return isIsoDate(date)
    ? new Date(date + 'T00:00:00').toLocaleDateString('ar-EG', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      })
    : date || '';
}

/** Today as `YYYY-MM-DD` in the server's local time zone. */
export function today(): string {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${now.getFullYear()}-${month}-${day}`;
}

/** An "open" opportunity whose deadline already passed is shown as "ended". */
export function effectiveStatus(opportunity: Opportunity, todayIso: string = today()): Opportunity {
  const expired =
    opportunity.status === 'open' &&
    isIsoDate(opportunity.deadline) &&
    opportunity.deadline < todayIso;
  return expired ? { ...opportunity, status: 'ended' } : opportunity;
}
