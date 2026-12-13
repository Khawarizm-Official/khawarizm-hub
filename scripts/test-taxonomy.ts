/* Fast, dependency-free checks for the opportunity taxonomy and the category/search logic.
   Run: npm run test:taxonomy   (no server, no database) */
import assert from 'node:assert';
import { opportunityCategoryPaths, opportunityCategoryPath } from '@/shared/config/categories';
import { buildCategoryMetadata } from '@/features/opportunities/lib/build-category-metadata';
import {
  ALL,
  EMPTY_FILTERS,
  applyQueryFilters,
  filterOpportunities,
  matchesSearch,
} from '@/features/opportunities/lib/filter-opportunities';
import {
  opportunityDetailImages,
  opportunityHeroImage,
} from '@/features/opportunities/lib/opportunity-images';
import { opportunityTypeKeys, taxonomy } from '@/shared/schema';
import type { Opportunity } from '@/shared/types/domain';

const base = (patch: Partial<Opportunity>): Opportunity => ({
  id: 'opp-test',
  type: 'grant',
  status: 'open',
  country: 'online',
  funding: 'free',
  title: 'فرصة اختبار',
  org: 'جهة',
  deadline: '',
  deadlineStatus: 'unknown',
  summary: '',
  eligibility: [],
  benefits: [],
  steps: [],
  notes: '',
  applyUrl: '',
  sourceVideoUrl: '',
  thumbnail: '',
  featured: false,
  published: true,
  ...patch,
});

const volunteering = base({
  id: 'opp-vol',
  type: 'volunteering',
  title: 'مبادرة خير',
  summary: 'مساعدة الأسر في رمضان.',
});
const job = base({ id: 'opp-job', type: 'job', title: 'مطور ويب' });
const jobMentioningVolunteers = base({
  id: 'opp-job-2',
  type: 'job',
  title: 'Volunteer Coordinator',
});

let n = 0;
const ok = (name: string, fn: () => void) => {
  fn();
  n++;
  console.log('ok  ', name);
};

ok('volunteering is a first-class category with Arabic + English labels', () => {
  assert.ok(opportunityTypeKeys.includes('volunteering'));
  assert.equal(taxonomy.types.volunteering.label, 'تطوع');
  assert.equal(taxonomy.types.volunteering.labelEn, 'Volunteering');
  assert.equal(opportunityTypeKeys.length, 7);
});

ok('every category has a unique page path', () => {
  assert.equal(new Set(opportunityCategoryPaths.map((entry) => entry.path)).size, 7);
  assert.equal(opportunityCategoryPath('volunteering'), '/opportunities/type/volunteering');
});

ok('category metadata: canonical, keywords and unknown-type noindex', () => {
  const meta = buildCategoryMetadata('volunteering');
  assert.equal(meta.alternates?.canonical, '/opportunities/type/volunteering');
  assert.ok((meta.keywords as string[]).includes('Volunteering'));
  assert.ok((meta.keywords as string[]).includes('فرص تطوع'));
  const unknown = buildCategoryMetadata('not-a-category');
  assert.deepEqual(unknown.robots, { index: false, follow: false });
});

ok('search finds volunteering by Arabic and English synonyms', () => {
  for (const query of ['تطوع', 'فرص تطوع', 'أعمال تطوعية', 'برامج تطوعية', 'volunteering']) {
    assert.ok(matchesSearch(volunteering, query), query);
    assert.ok(!matchesSearch(job, query), query);
  }
});

ok('search reads the item text, not only the category', () => {
  assert.ok(matchesSearch(volunteering, 'رمضان'));
  assert.ok(matchesSearch(jobMentioningVolunteers, 'volunteer'));
  // A job that mentions volunteers stays a job: search never reclassifies.
  assert.equal(
    filterOpportunities([jobMentioningVolunteers], { ...EMPTY_FILTERS, q: 'volunteer' }).length,
    1,
  );
  assert.equal(
    filterOpportunities([jobMentioningVolunteers], { ...EMPTY_FILTERS, type: 'volunteering' })
      .length,
    0,
  );
});

ok('category filter keeps only the requested type', () => {
  const list = filterOpportunities([volunteering, job, jobMentioningVolunteers], {
    ...EMPTY_FILTERS,
    type: 'volunteering',
  });
  assert.deepEqual(
    list.map((item) => item.id),
    ['opp-vol'],
  );
  assert.equal(filterOpportunities([volunteering, job], { ...EMPTY_FILTERS, type: ALL }).length, 2);
});

ok('deep links accept volunteering and ignore unknown values', () => {
  assert.equal(applyQueryFilters('?type=volunteering', EMPTY_FILTERS).type, 'volunteering');
  assert.equal(applyQueryFilters('?type=zzz', EMPTY_FILTERS).type, ALL);
  assert.equal(applyQueryFilters('?q=%D8%AA%D8%B7%D9%88%D8%B9', EMPTY_FILTERS).q, 'تطوع');
  assert.equal(applyQueryFilters('?new=1', EMPTY_FILTERS).new, true);
});

ok('search accepts a trailing space while the user types', () => {
  const turkeyGrant = base({ title: 'منحة تركيا', org: 'جهة تركيا' });
  assert.equal(
    filterOpportunities([turkeyGrant], { ...EMPTY_FILTERS, q: 'منحة تركيا ' }).length,
    1,
  );
});

ok('square gallery images stay in the gallery instead of becoming the cover', () => {
  const squareOnly = base({ gallery: ['opportunities/square-sq.webp'] });
  assert.equal(opportunityHeroImage(squareOnly), '');
  assert.deepEqual(opportunityDetailImages(squareOnly), ['opportunities/square-sq.webp']);
  const mixed = base({
    gallery: ['opportunities/wide.webp', 'opportunities/square-sq.webp'],
  });
  assert.equal(opportunityHeroImage(mixed), 'opportunities/wide.webp');
  assert.deepEqual(opportunityDetailImages(mixed), ['opportunities/square-sq.webp']);
});

console.log(`all ${n} passed`);
