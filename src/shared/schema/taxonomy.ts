import type { IconName } from '@/shared/icons';
import type {
  Country,
  DeadlineStatus,
  Funding,
  OpportunityStatus,
  OpportunityType,
} from '@/shared/types/domain';
import { labelsOf } from './field-helpers';

export type OpportunityTypeStyle = {
  /** Arabic display label (the public site is Arabic/RTL). */
  label: string;
  /** English display label: used by the AI/MCP layer and by SEO keywords. */
  labelEn: string;
  icon: IconName;
  /** Suffix of the `bg-*` chip class. */
  bg: 'yellow' | 'pink' | 'blue' | 'purple' | 'green' | 'teal';
  /**
   * Search synonyms (Arabic + English). A query that matches one of them also matches
   * opportunities of this category, so "فرص تطوع" finds volunteering even when the
   * announcement never uses the exact word. Classification itself stays `type`-based.
   */
  keywords: readonly string[];
};

/** Labels and styles of every category value. The only place these words live. */
export const taxonomy = {
  types: {
    grant: {
      label: 'منحة',
      labelEn: 'Scholarship',
      icon: 'cap',
      bg: 'yellow',
      keywords: ['منحة', 'منح', 'scholarship', 'scholarships', 'grant', 'grants'],
    },
    competition: {
      label: 'مسابقة',
      labelEn: 'Competition',
      icon: 'trophy',
      bg: 'pink',
      keywords: ['مسابقة', 'مسابقات', 'competition', 'competitions', 'contest'],
    },
    course: {
      label: 'كورس مجاني',
      labelEn: 'Free course',
      icon: 'book',
      bg: 'blue',
      keywords: ['كورس', 'كورسات', 'دورة', 'دورات', 'course', 'courses'],
    },
    workshop: {
      label: 'ورشة',
      labelEn: 'Workshop',
      icon: 'pencil',
      bg: 'purple',
      keywords: ['ورشة', 'ورش', 'workshop', 'workshops'],
    },
    internship: {
      label: 'تدريب',
      labelEn: 'Internship',
      icon: 'users',
      bg: 'green',
      keywords: ['تدريب', 'تدريبات', 'انترنشيب', 'internship', 'internships', 'training'],
    },
    job: {
      label: 'وظيفة',
      labelEn: 'Job',
      icon: 'briefcase',
      bg: 'blue',
      keywords: ['وظيفة', 'وظائف', 'شغل', 'job', 'jobs', 'vacancy', 'vacancies'],
    },
    volunteering: {
      label: 'تطوع',
      labelEn: 'Volunteering',
      icon: 'heart',
      bg: 'teal',
      keywords: [
        'تطوع',
        'التطوع',
        'فرص تطوع',
        'فرص التطوع',
        'عمل تطوعي',
        'أعمال تطوعية',
        'اعمال تطوعية',
        'برامج تطوعية',
        'برنامج تطوعي',
        'خدمة المجتمع',
        'خدمة مجتمعية',
        'volunteer',
        'volunteers',
        'volunteering',
        'volunteer opportunity',
        'volunteer opportunities',
        'volunteer program',
        'volunteer programs',
        'volunteer work',
      ],
    },
  } satisfies Record<OpportunityType, OpportunityTypeStyle>,
  statuses: {
    open: 'مفتوحة الآن',
    soon: 'قريبًا',
    ended: 'انتهت',
  } satisfies Record<OpportunityStatus, string>,
  deadlineStatuses: {
    date: 'موعد محدد',
    not_announced: 'الموعد غير معلن',
    unknown: 'الموعد غير معروف',
    rolling: 'التقديم مستمر',
    none: 'مفيش موعد نهائي',
  } satisfies Record<DeadlineStatus, string>,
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

/** `deadlineStatus` -> display label, used as the options of the deadline select. */
export const deadlineStatusLabels = labelsOf(taxonomy.deadlineStatuses);

/** Every category key, in display order. */
export const opportunityTypeKeys = Object.keys(taxonomy.types) as OpportunityType[];

export function isOpportunityType(value: string): value is OpportunityType {
  return Object.prototype.hasOwnProperty.call(taxonomy.types, value);
}
