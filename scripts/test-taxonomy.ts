/* Fast, dependency-free checks for the opportunity taxonomy and the category/search logic.
   Run: bun run test:taxonomy   (no server, no database) */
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
import { buildApiBundle, buildSiteData } from '@/server/content/public-bundle';
import { runSample } from '@/features/home/lib/playground';
import { deadlineCalendarUrl } from '@/features/opportunities/lib/calendar';
import { parseSaved } from '@/features/saved/saved-store';
import { buildBadges, impactLevel } from '@/features/pulse';
import { nextUnlock, parseSeen } from '@/features/pulse/unlocks';
import {
  apiFailureMessage,
  lessonsFromApiPage,
  parsePlaylistId,
  starterNote,
} from '@/server/youtube/playlist';
import { pluralAr } from '@/shared/lib/format';
import { syncLessons } from '@/shared/lib/lessons';
import { toChannelStats } from '@/server/youtube/stats';
import { isNewOpportunity } from '@/shared/lib/opportunity-freshness';
import {
  isOwnSharedArrival,
  readSharedId,
  shouldShowAfterApplyNudge,
  withoutShareParam,
} from '@/features/share';
import {
  isAbortError,
  runNativeShare,
  shareText,
  shareUrl,
  supportsNativeShare,
  telegramShareUrl,
  whatsappShareUrl,
} from '@/shared/lib/share';
import { getVisitorState, isShareId, isVisitorId, markVisitorShared } from '@/shared/lib/visitor';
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

ok('daysLeft is derived only for confirmed, non-ended deadlines', () => {
  const opportunities = [
    base({
      id: 'opp-today',
      deadline: '2026-12-13',
      deadlineStatus: 'date',
    }),
    base({
      id: 'opp-week',
      deadline: '2026-12-20',
      deadlineStatus: 'date',
    }),
    base({
      id: 'opp-past',
      deadline: '2026-12-12',
      deadlineStatus: 'date',
    }),
    base({
      id: 'opp-ended',
      status: 'ended',
      deadline: '2026-12-20',
      deadlineStatus: 'date',
    }),
    base({
      id: 'opp-rolling',
      deadlineStatus: 'rolling',
      deadline: '',
    }),
  ];
  const data = buildSiteData(
    {
      settings: {},
      opportunities,
      courses: [],
      groups: [],
      activities: [],
    },
    '2026-12-13',
  );
  const byId = new Map(data.opportunities.map((opportunity) => [opportunity.id, opportunity]));
  assert.equal(byId.get('opp-today')?.daysLeft, 0);
  assert.equal(byId.get('opp-week')?.daysLeft, 7);
  assert.equal(byId.get('opp-past')?.status, 'ended');
  assert.equal(byId.get('opp-past')?.daysLeft, undefined);
  assert.equal(byId.get('opp-ended')?.daysLeft, undefined);
  assert.equal(byId.get('opp-rolling')?.daysLeft, undefined);
});

ok('the site bundle keeps ended opportunities last without changing the API order', () => {
  const opportunities = [
    base({
      id: 'opp-ended-first',
      status: 'ended',
      featured: true,
      updatedAt: '2026-12-12T00:00:00.000Z',
      deadline: '2099-12-12',
      deadlineStatus: 'date',
    }),
    base({
      id: 'opp-featured',
      featured: true,
      updatedAt: '2026-12-01T00:00:00.000Z',
    }),
    base({
      id: 'opp-recent',
      updatedAt: '2026-12-10T00:00:00.000Z',
    }),
  ];
  const raw = {
    settings: {},
    opportunities,
    courses: [],
    groups: [],
    activities: [],
  };
  assert.deepEqual(
    buildSiteData(raw, '2026-12-13').opportunities.map((opportunity) => opportunity.id),
    ['opp-featured', 'opp-recent', 'opp-ended-first'],
  );
  assert.deepEqual(
    buildApiBundle(raw).opportunities.map((opportunity) => opportunity.id),
    ['opp-ended-first', 'opp-recent', 'opp-featured'],
  );
});

ok('new filtering uses the publication time and the previous visit', () => {
  const previousVisit = Date.parse('2026-12-10T00:00:00.000Z');
  const fresh = base({
    id: 'opp-fresh',
    createdAt: '2026-12-01T00:00:00.000Z',
    publishedAt: '2026-12-11T00:00:00.000Z',
  });
  const stale = base({
    id: 'opp-stale',
    createdAt: '2026-12-02T00:00:00.000Z',
    publishedAt: '2026-12-09T00:00:00.000Z',
  });
  assert.equal(isNewOpportunity(fresh, previousVisit), true);
  assert.equal(isNewOpportunity(stale, previousVisit), false);
  assert.deepEqual(
    filterOpportunities([fresh, stale], { ...EMPTY_FILTERS, new: true }, 0, previousVisit).map(
      (opportunity) => opportunity.id,
    ),
    ['opp-fresh'],
  );
});

