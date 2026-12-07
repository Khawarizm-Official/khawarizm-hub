/** Sets the value of an uncontrolled input and tells the form (React and our listeners) about it. */
export function setInputValue(input: HTMLInputElement | HTMLTextAreaElement, value: string): void {
  const prototype = input instanceof HTMLTextAreaElement ? HTMLTextAreaElement : HTMLInputElement;
  Object.getOwnPropertyDescriptor(prototype.prototype, 'value')?.set?.call(input, value);
  input.dispatchEvent(new Event('input', { bubbles: true }));
}

/** `YYYY-MM-DD` of today plus `days` (local time, what a date input expects). */
export function isoDateFromToday(days: number): string {
  const date = new Date();
  date.setDate(date.getDate() + days);
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

const MS_PER_DAY = 86_400_000;

/** "باقي 5 أيام" / "انتهت من 3 أيام" for an ISO date; `null` for anything else. */
export function relativeDays(
  value: unknown,
): { label: string; late: boolean; soon: boolean } | null {
  const text = String(value || '');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return null;
  const target = new Date(text + 'T00:00:00').getTime();
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const days = Math.round((target - start.getTime()) / MS_PER_DAY);
  if (days === 0) return { label: 'النهارده آخر يوم', late: false, soon: true };
  if (days === 1) return { label: 'باقي يوم', late: false, soon: true };
  if (days > 1) return { label: `باقي ${days} يوم`, late: false, soon: days <= 7 };
  return { label: `انتهت من ${-days} يوم`, late: true, soon: false };
}
