import { taxonomy } from '@/shared/schema';
import type { DeadlineStatus, Opportunity } from '@/shared/types/domain';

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

type DeadlineFields = {
  deadline?: unknown;
  deadlineStatus?: unknown;
  [key: string]: unknown;
};

const isDeadlineStatus = (value: unknown): value is DeadlineStatus =>
  typeof value === 'string' &&
  Object.prototype.hasOwnProperty.call(taxonomy.deadlineStatuses, value);

/**
 * The deadline status, with old items handled gracefully:
 * an ISO date means `date`; a missing date means `none`; other legacy text means `unknown`.
 */
export function resolveDeadlineStatus(item: DeadlineFields): DeadlineStatus {
  const stored = isDeadlineStatus(item.deadlineStatus) ? item.deadlineStatus : 'date';
  if (stored !== 'date') return stored;
  const deadline = typeof item.deadline === 'string' ? item.deadline : '';
  if (isIsoDate(deadline)) return 'date';
  return deadline ? 'unknown' : 'none';
}

/** The short label of the deadline status ("الموعد غير معلن", "التقديم مستمر"...). */
export function deadlineStatusLabel(item: DeadlineFields): string {
  return taxonomy.deadlineStatuses[resolveDeadlineStatus(item)];
}

/** The date when confirmed, otherwise the status label. Never invents a date. */
export function formatDeadline(item: DeadlineFields): string {
  const status = resolveDeadlineStatus(item);
  if (status === 'date') return fmtDate(String(item.deadline || ''));
  return taxonomy.deadlineStatuses[status];
}

/** Full line for cards and headers: a dated deadline gets the "آخر موعد" prefix. */
export function deadlineText(item: DeadlineFields): string {
  const value = formatDeadline(item);
  return resolveDeadlineStatus(item) === 'date' ? 'آخر موعد: ' + value : value;
}

/** An "open" opportunity is shown as "ended" only when it has a confirmed date that passed. */
export function effectiveStatus(opportunity: Opportunity, todayIso: string = today()): Opportunity {
  const expired =
    opportunity.status === 'open' &&
    resolveDeadlineStatus(opportunity) === 'date' &&
    isIsoDate(opportunity.deadline) &&
    opportunity.deadline < todayIso;
  return expired ? { ...opportunity, status: 'ended' } : opportunity;
}
