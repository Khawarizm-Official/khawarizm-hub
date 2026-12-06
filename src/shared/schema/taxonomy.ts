import type { IconName } from '@/shared/icons';
import type { Country, Funding, OpportunityStatus, OpportunityType } from '@/shared/types/domain';
import { labelsOf } from './field-helpers';

export type OpportunityTypeStyle = {
  label: string;
  icon: IconName;
  /** Suffix of the `bg-*` chip class. */
  bg: 'yellow' | 'pink' | 'blue' | 'purple';
};

/** Labels and styles of every category value. The only place these words live. */
export const taxonomy = {
  types: {
    grant: { label: 'منحة', icon: 'cap', bg: 'yellow' },
    competition: { label: 'مسابقة', icon: 'trophy', bg: 'pink' },
    course: { label: 'كورس مجاني', icon: 'book', bg: 'blue' },
    workshop: { label: 'ورشة', icon: 'pencil', bg: 'purple' },
  } satisfies Record<OpportunityType, OpportunityTypeStyle>,
  statuses: {
    open: 'مفتوحة الآن',
    soon: 'قريبًا',
    ended: 'انتهت',
  } satisfies Record<OpportunityStatus, string>,
  countries: {
    egypt: 'مصر',
    arab: 'دول عربية',
    europe: 'أوروبا',
    online: 'أونلاين',
  } satisfies Record<Country, string>,
  funding: {
    free: 'مجانية',
    partial: 'تمويل جزئي',
    paid: 'مدفوعة',
  } satisfies Record<Funding, string>,
};

/** `type` -> display label, used as the options of the opportunity type select. */
export const typeLabels = labelsOf(taxonomy.types);
