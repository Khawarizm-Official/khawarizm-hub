import type { ArabicPluralForms } from '@/shared/lib/format';

export const OPEN_FORMS: ArabicPluralForms = {
  zero: '—',
  one: 'روابطك اتفتحت مرة واحدة',
  two: 'روابطك اتفتحت مرتين',
  few: 'روابطك اتفتحت {n} مرات',
  many: 'روابطك اتفتحت {n} مرة',
  other: 'روابطك اتفتحت {n} مرة',
};

export const OPPORTUNITY_FORMS: ArabicPluralForms = {
  zero: 'ولا فرصة',
  one: 'فرصة واحدة',
  two: 'فرصتين',
  few: '{n} فرص',
  many: '{n} فرصة',
  other: '{n} فرصة',
};

export interface ImpactLevel {
  title: string;
  nextTitle?: string;
  nextThreshold?: number;
  remaining?: number;
}

/** Maps a real unique-open count to the public impact levels. */
export function impactLevel(opens: number): ImpactLevel | null {
  if (opens >= 20) return { title: 'سفير خوارزم' };
  if (opens >= 5) {
    return {
      title: 'دليل أصحابك',
      nextTitle: 'سفير خوارزم',
      nextThreshold: 20,
      remaining: 20 - opens,
    };
  }
  if (opens >= 1) {
    return {
      title: 'فتحت أول باب',
      nextTitle: 'دليل أصحابك',
      nextThreshold: 5,
      remaining: 5 - opens,
    };
  }
  return null;
}
