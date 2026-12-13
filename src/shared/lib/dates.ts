import { pluralAr, type ArabicPluralForms } from '@/shared/lib/format';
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

/** Today as `YYYY-MM-DD` in Cairo, independent of the server's time zone. */
export function today(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo' }).format(new Date());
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

function utcDay(value: string): number | null {
  if (!isIsoDate(value)) return null;
  const [year, month, day] = value.split('-').map(Number);
  const timestamp = Date.UTC(year, month - 1, day);
  const date = new Date(timestamp);
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }
  return timestamp;
}

/** Whole days from Cairo today to a confirmed deadline; never invents a missing date. */
export function daysLeft(item: DeadlineFields, todayIso: string = today()): number | undefined {
  if (resolveDeadlineStatus(item) !== 'date') return undefined;
  const deadline = utcDay(String(item.deadline || ''));
  const start = utcDay(todayIso);
  if (deadline === null || start === null) return undefined;
  const difference = Math.round((deadline - start) / (24 * 60 * 60 * 1000));
  return difference >= 0 ? difference : undefined;
}

export const DAYS_LEFT_FORMS: ArabicPluralForms = {
  zero: 'باقي النهارده',
  one: 'باقي يوم',
  two: 'باقي يومين',
  few: 'باقي {n} أيام',
  many: 'باقي {n} يوم',
  other: 'باقي {n} يوم',
};

/** The short countdown label shown on cards and detail pages. */
export function daysLeftLabel(days: number): string {
  return pluralAr(days, DAYS_LEFT_FORMS);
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