ok('Arabic plural forms cover zero, one, two, few, many and other', () => {
  const forms = {
    zero: 'zero',
    one: 'one',
    two: 'two',
    few: 'few:{n}',
    many: 'many:{n}',
    other: 'other:{n}',
  };
  assert.equal(pluralAr(0, forms), 'zero');
  assert.equal(pluralAr(1, forms), 'one');
  assert.equal(pluralAr(2, forms), 'two');
  assert.equal(pluralAr(3, forms), 'few:٣');
  assert.equal(pluralAr(11, forms), 'many:١١');
  assert.equal(pluralAr(100, forms), 'other:١٠٠');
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

ok('share URL keeps the opportunity id and optional public sharing id', () => {
  assert.equal(shareUrl('opp-123'), 'https://khawarizmhub.vercel.app/opportunities/opp-123');
  assert.equal(
    shareUrl('opp/with space', 'abc123xyz789'),
    'https://khawarizmhub.vercel.app/opportunities/opp%2Fwith%20space?s=abc123xyz789',
  );
});

ok('share text includes real deadline and omits missing or placeholder organisations', () => {
  const dated = base({
    title: 'منحة تطوير',
    org: 'مركز خوارزم',
    deadline: '2027-05-01',
    deadlineStatus: 'date',
  });
  const datedText = shareText(dated);
  assert.ok(datedText.startsWith('لقيت الفرصة دي وافتكرتك:\n*منحة تطوير*'));
  assert.ok(datedText.includes('\nالجهة: مركز خوارزم\n'));
  assert.ok(datedText.includes('آخر موعد:'));
  assert.ok(datedText.endsWith('التفاصيل وطريقة التقديم:'));
  assert.ok(!datedText.includes('https://'));

  const rolling = base({ org: '', deadlineStatus: 'rolling', deadline: '' });
  const rollingText = shareText(rolling);
  assert.ok(rollingText.includes('التقديم مستمر'));
  assert.ok(!rollingText.includes('الجهة:'));
  const placeholder = base({ org: '[اسم الجهة]', deadlineStatus: 'rolling', deadline: '' });
  assert.ok(!shareText(placeholder).includes('الجهة:'));
});

ok('WhatsApp and Telegram links encode Arabic text, URL and newlines', () => {
  const text = 'فرصة جديدة\nللي محتاجها';
  const url = 'https://khawarizmhub.vercel.app/opportunities/opp-1?s=abc123xyz789';
  const whatsapp = whatsappShareUrl(text, url);
  assert.ok(whatsapp.startsWith('https://wa.me/?text='));
  assert.equal(
    decodeURIComponent(whatsapp.slice('https://wa.me/?text='.length)),
    text + '\n' + url,
  );

  const telegram = telegramShareUrl(text, url);
  assert.ok(telegram.startsWith('https://t.me/share/url?url='));
  assert.ok(telegram.includes('&text='));
  assert.ok(decodeURIComponent(telegram).includes(text));
  assert.ok(decodeURIComponent(telegram).includes(url));
});

ok('native sharing is detected only when the browser exposes share()', () => {
  assert.equal(supportsNativeShare({ share: () => undefined }), true);
  assert.equal(supportsNativeShare({}), false);
  assert.equal(supportsNativeShare(null), false);
});

ok('visitor ids are validated and state updates replace the snapshot', () => {
  const stored = new Map<string, string>([
    ['kh.vid', 'invalid-private-id'],
    ['kh.sid', 'invalid-public-id'],
  ]);
  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    value: {
      localStorage: {
        getItem: (key: string) => stored.get(key) ?? null,
        setItem: (key: string, value: string) => stored.set(key, value),
      },
    },
  });

  const visitor = getVisitorState();
  assert.ok(isVisitorId(visitor.vid));
  assert.ok(isShareId(visitor.sid));
  assert.notEqual(visitor.vid, 'invalid-private-id');
  assert.notEqual(visitor.sid, 'invalid-public-id');

  const before = getVisitorState();
  markVisitorShared('opp-test');
  const after = getVisitorState();
  assert.notStrictEqual(after, before);
  assert.deepEqual(after.shared, ['opp-test']);
});

