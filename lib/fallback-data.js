/* Fallback content shown ONLY when the database is unreachable (local preview without Supabase, build sandbox).
   Real content lives in /admin and is served by the API/DB. All values are placeholders. */

const opportunities = [
  {
    id: 'opp-1', type: 'grant', status: 'open', country: 'egypt', funding: 'free',
    title: '[اسم الفرصة]', org: '[الجهة]', deadline: '[آخر موعد]', summary: '[وصف الفرصة]',
    eligibility: ['[شرط 1]', '[شرط 2]', '[شرط 3]'],
    benefits: ['[ميزة 1]', '[ميزة 2]', '[ميزة 3]'],
    steps: ['[الخطوة 1]', '[الخطوة 2]', '[الخطوة 3]'],
    applyUrl: '#', sourceVideoUrl: '#', updatedAt: '2026-12-03', published: true, featured: false
  },
  {
    id: 'opp-2', type: 'competition', status: 'open', country: 'arab', funding: 'free',
    title: '[اسم الفرصة]', org: '[الجهة]', deadline: '[آخر موعد]', summary: '[وصف الفرصة]',
    eligibility: ['[شرط 1]', '[شرط 2]', '[شرط 3]'],
    benefits: ['[ميزة 1]', '[ميزة 2]', '[ميزة 3]'],
    steps: ['[الخطوة 1]', '[الخطوة 2]', '[الخطوة 3]'],
    applyUrl: '#', sourceVideoUrl: '#', updatedAt: '2026-12-03', published: true, featured: false
  },
  {
    id: 'opp-3', type: 'course', status: 'soon', country: 'online', funding: 'free',
    title: '[اسم الفرصة]', org: '[الجهة]', deadline: '[آخر موعد]', summary: '[وصف الفرصة]',
    eligibility: ['[شرط 1]', '[شرط 2]', '[شرط 3]'],
    benefits: ['[ميزة 1]', '[ميزة 2]', '[ميزة 3]'],
    steps: ['[الخطوة 1]', '[الخطوة 2]', '[الخطوة 3]'],
    applyUrl: '#', sourceVideoUrl: '#', updatedAt: '2026-12-03', published: true, featured: false
  },
  {
    id: 'opp-4', type: 'workshop', status: 'open', country: 'europe', funding: 'free',
    title: '[اسم الفرصة]', org: '[الجهة]', deadline: '[آخر موعد]', summary: '[وصف الفرصة]',
    eligibility: ['[شرط 1]', '[شرط 2]', '[شرط 3]'],
    benefits: ['[ميزة 1]', '[ميزة 2]', '[ميزة 3]'],
    steps: ['[الخطوة 1]', '[الخطوة 2]', '[الخطوة 3]'],
    applyUrl: '#', sourceVideoUrl: '#', updatedAt: '2026-12-03', published: true, featured: false
  },
  {
    id: 'opp-5', type: 'grant', status: 'soon', country: 'arab', funding: 'free',
    title: '[اسم الفرصة]', org: '[الجهة]', deadline: '[آخر موعد]', summary: '[وصف الفرصة]',
    eligibility: ['[شرط 1]', '[شرط 2]', '[شرط 3]'],
    benefits: ['[ميزة 1]', '[ميزة 2]', '[ميزة 3]'],
    steps: ['[الخطوة 1]', '[الخطوة 2]', '[الخطوة 3]'],
    applyUrl: '#', sourceVideoUrl: '#', updatedAt: '2026-12-03', published: true, featured: false
  },
  {
    id: 'opp-6', type: 'competition', status: 'open', country: 'egypt', funding: 'free',
    title: '[اسم الفرصة]', org: '[الجهة]', deadline: '[آخر موعد]', summary: '[وصف الفرصة]',
    eligibility: ['[شرط 1]', '[شرط 2]', '[شرط 3]'],
    benefits: ['[ميزة 1]', '[ميزة 2]', '[ميزة 3]'],
    steps: ['[الخطوة 1]', '[الخطوة 2]', '[الخطوة 3]'],
    applyUrl: '#', sourceVideoUrl: '#', updatedAt: '2026-12-03', published: true, featured: false
  }
];

const groups = [
  { id: 'grp-1', title: 'جروب الورش', description: 'ورش وأنشطة برمجة ومشاريع مع بعض.', whatsappUrl: '#', telegramUrl: '#', members: '[عدد]', published: true, order: 100 },
  { id: 'grp-2', title: 'جروب منح اللغة الألمانية', description: 'متابعة منح ودورات اللغة الألمانية.', whatsappUrl: '#', telegramUrl: '', members: '[عدد]', published: true, order: 100 },
  { id: 'grp-3', title: '[جروب آخر]', description: 'مكان لجروب جديد.', whatsappUrl: '#', telegramUrl: '', members: '', published: true, order: 100 }
];

const activities = [
  { id: 'act-1', title: '[اسم النشاط]', status: 'active', date: '[الموعد]', published: true },
  { id: 'act-2', title: '[اسم النشاط]', status: 'soon', date: '[الموعد]', published: true }
];

const courses = [
  { id: 'crs-1', title: '[اسم الكورس]', status: 'soon', level: 'beginner', duration: '[المدة]', description: '', published: true, order: 100 },
  { id: 'crs-2', title: '[اسم الكورس]', status: 'soon', level: 'intermediate', duration: '[المدة]', description: '', published: true, order: 100 },
  { id: 'crs-3', title: '[اسم الكورس]', status: 'soon', level: 'beginner', duration: '[المدة]', description: '', published: true, order: 100 }
];

const settings = {
  links: {
    youtube: '#', official: '#', officialAbout: '#', officialServices: '#', whatsapp: '#', telegram: '#',
    facebook: '#', linkedin: '#', instagram: '#', tiktok: '#', x: '#', email: '#'
  },
  announcement: null,
  youtube: { mode: 'latest', channel: '', pinned: '', hideShorts: true }
};

export default { opportunities, groups, activities, courses, settings, live: false };
