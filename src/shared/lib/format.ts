/** Small formatting and URL helpers used by server and client components. */

const SAFE_URL_PATTERN = /^(https?:\/\/|mailto:|\/|#)/;

/** Returns the URL when it is http(s), mailto, relative or an anchor; otherwise `#`. */
export function safeUrl(url: string | undefined | null): string {
  const value = url || '';
  return SAFE_URL_PATTERN.test(value) ? value : '#';
}

/** Whether a configured outbound link has a real destination. */
export function hasLink(url: string | undefined | null): boolean {
  return !!url && url !== '#';
}

/** Large counts the short way: ١٫٢ ألف. */
export function compactNumber(value: number): string {
  return new Intl.NumberFormat('ar-EG', { notation: 'compact', maximumFractionDigits: 1 }).format(value);
}

/** Values in `[brackets]` are placeholders and get a dashed style. */
export function isPlaceholder(text: unknown): boolean {
  return /^\[/.test(String(text ?? ''));
}

export function arabicNumber(value: number): string {
  return Number(value).toLocaleString('ar-EG');
}

export interface ArabicPluralForms {
  zero: string;
  one: string;
  two: string;
  few: string;
  many: string;
  other: string;
}

/** Picks the Arabic plural form for a number and replaces `{n}` with its Arabic display. */
export function pluralAr(value: number, forms: ArabicPluralForms): string {
  const number = Number(value);
  const category = new Intl.PluralRules('ar-EG').select(number);
  return forms[category].replaceAll('{n}', arabicNumber(number));
}
