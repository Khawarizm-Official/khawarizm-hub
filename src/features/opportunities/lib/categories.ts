import type { OpportunityType } from '@/shared/types/domain';

/* Arabic public copy and search keywords of each category page. The taxonomy stays the single
   source of the labels/icons; this file only adds the page-level SEO wording. */

export interface CategoryCopy {
  /** `<title>` and `<h1>` of the category page. */
  title: string;
  /** Meta description + intro line. */
  description: string;
  /** Extra search keywords (Arabic + English); the taxonomy synonyms are added too. */
  keywords: string[];
}

export const categoryCopy: Record<OpportunityType, CategoryCopy> = {
  grant: {
    title: 'المنح',
    description:
      'منح دراسية وتدريبية مجانية أو ممولة، مع الشروط وآخر موعد وطريقة التقديم والرابط الرسمي.',
    keywords: ['منح', 'منحة دراسية', 'منح ممولة', 'scholarship', 'scholarships', 'grant'],
  },
  competition: {
    title: 'المسابقات',
    description: 'مسابقات وجوائز في البرمجة والتصميم وغيرها، مع الشروط والمواعيد وطريقة المشاركة.',
    keywords: ['مسابقات', 'مسابقة', 'جوائز', 'competition', 'competitions', 'contest'],
  },
  course: {
    title: 'الكورسات المجانية',
    description: 'كورسات مجانية أونلاين أو حضوري، مع المدة والمستوى وطريقة الالتحاق.',
    keywords: ['كورسات مجانية', 'كورس', 'دورات', 'free courses', 'courses'],
  },
  workshop: {
    title: 'الورش',
    description: 'ورش تدريبية عملية في البرمجة وغيرها، مع المواعيد وطريقة التسجيل.',
    keywords: ['ورش', 'ورشة تدريبية', 'workshops', 'workshop'],
  },
  internship: {
    title: 'التدريبات',
    description: 'فرص تدريب وانترنشيب للطلاب والخريجين، مع الشروط ومدة التدريب وطريقة التقديم.',
    keywords: ['تدريب', 'انترنشيب', 'internship', 'internships', 'training'],
  },
  job: {
    title: 'الوظائف',
    description: 'وظائف وفرص عمل، مع المتطلبات وطريقة التقديم والرابط الرسمي للإعلان.',
    keywords: ['وظائف', 'فرص عمل', 'jobs', 'job', 'vacancies'],
  },
  volunteering: {
    title: 'فرص التطوع',
    description:
      'فرص تطوع وبرامج تطوعية وأعمال تطوعية وخدمة مجتمعية، مع الشروط والمدة وطريقة التقديم.',
    keywords: [
      'تطوع',
      'فرص تطوع',
      'أعمال تطوعية',
      'برامج تطوعية',
      'خدمة المجتمع',
      'volunteering',
      'volunteer opportunities',
      'volunteer programs',
      'volunteer work',
    ],
  },
};
