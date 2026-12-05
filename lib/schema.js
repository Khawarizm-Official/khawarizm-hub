/* Single source of truth for CONTENT STRUCTURE.
   Used by: the API (validation), the admin form builder (/admin), and the public site (labels).
   Add a field here and it appears in the admin form and is validated on the server. */
(function (root, factory) {
  var s = factory();
  if (typeof module === 'object' && module.exports) module.exports = s;
  else root.HUB_SCHEMA = s;
})(typeof self !== 'undefined' ? self : this, function () {
  function L(o) {
    var r = {};
    Object.keys(o).forEach(function (k) {
      r[k] = o[k].label || o[k];
    });
    return r;
  }
  function F(k, label, type, x) {
    var f = { k: k, label: label, type: type };
    if (x) for (var i in x) f[i] = x[i];
    return f;
  }

  var taxonomy = {
    types: {
      grant: { label: 'منحة', icon: 'cap', bg: 'yellow' },
      competition: { label: 'مسابقة', icon: 'trophy', bg: 'pink' },
      course: { label: 'كورس مجاني', icon: 'book', bg: 'blue' },
      workshop: { label: 'ورشة', icon: 'pencil', bg: 'purple' },
    },
    statuses: { open: 'مفتوحة الآن', soon: 'قريبًا', ended: 'انتهت' },
    countries: { egypt: 'مصر', arab: 'دول عربية', europe: 'أوروبا', online: 'أونلاين' },
    funding: { free: 'مجانية', partial: 'تمويل جزئي', paid: 'مدفوعة' },
  };
  var pub = F('published', 'منشور على الموقع', 'bool', {
    def: false,
    hint: 'لو مقفول، بيفضل مسودة ومش بيظهر للزوار.',
  });
  var order = F('order', 'الترتيب (الأصغر الأول)', 'number', { def: 100, min: 0, max: 9999 });

  var collections = {
    opportunities: {
      label: 'الفرص',
      singular: 'فرصة',
      icon: 'trophy',
      prefix: 'opp',
      titleField: 'title',
      badges: ['type', 'status', 'funding', 'published'],
      meta: ['org', 'deadline'],
      fields: [
        F('title', 'عنوان الفرصة', 'text', { required: true, max: 140 }),
        F('type', 'النوع', 'select', { required: true, options: L(taxonomy.types), def: 'grant' }),
        F('status', 'الحالة', 'select', {
          options: taxonomy.statuses,
          def: 'open',
          hint: 'لو الموعد عدّى، الموقع بيعرضها "انتهت" تلقائيًا.',
        }),
        F('country', 'الدولة', 'select', { options: taxonomy.countries, def: 'online' }),
        F('funding', 'التمويل', 'select', { options: taxonomy.funding, def: 'free' }),
        F('org', 'الجهة', 'text', { max: 120 }),
        F('deadline', 'آخر موعد للتقديم', 'date', { hint: 'سيبه فاضي لو مفتوحة بدون موعد.' }),
        F('summary', 'نبذة', 'textarea', { max: 1500 }),
        F('eligibility', 'الشروط', 'lines', { hint: 'كل سطر شرط.' }),
        F('benefits', 'المميزات', 'lines', { hint: 'كل سطر ميزة.' }),
        F('steps', 'طريقة التقديم', 'lines', { hint: 'كل سطر خطوة.' }),
        F('applyUrl', 'رابط التقديم الرسمي', 'url'),
        F('sourceVideoUrl', 'رابط فيديو الفرصة على يوتيوب', 'url'),
        F('featured', 'مميّزة (تظهر الأول)', 'bool', { def: false }),
        pub,
      ],
    },
    courses: {
      label: 'الكورسات',
      singular: 'كورس',
      icon: 'book',
      prefix: 'crs',
      titleField: 'title',
      badges: ['status', 'level', 'published'],
      meta: ['duration'],
      fields: [
        F('title', 'اسم الكورس', 'text', { required: true, max: 140 }),
        F('status', 'الحالة', 'select', { options: { soon: 'قريبًا', open: 'متاح' }, def: 'soon' }),
        F('level', 'المستوى', 'select', {
          options: { beginner: 'مبتدئ', intermediate: 'متوسط', advanced: 'متقدم' },
          def: 'beginner',
        }),
        F('duration', 'المدة', 'text', { max: 60 }),
        F('description', 'وصف', 'textarea', { max: 800 }),
        F('url', 'رابط الكورس (قائمة التشغيل أو الصفحة)', 'url'),
        order,
        pub,
      ],
    },
    groups: {
      label: 'الجروبات',
      singular: 'جروب',
      icon: 'users',
      prefix: 'grp',
      titleField: 'title',
      badges: ['published'],
      meta: ['members'],
      fields: [
        F('title', 'اسم الجروب', 'text', { required: true, max: 120 }),
        F('description', 'وصف', 'textarea', { max: 400 }),
        F('whatsappUrl', 'رابط واتساب', 'url'),
        F('telegramUrl', 'رابط تيليجرام', 'url'),
        F('members', 'عدد الأعضاء (نص)', 'text', { max: 30 }),
        order,
        pub,
      ],
    },
    activities: {
      label: 'الأنشطة',
      singular: 'نشاط',
      icon: 'pencil',
      prefix: 'act',
      titleField: 'title',
      badges: ['status', 'published'],
      meta: ['date'],
      fields: [
        F('title', 'اسم النشاط', 'text', { required: true, max: 140 }),
        F('status', 'الحالة', 'select', {
          options: { active: 'شغال', soon: 'قريبًا', done: 'خلص' },
          def: 'active',
        }),
        F('date', 'الموعد (نص حر)', 'text', { max: 60 }),
        F('url', 'رابط (اختياري)', 'url'),
        pub,
      ],
    },
    suggestions: {
      label: 'الاقتراحات',
      singular: 'اقتراح',
      icon: 'bulb',
      prefix: 'sug',
      titleField: 'text',
      badges: ['kind', 'status'],
      meta: ['name', 'createdAt'],
      noCreate: true,
      fields: [
        F('name', 'الاسم', 'text', { max: 80, readonly: true }),
        F('kind', 'النوع', 'select', {
          options: { idea: 'فكرة', problem: 'مشكلة', opportunity: 'فرصة نعرضها' },
          def: 'idea',
          readonly: true,
        }),
        F('text', 'الاقتراح', 'textarea', { required: true, max: 1500, readonly: true }),
        F('status', 'الحالة', 'select', {
          options: { new: 'جديد', read: 'اتقرا', done: 'اتنفذ' },
          def: 'new',
        }),
      ],
    },
  };
  var settings = {
    links: {
      label: 'الروابط والحسابات',
      fields: [
        F('youtube', 'قناة يوتيوب', 'url'),
        F('official', 'الموقع الرسمي', 'url'),
        F('officialAbout', 'صفحة "عن خوارزم" في الموقع الرسمي', 'url'),
        F('officialServices', 'صفحة "الخدمات" في الموقع الرسمي', 'url'),
        F('whatsapp', 'واتساب', 'url'),
        F('telegram', 'تيليجرام', 'url'),
        F('facebook', 'فيسبوك', 'url'),
        F('linkedin', 'لينكدإن', 'url'),
        F('instagram', 'إنستجرام', 'url'),
        F('tiktok', 'تيك توك', 'url'),
        F('x', 'إكس (تويتر)', 'url'),
        F('email', 'البريد (mailto:...)', 'url'),
      ],
    },
    announcement: {
      label: 'شريط الإعلان (أعلى كل الصفحات)',
      fields: [
        F('enabled', 'إظهار الشريط', 'bool', { def: false }),
        F('text', 'نص الإعلان', 'text', { max: 160 }),
        F('linkLabel', 'نص الزر', 'text', { max: 40 }),
        F('linkUrl', 'رابط الزر', 'url'),
        F('tone', 'اللون', 'select', {
          options: { info: 'عادي', success: 'خبر حلو', warning: 'تنبيه' },
          def: 'info',
        }),
      ],
    },
    youtube: {
      label: 'فيديو الصفحة الرئيسية',
      fields: [
        F('mode', 'الوضع', 'select', {
          options: { latest: 'دايمًا آخر فيديو نزل', pinned: 'فيديو أحدده بنفسي' },
          def: 'latest',
        }),
        F('channel', 'القناة (رابط أو @handle أو ID)', 'text', {
          max: 200,
          hint: 'سيبه فاضي لو متحط في YOUTUBE_CHANNEL_ID.',
        }),
        F('pinned', 'رابط الفيديو المثبّت أو الـ ID', 'text', { max: 200 }),
        F('hideShorts', 'تجاهل الشورتس', 'bool', { def: true }),
      ],
    },
    ai: {
      label: 'وصول الذكاء الاصطناعي (MCP)',
      fields: [
        F('enabled', 'تشغيل MCP', 'bool', {
          def: false,
          hint: 'مفتاح الطوارئ: لو مقفول، أي AI بيتقفل في وشه حتى لو معاه توكن صالح.',
        }),
      ],
    },
  };
  return { taxonomy: taxonomy, collections: collections, settings: settings };
});
