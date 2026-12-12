import type { Opportunity } from '@/shared/types/domain';
import {
  boolField,
  dateField,
  defineCollection,
  imageField,
  imagesField,
  linesField,
  publishedField,
  selectField,
  textareaField,
  textField,
  urlField,
} from '../field-helpers';
import { deadlineStatusLabels, taxonomy, typeLabels } from '../taxonomy';

export const opportunities = defineCollection<Opportunity>({
  label: 'الفرص',
  singular: 'فرصة',
  icon: 'trophy',
  prefix: 'opp',
  titleField: 'title',
  badges: ['type', 'status', 'funding', 'published'],
  meta: ['org', 'deadline'],
  sections: [
    { id: 'basic', label: 'المعلومات الأساسية', hint: 'اللي الزائر بيشوفه الأول.', icon: 'cap' },
    { id: 'status', label: 'الحالة والتصنيف', icon: 'clock' },
    { id: 'details', label: 'التفاصيل', hint: 'كل بند في سطر لوحده.', icon: 'pencil' },
    { id: 'links', label: 'الروابط', icon: 'link' },
    { id: 'publish', label: 'النشر', icon: 'eye' },
  ],
  fields: [
    textField('title', 'عنوان الفرصة', {
      group: 'basic',
      required: true,
      max: 140,
      placeholder: 'مثال: منحة جوجل لتعلّم البرمجة',
    }),
    selectField('type', 'النوع', {
      group: 'basic',
      required: true,
      options: typeLabels,
      default: 'grant',
      hint: 'اختار التطوع (volunteering) للفرص التطوعية غير المدفوعة. الوظائف والتدريبات والورش ليها أنواعها، ومتنسبش فرصة تطوعية لنوع تاني.',
    }),
    textField('org', 'الجهة', {
      group: 'basic',
      max: 120,
      placeholder: 'اسم الجهة المنظمة',
      hint: 'في التطوع: اسم الجمعية أو الفريق أو المؤسسة اللي بتنظم الفرصة.',
    }),
    textareaField('summary', 'نبذة', {
      group: 'basic',
      max: 600,
      placeholder: 'فقرة واحدة قصيرة توضح الفرصة وقيمتها',
      hint: 'اكتب أهم معلومة في سطرين أو ثلاثة. لو النبذة طويلة، وزّع التفاصيل على الشروط والمميزات وخطوات التقديم بدل التكرار.',
    }),
    imageField('thumbnail', 'صورة الغلاف (اختياري)', {
      group: 'basic',
      hint: 'مش إجبارية. انسخ صورة بـ Ctrl+V أو ارفع ملف، قصّها، وهتتحفظ لما تدوس حفظ. من غير صورة بنعرض غلاف حسب النوع.',
    }),
    imagesField('gallery', 'صور إضافية (اختياري)', {
      group: 'basic',
      maxItems: 6,
      hint: 'حتى 6 صور إضافية للتفاصيل. كل صورة بتتخزن في نفس المكان الخاص بصورة الغلاف، وبتترفع لما تدوس حفظ.',
    }),
    selectField('status', 'الحالة', {
      group: 'status',
      width: 'half',
      options: taxonomy.statuses,
      default: 'open',
      hint: 'لو الموعد عدّى، الموقع بيعرضها "انتهت" تلقائيًا.',
    }),
    selectField('deadlineStatus', 'حالة الموعد', {
      group: 'status',
      required: true,
      options: deadlineStatusLabels,
      default: 'date',
      hint: 'اختار "موعد محدد" واكتب التاريخ، أو سبب عدم وجود موعد.',
    }),
    dateField('deadline', 'آخر موعد للتقديم', {
      group: 'status',
      width: 'half',
      hint: 'اكتبه بس لو الموعد محدد ومتأكد منه. غير كده سيبه فاضي.',
    }),
    selectField('country', 'الدولة', {
      group: 'status',
      width: 'half',
      options: taxonomy.countries,
      default: 'online',
    }),
    selectField('funding', 'التمويل', {
      group: 'status',
      width: 'half',
      options: taxonomy.funding,
      default: 'free',
    }),
    linesField('eligibility', 'الشروط', {
      group: 'details',
      hint: 'اكتب شروط التقديم كبنود مستقلة ومباشرة. متكرّرش معلومة موجودة في النبذة.',
    }),
    linesField('benefits', 'المميزات', {
      group: 'details',
      hint: 'اكتب فقط المزايا المهمة اللي بتتأكد من المصدر الرسمي.',
    }),
    linesField('steps', 'طريقة التقديم', {
      group: 'details',
      hint: 'رتّب الخطوات بالترتيب، وخلّي كل خطوة مستقلة وواضحة.',
    }),
    textareaField('notes', 'ملاحظات مهمة (اختياري)', {
      group: 'details',
      max: 600,
      placeholder: 'مثال: المصدر الرسمي مش موضح آخر موعد للتقديم.',
      hint: 'اكتب هنا المعلومة الناقصة أو غير الواضحة فقط. متستخدمهاش لتكرار النبذة أو الشروط.',
    }),
    urlField('applyUrl', 'رابط التقديم الرسمي', { group: 'links' }),
    urlField('sourceVideoUrl', 'رابط فيديو الفرصة على يوتيوب', { group: 'links' }),
    boolField('featured', 'مميّزة (تظهر الأول)', { group: 'publish', default: false }),
    publishedField(),
  ],
});