ok('shared arrival accepts only a valid public id and removes only that parameter', () => {
  const url = 'https://khawarizmhub.vercel.app/opportunities/opp-1?s=abc123xyz789&q=grant#apply';
  assert.equal(readSharedId(url), 'abc123xyz789');
  assert.equal(readSharedId(url.replace('abc123xyz789', 'INVALID')), null);
  assert.equal(withoutShareParam(url), '/opportunities/opp-1?q=grant#apply');
  assert.equal(isOwnSharedArrival('abc123xyz789', 'abc123xyz789'), true);
  assert.equal(isOwnSharedArrival('abc123xyz789', 'other456789abc'), false);
});

ok('the after-apply nudge waits, then respects shared and nudged state', () => {
  const base = {
    id: 'opp-test',
    at: 1000,
    now: 9000,
    shared: [] as string[],
    nudged: [] as string[],
  };
  assert.equal(shouldShowAfterApplyNudge(base), false);
  assert.equal(shouldShowAfterApplyNudge({ ...base, now: 9001 }), true);
  assert.equal(shouldShowAfterApplyNudge({ ...base, now: 9001, shared: ['opp-test'] }), false);
  assert.equal(shouldShowAfterApplyNudge({ ...base, now: 9001, nudged: ['opp-test'] }), false);
});

ok('impact levels use real thresholds and stop at the top level', () => {
  assert.equal(impactLevel(0), null);
  assert.deepEqual(impactLevel(1), {
    title: 'فتحت أول باب',
    nextTitle: 'دليل أصحابك',
    nextThreshold: 5,
    remaining: 4,
  });
  assert.deepEqual(impactLevel(5), {
    title: 'دليل أصحابك',
    nextTitle: 'سفير خوارزم',
    nextThreshold: 20,
    remaining: 15,
  });
  assert.deepEqual(impactLevel(20), { title: 'سفير خوارزم' });
});

ok('badges are earned only from real facts', () => {
  const none = buildBadges({ visited: false, returning: false, shared: 0, opens: 0 });
  assert.equal(none.filter((badge) => badge.earned).length, 0);
  const some = buildBadges({ visited: true, returning: false, rank: 3, shared: 1, opens: 5 });
  assert.deepEqual(
    some.filter((badge) => badge.earned).map((badge) => badge.id),
    ['welcome', 'early', 'sharer', 'door', 'guide'],
  );
});

ok('playlist import: ids, notes and unavailable videos', () => {
  const id = 'PLabcdefghij1234';
  assert.equal(parsePlaylistId('https://www.youtube.com/playlist?list=' + id), id);
  assert.equal(parsePlaylistId('https://youtu.be/dQw4w9WgXcQ?list=' + id), id);
  assert.equal(parsePlaylistId(id), id);
  assert.equal(parsePlaylistId('https://youtu.be/dQw4w9WgXcQ'), null);
  assert.equal(starterNote('https://x.y\n00:00 مقدمة\n\nهنتعلم المتغيرات\nسطر'), 'هنتعلم المتغيرات');
  assert.deepEqual(
    lessonsFromApiPage({
      items: [
        { snippet: { title: 'Private video', resourceId: { videoId: 'aaaaaaaaaaa' } } },
        { snippet: { title: 'درس', description: '', resourceId: { videoId: 'bbbbbbbbbbb' } } },
      ],
    }),
    [{ videoId: 'bbbbbbbbbbb', title: 'درس', note: '' }],
  );
});

ok('an aborted native share is never treated as a successful share', async () => {
  assert.equal(isAbortError({ name: 'AbortError' }), true);
  assert.equal(isAbortError(new Error('failed')), false);
  assert.equal(await runNativeShare(async () => undefined), 'shared');
  assert.equal(
    await runNativeShare(async () => {
      throw { name: 'AbortError' };
    }),
    'cancelled',
  );
  assert.equal(
    await runNativeShare(async () => {
      throw new Error('failed');
    }),
    'failed',
  );
});

ok('home playground prints what the code on screen says', () => {
  const values = { name: '  ', hours: 1, times: 9 };
  assert.match(runSample('vars', values)[0], /بطل/);
  assert.match(runSample('vars', { ...values, name: 'منى' })[0], /منى/);
  assert.notEqual(runSample('if', values)[0], runSample('if', { ...values, hours: 2 })[0]);
  assert.equal(runSample('loop', values).length, 5);
});

ok('list filters: free, closing this week and nearest deadline first', () => {
  const item = (id: string, funding: string, daysLeft?: number, status = 'open') =>
    ({ id, funding, daysLeft, status, type: 'grant', title: id }) as unknown as Opportunity;
  const items = [item('a', 'paid', 30), item('b', 'free'), item('c', 'free', 3), item('d', 'free', 2, 'ended')];
  const ids = (patch: object) =>
    filterOpportunities(items, { ...EMPTY_FILTERS, ...patch }).map((entry) => entry.id).join('');
  assert.equal(ids({ free: true }), 'bcd');
  assert.equal(ids({ week: true }), 'c');
  assert.equal(ids({ sort: 'deadline' }), 'cabd');
});

ok('deadline calendar link is a one-day event across month ends', () => {
  const url = deadlineCalendarUrl('2026-12-31', 'منحة', 'https://x.test/a');
  assert.match(url, /dates=20261231%2F20270101/);
  assert.equal(deadlineCalendarUrl('', 'منحة', ''), '');
});

ok('saved list survives broken or foreign storage', () => {
  assert.deepEqual(parseSaved('not json'), []);
  assert.deepEqual(parseSaved('{"a":1}'), []);
  assert.equal(parseSaved('[null,1,{"id":"a","title":"t"}]').length, 1);
});

ok('a refused YouTube request names what to fix', () => {
  const body = (reason: string) => ({ error: { details: [{ reason }] } });
  assert.match(apiFailureMessage(400, body('API_KEY_INVALID')), /غلط/);
  assert.match(apiFailureMessage(403, body('API_KEY_HTTP_REFERRER_BLOCKED')), /None/);
  assert.match(apiFailureMessage(403, body('SERVICE_DISABLED')), /متفعّلة/);
  assert.match(apiFailureMessage(403, { error: { errors: [{ reason: 'quotaExceeded' }] } }), /الحصة|حصة/);
  assert.match(apiFailureMessage(500, null), /500/);
});

ok('playlist sync keeps written notes and follows the list order', () => {
  const lesson = (videoId: string, note = '') => ({ videoId, title: videoId, note });
  const saved = [lesson('b', 'شرحي'), lesson('hand')];
  const live = [lesson('a'), lesson('b', 'من يوتيوب'), lesson('c')];
  const followed = syncLessons(saved, live, true);
  assert.equal(followed.map((item) => item.videoId).join(), 'a,b,c,hand');
  assert.equal(followed[1].note, 'شرحي');
  assert.equal(syncLessons(saved, live, false).map((item) => item.videoId).join(), 'b,hand,a,c');
});

ok('channel numbers respect a hidden subscriber count', () => {
  assert.equal(toChannelStats(undefined), null);
  assert.deepEqual(
    toChannelStats({ statistics: { hiddenSubscriberCount: true, viewCount: '10', videoCount: '2' } }),
    { subscribers: null, views: 10, videos: 2 },
  );
});

ok('each important badge is celebrated once, quiet ones never', () => {
  const badges = buildBadges({ visited: true, returning: true, shared: 1, opens: 1 });
  assert.equal(nextUnlock(badges, [])?.id, 'sharer');
  assert.equal(nextUnlock(badges, ['sharer'])?.id, 'door');
  assert.equal(nextUnlock(badges, ['sharer', 'door']), null);
  assert.deepEqual(parseSeen('broken'), []);
});

console.log(`all ${n} passed`);

/* ---- Markdown renderer for lesson descriptions: safe by construction ---- */
{
  const { renderToStaticMarkup } = await import('react-dom/server');
  const { createElement } = await import('react');
  const { Markdown } = await import('@/shared/lib/markdown');
  const html = renderToStaticMarkup(
    createElement(Markdown, {
      text: [
        '## عنوان',
        'نص **عريض** و `code` و [رابط](https://example.com)',
        '[خطر](javascript:alert(1)) <script>x</script>',
        '- واحد',
        '- اتنين',
        '```go',
        'fmt.Println("<hi>")',
        '```',
        '| أ | ب |',
        '|---|---|',
        '| 1 | 2 |',
      ].join('\n'),
    }),
  );
  assert.match(html, /<h4>عنوان<\/h4>/);
  assert.match(html, /<strong>عريض<\/strong>/);
  assert.match(html, /<a href="https:\/\/example\.com"/);
  assert.ok(!/href="javascript/i.test(html), 'unsafe links are not linked');
  assert.ok(!/<script/i.test(html), 'raw HTML is escaped');
  assert.match(html, /<pre dir="ltr" data-lang="go"/);
  assert.match(html, /&lt;hi&gt;/);
  assert.match(html, /<li>واحد<\/li>/);
  assert.match(html, /<th>أ<\/th>/);
  console.log('ok   markdown: headings, lists, tables, code blocks; unsafe links and HTML neutralised');
}
