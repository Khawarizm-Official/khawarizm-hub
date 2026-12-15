/* Integration test: starts scripts/api-server.ts on a free port with a temp store, then exercises auth, CRUD, public bundle, suggestions, settings, YouTube parsing.
   Run: bun run test:api   (no network needed; live YouTube fetch is not covered) */
import assert from 'node:assert';
import { spawn } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createPostgrestMock } from './mock-postgrest';
import { buildApiBundle } from '@/server/content/public-bundle';
import type { RawPublicBundle } from '@/server/db/types';
import {
  downloadImage,
  type ImageTransport,
  type RemoteImageResponse,
} from '@/server/media/remote-image';
import { parseFeed, parseVideoId } from '@/server/youtube';

// Test responses are asserted at runtime, so their shape is deliberately loose.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Json = any;
interface CallOptions {
  cookie?: boolean;
  csrf?: boolean;
  /** Defaults to the API origin; `null` omits Origin and a string sends a custom origin. */
  origin?: string | null;
  userAgent?: string;
}
const PORT = 3900 + Math.floor(Math.random() * 90),
  BASE = 'http://localhost:' + PORT,
  tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'hub-'));
const BACKEND = process.env.TEST_BACKEND === 'mock' ? 'mock' : 'file',
  MOCKPORT = 3990 + Math.floor(Math.random() * 9),
  SB =
    BACKEND === 'mock'
      ? { url: 'http://localhost:' + MOCKPORT, key: 'sb_secret_test-key' }
      : { url: '', key: '' };
const mock = BACKEND === 'mock' ? createPostgrestMock(MOCKPORT, SB.key) : null;
console.log(
  '--- backend: ' +
    (BACKEND === 'mock' ? 'Supabase code path against the PostgREST mock' : 'local JSON file'),
);
const env = Object.assign({}, process.env, {
  PORT,
  ADMIN_USERNAME: 'admin',
  ADMIN_PASSWORD: 'pw-for-tests-123',
  SESSION_SECRET: 'x'.repeat(32),
  HUB_DATA_FILE: path.join(tmp, '.data', 'store.json'),
  HUB_THUMBNAIL_DIR: BACKEND === 'mock' ? '' : path.join(tmp, '.data', 'thumbnails'),
  UPSTASH_REDIS_REST_URL: '',
  UPSTASH_REDIS_REST_TOKEN: '',
  SUPABASE_URL: SB.url,
  SUPABASE_SERVICE_ROLE_KEY: SB.key,
  SUPABASE_SECRET_KEY: '',
  NEXT_PUBLIC_SUPABASE_URL: '',
});
fs.mkdirSync(path.join(tmp, '.data'));
const root = path.join(__dirname, '..');
const srv = spawn(
  process.execPath,
  [path.join(root, 'scripts', 'api-server.ts')],
  {
    cwd: root,
    env: Object.assign(env, {}),
  },
);
const stop = () => {
  srv.kill();
  if (mock) mock.close();
};
let cookie = '',
  n = 0;
const call = async (m: string, p: string, body?: Json, o: CallOptions = {}) => {
  const h: Record<string, string> = { 'Content-Type': 'application/json' };
  if (o.cookie !== false && cookie) h.Cookie = cookie;
  if (o.csrf !== false && m !== 'GET') h['X-Hub-Admin'] = '1';
  if (o.origin !== null) h.Origin = o.origin || BASE;
  if (o.userAgent) h['User-Agent'] = o.userAgent;
  const r = await fetch(BASE + '/api' + p, {
    method: m,
    headers: h,
    body: body ? JSON.stringify(body) : undefined,
  });
  const sc = r.headers.get('set-cookie');
  if (sc && /hub_admin=[^;]/.test(sc)) cookie = sc.split(';')[0];
  const j = await r.json().catch(() => ({}));
  return { s: r.status, j, r };
};
const ok = (name: string, fn: () => Promise<unknown>) =>
  fn().then(
    () => {
      n++;
      console.log('ok  ', name);
    },
    (e: Error) => {
      console.log('FAIL', name, '-', e.message);
      process.exitCode = 1;
    },
  );
const fakeImageResponse = (
  status: number,
  body: Uint8Array[],
  headers: Record<string, string> = {},
): RemoteImageResponse => ({
  status,
  headers: {
    get(name) {
      return headers[name.toLowerCase()] ?? null;
    },
  },
  body: (async function* () {
    for (const chunk of body) yield chunk;
  })(),
});
(async () => {
  for (let i = 0; i < 40; i++) {
    try {
      await fetch(BASE + '/');
      break;
    } catch {
      await new Promise((r) => setTimeout(r, 150));
    }
  }
  await ok('public bundle starts empty', async () => {
    const r = await call('GET', '/public');
    assert.equal(r.s, 200);
    assert.equal(r.j.opportunities.length, 0);
  });
  await ok('remote image download: success and size limit', async () => {
    const previousHosts = process.env.MCP_FILE_HOSTS;
    process.env.MCP_FILE_HOSTS = '';
    try {
      const successTransport: ImageTransport = async () =>
        fakeImageResponse(200, [Buffer.from('image-bytes')], { 'content-length': '11' });
      assert.deepEqual(
        await downloadImage('https://cdn.example.com/opportunity.png', successTransport),
        Buffer.from('image-bytes'),
      );

      const headerLimit: ImageTransport = async () =>
        fakeImageResponse(200, [], { 'content-length': String(8 * 1024 * 1024 + 1) });
      await assert.rejects(
        downloadImage('https://cdn.example.com/large.png', headerLimit),
        /larger than 8 MB/,
      );

      const streamLimit: ImageTransport = async () =>
        fakeImageResponse(200, [Buffer.alloc(8 * 1024 * 1024 + 1)]);
      await assert.rejects(
        downloadImage('https://cdn.example.com/large.png', streamLimit),
        /larger than 8 MB/,
      );
    } finally {
      if (previousHosts === undefined) delete process.env.MCP_FILE_HOSTS;
      else process.env.MCP_FILE_HOSTS = previousHosts;
    }
  });
  await ok('remote image download: unsafe URLs and redirects are rejected', async () => {
    const previousHosts = process.env.MCP_FILE_HOSTS;
    process.env.MCP_FILE_HOSTS = '';
    try {
      const unusedTransport: ImageTransport = async () => {
        throw new Error('transport should not be called');
      };
      for (const url of [
        'http://cdn.example.com/image.png',
        'https://127.0.0.1/image.png',
        'https://169.254.169.254/latest/meta-data',
        'https://localhost/image.png',
      ]) {
        await assert.rejects(downloadImage(url, unusedTransport), /not allowed|not valid/);
      }

      let requests = 0;
      const redirectTransport: ImageTransport = async () => {
        requests++;
        return fakeImageResponse(302, [], { location: 'https://127.0.0.1/private.png' });
      };
      await assert.rejects(
        downloadImage('https://cdn.example.com/image.png', redirectTransport),
        /not allowed/,
      );
      assert.equal(requests, 1);
    } finally {
      if (previousHosts === undefined) delete process.env.MCP_FILE_HOSTS;
      else process.env.MCP_FILE_HOSTS = previousHosts;
    }
  });
  await ok('admin routes need a session', async () =>
    assert.equal((await call('GET', '/admin/opportunities')).s, 401),
  );
  await ok('wrong password rejected', async () =>
    assert.equal(
      (await call('POST', '/auth/login', { username: 'admin', password: 'nope' })).s,
      401,
    ),
  );
  await ok('login sets cookie', async () => {
    const r = await call('POST', '/auth/login', {
      username: 'admin',
      password: 'pw-for-tests-123',
    });
    assert.equal(r.s, 200);
    assert.ok(cookie);
  });
  await ok('mutations need the CSRF header', async () =>
    assert.equal(
      (await call('POST', '/admin/opportunities', { title: 'x', type: 'grant' }, { csrf: false }))
        .s,
      403,
    ),
  );
  let adminThumbnailKey: Json;
  let adminSquareThumbnailKey: Json;
  await ok('admin thumbnail upload + public media proxy', async () => {
    const png = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
      'base64',
    );
    const form = new FormData();
    form.append('file', new Blob([png], { type: 'image/png' }), 'thumbnail.png');
    const uploadSession = crypto.randomUUID();
    const upload = await fetch(BASE + '/api/admin/media/opportunity-thumbnails', {
      method: 'POST',
      headers: {
        Cookie: cookie,
        'X-Hub-Admin': '1',
        'X-Thumbnail-Upload-Session': uploadSession,
      },
      body: form,
    });
    assert.equal(upload.status, 201);
    const result = (await upload.json()) as Json;
    adminThumbnailKey = result.key;
    assert.ok(result.key.startsWith('opportunities/'));
    assert.equal(result.width, 1200);
    assert.equal(result.height, 675);
    assert.equal(result.storage, BACKEND === 'mock' ? 'supabase' : 'local');
    assert.equal(result.uploadSession, uploadSession);
    const media = await fetch(BASE + result.url);
    assert.equal(media.status, 200);
    assert.equal(media.headers.get('content-type'), 'image/webp');
  });
  await ok('admin 1:1 image upload gets square dimensions and key suffix', async () => {
    const png = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
      'base64',
    );
    const form = new FormData();
    form.append('file', new Blob([png], { type: 'image/png' }), 'square.png');
    form.append('aspect', '1:1');
    const upload = await fetch(BASE + '/api/admin/media/opportunity-thumbnails', {
      method: 'POST',
      headers: { Cookie: cookie, 'X-Hub-Admin': '1' },
      body: form,
    });
    assert.equal(upload.status, 201);
    const result = (await upload.json()) as Json;
    adminSquareThumbnailKey = result.key;
    assert.equal(result.width, 1080);
    assert.equal(result.height, 1080);
    assert.match(result.key, /-sq\.webp$/);
  });
  await ok('square image key is refused as thumbnail and accepted in gallery', async () => {
    const refused = await call('POST', '/admin/opportunities', {
      title: 'صورة مربعة كغلاف',
      type: 'grant',
      thumbnail: adminSquareThumbnailKey,
    });
    assert.equal(refused.s, 422);
    assert.equal(refused.j.fields.thumbnail, 'صورة الكارت لازم تكون 16:9');
    const accepted = await call('POST', '/admin/opportunities', {
      title: 'صورة مربعة في المعرض',
      type: 'grant',
      gallery: [adminSquareThumbnailKey],
    });
    assert.equal(accepted.s, 201);
    assert.deepEqual(accepted.j.gallery, [adminSquareThumbnailKey]);
    assert.equal((await call('DELETE', '/admin/opportunities/' + accepted.j.id)).s, 200);
  });
  let id: Json;
  await ok('create opportunity (draft)', async () => {
    const r = await call('POST', '/admin/opportunities', {
      title: 'منحة اختبار',
      type: 'grant',
      deadline: '2020-01-01',
      eligibility: 'شرط 1\nشرط 2',
      gallery: [adminThumbnailKey],
      applyUrl: 'https://example.com',
    });
    assert.equal(r.s, 201);
    assert.deepEqual(r.j.eligibility, ['شرط 1', 'شرط 2']);
    assert.deepEqual(r.j.gallery, [adminThumbnailKey]);
    assert.equal(r.j.published, false);
    assert.equal(r.j.publishedAt, undefined);
    id = r.j.id;
  });
  await ok('publishedAt is recorded once on create and is never replaced', async () => {
    const created = await call('POST', '/admin/opportunities', {
      title: 'فرصة منشورة مباشرة',
      type: 'grant',
      published: true,
    });
    assert.equal(created.s, 201);
    assert.ok(created.j.publishedAt);
    assert.ok(Number.isFinite(Date.parse(created.j.publishedAt)));
    await new Promise((resolve) => setTimeout(resolve, 10));
    const updated = await call('PUT', '/admin/opportunities/' + created.j.id, {
      title: 'فرصة منشورة مباشرة - بعد التحديث',
    });
    assert.equal(updated.s, 200);
    assert.equal(updated.j.publishedAt, created.j.publishedAt);
    assert.equal((await call('DELETE', '/admin/opportunities/' + created.j.id)).s, 200);
  });
  await ok('validation: bad type / bad url / missing title', async () => {
    assert.equal((await call('POST', '/admin/opportunities', { title: 'x', type: 'zzz' })).s, 422);
    assert.equal(
      (
        await call('POST', '/admin/opportunities', {
          title: 'x',
          type: 'grant',
          applyUrl: 'javascript:alert(1)',
        })
      ).s,
      422,
    );
    assert.equal((await call('POST', '/admin/opportunities', { type: 'grant' })).s, 422);
    assert.equal(
      (
        await call('POST', '/admin/opportunities', {
          title: 'x',
          type: 'grant',
          gallery: ['not-a-private-image-key'],
        })
      ).s,
      422,
    );
    // A gallery must be an array of stored keys, never a bare string or a temporary value.
    assert.equal(
      (
        await call('POST', '/admin/opportunities', {
          title: 'x',
          type: 'grant',
          gallery: adminThumbnailKey,
        })
      ).s,
      422,
    );
    assert.equal(
      (
        await call('POST', '/admin/opportunities', {
          title: 'x',
          type: 'grant',
          gallery: ['pending:abc'],
        })
      ).s,
      422,
    );
    assert.equal(
      (
        await call('POST', '/admin/opportunities', {
          title: 'x',
          type: 'grant',
          gallery: ['unprepared:gallery:1'],
        })
      ).s,
      422,
    );
    // Seven different images are too many (the limit counts unique keys).
    assert.equal(
      (
        await call('POST', '/admin/opportunities', {
          title: 'x',
          type: 'grant',
          gallery: [
            'opportunities/g1.webp',
            'opportunities/g2.webp',
            'opportunities/g3.webp',
            'opportunities/g4.webp',
            'opportunities/g5.webp',
            'opportunities/g6.webp',
            'opportunities/g7.webp',
          ],
        })
      ).s,
      422,
    );
  });
  await ok('draft is not public', async () =>
    assert.equal((await call('GET', '/public')).j.opportunities.length, 0),
  );
  await ok('publish -> public; expired open -> ended; gallery normalization', async () => {
    const published = await call('PUT', '/admin/opportunities/' + id, { published: true });
    assert.equal(published.s, 200);
    assert.ok(published.j.publishedAt);
    const o = (await call('GET', '/public')).j.opportunities;
    assert.equal(o.length, 1);
    assert.equal(o[0].status, 'ended');
    assert.deepEqual(o[0].gallery, [adminThumbnailKey]);
    // Duplicates are stored once and the gallery never holds more than six images.
    const six = [
      'opportunities/g1.webp',
      'opportunities/g2.webp',
      'opportunities/g3.webp',
      'opportunities/g4.webp',
      'opportunities/g5.webp',
      'opportunities/g6.webp',
    ];
    const expanded = await call('PUT', '/admin/opportunities/' + id, {
      gallery: [...six, six[0], six[1]],
    });
    assert.equal(expanded.s, 200);
    assert.equal(expanded.j.publishedAt, published.j.publishedAt);
    assert.deepEqual(expanded.j.gallery, six);
    assert.deepEqual((await call('GET', '/public')).j.opportunities[0].gallery, six);
    // An empty list removes every extra image.
    const cleared = await call('PUT', '/admin/opportunities/' + id, { gallery: [] });
    assert.equal(cleared.s, 200);
    assert.deepEqual(cleared.j.gallery, []);
    assert.deepEqual((await call('GET', '/public')).j.opportunities[0].gallery, []);
    // Legacy rows (saved before galleries existed, or with stale keys) are normalized publicly.
    const legacyBase = {
      published: true,
      type: 'grant',
      status: 'open',
      country: 'online',
      funding: 'free',
      title: 'سجل قديم',
      org: '',
      deadline: '',
      deadlineStatus: 'none',
      summary: '',
      eligibility: [],
      benefits: [],
      steps: [],
      notes: '',
      applyUrl: '',
      sourceVideoUrl: '',
      thumbnail: '',
      featured: false,
    };
    const raw: RawPublicBundle = {
      settings: {},
      opportunities: [
        { ...legacyBase, id: 'opp-legacy' },
        {
          ...legacyBase,
          id: 'opp-legacy-gallery',
          gallery: [
            'not-a-key',
            'opportunities/legacy-1.webp',
            'opportunities/legacy-1.webp',
            'opportunities/legacy-2.webp',
            'opportunities/legacy-3.webp',
            'opportunities/legacy-4.webp',
            'opportunities/legacy-5.webp',
            'opportunities/legacy-6.webp',
            'opportunities/legacy-7.webp',
          ],
        },
      ],
      courses: [],
      groups: [],
      activities: [],
    };
    const bundle = buildApiBundle(raw);
    assert.deepEqual(bundle.opportunities.find((item) => item.id === 'opp-legacy')?.gallery, []);
    assert.deepEqual(
      bundle.opportunities.find((item) => item.id === 'opp-legacy-gallery')?.gallery,
      [
        'opportunities/legacy-1.webp',
        'opportunities/legacy-2.webp',
        'opportunities/legacy-3.webp',
        'opportunities/legacy-4.webp',
        'opportunities/legacy-5.webp',
        'opportunities/legacy-6.webp',
      ],
    );
  });
  const pulseVisitorA = 'a'.repeat(24);
  const pulseVisitorB = 'b'.repeat(24);
  const pulseVisitorBot = 'c'.repeat(24);
  const pulseShareId = 's'.repeat(12);
  const pulsePost = (path: string, body: Json, options: CallOptions = {}) =>
    call('POST', path, body, { cookie: false, csrf: false, ...options });
  await ok('pulse: POSTs require same origin and validate visitor ids', async () => {
    const visit = { vid: pulseVisitorA };
    assert.equal((await pulsePost('/pulse/visit', visit, { origin: null })).s, 403);
    assert.equal(
      (await pulsePost('/pulse/visit', visit, { origin: 'https://evil.example' })).s,
      403,
    );
    assert.equal((await pulsePost('/pulse/visit', { vid: 'too-short' })).s, 422);
  });
  await ok('pulse: visitor numbers are stable and sequential', async () => {
    const first = await pulsePost('/pulse/visit', { vid: pulseVisitorA });
    assert.equal(first.s, 200);
    assert.equal(first.j.number, 1);
    assert.equal(first.j.fresh, true);
    assert.equal(first.j.today, 1);
    assert.equal(first.j.rank, 1);

    const repeated = await pulsePost('/pulse/visit', { vid: pulseVisitorA });
    assert.equal(repeated.s, 200);
    assert.equal(repeated.j.number, 1);
    assert.equal(repeated.j.fresh, false);
    assert.equal(repeated.j.today, 1);
    assert.equal(repeated.j.rank, 1);

    const stats = await call('GET', '/pulse/stats', undefined, { cookie: false });
    assert.deepEqual(stats.j, { today: 1, month: 1, year: 1 });

    const second = await pulsePost('/pulse/visit', { vid: pulseVisitorB });
    assert.equal(second.s, 200);
    assert.equal(second.j.number, 2);
    assert.equal(second.j.fresh, true);
    assert.equal(second.j.today, 2);
  });
  await ok('pulse: view, share and open count once per actor', async () => {
    for (const vid of [pulseVisitorA, pulseVisitorA, pulseVisitorB]) {
      const event = await pulsePost('/pulse/event', { vid, type: 'view', id });
      assert.equal(event.s, 200);
    }
    for (const vid of [pulseVisitorA, pulseVisitorA, pulseVisitorB]) {
      const event = await pulsePost('/pulse/event', { vid, type: 'share', id });
      assert.equal(event.s, 200);
    }
    for (const vid of [pulseVisitorA, pulseVisitorA, pulseVisitorB]) {
      const event = await pulsePost('/pulse/open', {
        vid,
        sid: pulseShareId,
        id,
      });
      assert.equal(event.s, 200);
    }

    const proof = await call('GET', '/pulse/opportunity/' + id);
    assert.equal(proof.s, 200);
    assert.equal(proof.j.views, 2);
    assert.equal(proof.j.sharers, 2);
    assert.match(proof.r.headers.get('cache-control') || '', /s-maxage=60/);

    const mine = await call('GET', '/pulse/mine?sid=' + pulseShareId);
    assert.equal(mine.s, 200);
    assert.equal(mine.j.opens, 2);
    assert.equal(mine.r.headers.get('cache-control'), 'no-store');
  });
  await ok('pulse: unpublished opportunity ids and malformed share ids are refused', async () => {
    const draft = await call('POST', '/admin/opportunities', {
      title: 'مسودة النبض',
      type: 'grant',
      deadlineStatus: 'none',
    });
    assert.equal(draft.s, 201);
    assert.equal(draft.j.published, false);
    const event = await pulsePost('/pulse/event', {
      vid: pulseVisitorA,
      type: 'view',
      id: draft.j.id,
    });
    assert.equal(event.s, 404);
    assert.equal((await call('GET', '/pulse/opportunity/' + draft.j.id)).s, 404);
    assert.equal(
      (
        await pulsePost('/pulse/open', {
          vid: pulseVisitorA,
          sid: 'bad',
          id,
        })
      ).s,
      422,
    );
    assert.equal((await call('DELETE', '/admin/opportunities/' + draft.j.id)).s, 200);
  });
  await ok('pulse: bot traffic is accepted but never counted', async () => {
    const botVisit = await pulsePost(
      '/pulse/visit',
      { vid: pulseVisitorBot },
      { userAgent: 'Googlebot/2.1' },
    );
    assert.equal(botVisit.s, 200);
    assert.deepEqual(botVisit.j, { ok: true });
    const botEvent = await pulsePost(
      '/pulse/event',
      { vid: pulseVisitorBot, type: 'view', id },
      { userAgent: 'Mozilla/5.0 (compatible; Googlebot/2.1)' },
    );
    assert.equal(botEvent.s, 200);
    assert.deepEqual(botEvent.j, { ok: true });

    const proof = await call('GET', '/pulse/opportunity/' + id);
    assert.equal(proof.j.views, 2);
    assert.equal(proof.j.sharers, 2);
    const overview = (await call('GET', '/admin/overview')).j;
    assert.equal(overview.pulse.visitors, 2);
    assert.equal(overview.pulse.today, 2);
  });
  await ok('opportunities: internship/job + missing deadline status + notes', async () => {
    const internship = await call('POST', '/admin/opportunities', {
      title: 'تدريب اختبار',
      type: 'internship',
      deadlineStatus: 'not_announced',
      notes: '⚠️ ملاحظة: المصدر الرسمي مش موضح آخر موعد للتقديم.',
    });
    assert.equal(internship.s, 201);
    assert.equal(internship.j.type, 'internship');
    assert.equal(internship.j.deadline, '');
    assert.equal(internship.j.deadlineStatus, 'not_announced');
    assert.equal(internship.j.notes, '⚠️ ملاحظة: المصدر الرسمي مش موضح آخر موعد للتقديم.');
    const job = await call('POST', '/admin/opportunities', {
      title: 'وظيفة اختبار',
      type: 'job',
      deadlineStatus: 'rolling',
    });
    assert.equal(job.s, 201);
    assert.equal(job.j.type, 'job');
    assert.equal(
      (
        await call('POST', '/admin/opportunities', {
          title: 'x',
          type: 'job',
          deadlineStatus: 'whenever',
        })
      ).s,
      422,
    );
    // A missing deadline is NOT expired: publish it, check, then hide again.
    assert.equal(
      (await call('PUT', '/admin/opportunities/' + internship.j.id, { published: true })).s,
      200,
    );
    const published = (await call('GET', '/public')).j.opportunities.find(
      (item: Json) => item.id === internship.j.id,
    );
    assert.ok(published);
    assert.equal(published.status, 'open');
    assert.equal(published.deadlineStatus, 'not_announced');
    assert.equal(published.notes, internship.j.notes);
    assert.equal(
      (await call('PUT', '/admin/opportunities/' + internship.j.id, { published: false })).s,
      200,
    );
    assert.equal((await call('GET', '/public')).j.opportunities.length, 1);
    assert.equal((await call('DELETE', '/admin/opportunities/' + internship.j.id)).s, 200);
    assert.equal((await call('DELETE', '/admin/opportunities/' + job.j.id)).s, 200);
  });
  await ok(
    'opportunities: volunteering is an independent category (create/publish/edit/delete)',
    async () => {
      const created = await call('POST', '/admin/opportunities', {
        title: 'فرصة تطوع اختبار',
        type: 'volunteering',
        org: 'جمعية اختبار',
        summary: 'خدمة مجتمعية وتنظيم فعالية.',
        deadlineStatus: 'rolling',
        applyUrl: 'https://example.com/volunteer',
      });
      assert.equal(created.s, 201);
      assert.equal(created.j.type, 'volunteering');
      assert.equal(created.j.published, false);

      // Visible in the public bundle only once published, with the same category.
      assert.equal(
        (await call('GET', '/public')).j.opportunities.some(
          (item: Json) => item.type === 'volunteering',
        ),
        false,
      );
      assert.equal(
        (await call('PUT', '/admin/opportunities/' + created.j.id, { published: true })).s,
        200,
      );
      const published = (await call('GET', '/public')).j.opportunities.find(
        (item: Json) => item.id === created.j.id,
      );
      assert.ok(published);
      assert.equal(published.type, 'volunteering');
      assert.equal(published.status, 'open');

      // Editing keeps the category unless it is explicitly changed.
      const edited = await call('PUT', '/admin/opportunities/' + created.j.id, {
        title: 'فرصة تطوع معدّلة',
      });
      assert.equal(edited.s, 200);
      assert.equal(edited.j.type, 'volunteering');
      assert.equal(edited.j.title, 'فرصة تطوع معدّلة');

      await call('PUT', '/admin/opportunities/' + created.j.id, { published: false });
      assert.equal((await call('DELETE', '/admin/opportunities/' + created.j.id)).s, 200);
      assert.equal((await call('GET', '/public')).j.opportunities.length, 1);
    },
  );
  await ok('suggestions: public create, honeypot, short text, admin list', async () => {
    assert.equal(
      (
        await call(
          'POST',
          '/suggestions',
          { name: 'a', kind: 'idea', text: 'اقتراح تجريبي طويل كفاية' },
          { cookie: false },
        )
      ).s,
      201,
    );
    assert.equal(
      (
        await call(
          'POST',
          '/suggestions',
          { text: 'bot bot bot bot', website: 'spam' },
          { cookie: false },
        )
      ).s,
      200,
    );
    assert.equal((await call('POST', '/suggestions', { text: 'قصير' }, { cookie: false })).s, 422);
    const l = (await call('GET', '/admin/suggestions')).j;
    assert.equal(l.length, 1);
    assert.equal(l[0].status, 'new');
    assert.equal(
      (await call('PUT', '/admin/suggestions/' + l[0].id, { status: 'done', text: 'tampered' })).j
        .text,
      l[0].text,
    );
  });
  await ok(
    'settings: links + announcement reach the public bundle; unsafe URL rejected',
    async () => {
      assert.equal(
        (
          await call('PUT', '/admin/settings', {
            links: { youtube: 'https://youtube.com/@x' },
            announcement: { enabled: true, text: 'مرحبًا', tone: 'success' },
          })
        ).s,
        200,
      );
      const p = (await call('GET', '/public')).j.settings;
      assert.equal(p.links.youtube, 'https://youtube.com/@x');
      assert.equal(p.announcement.tone, 'success');
      assert.equal(
        (await call('PUT', '/admin/settings', { links: { youtube: 'javascript:alert(1)' } })).s,
        422,
      );
    },
  );
  await ok('youtube: pinned needs an id; parsers', async () => {
    assert.equal(
      (await call('POST', '/admin/youtube/preview', { mode: 'pinned', pinned: '' })).s,
      400,
    );
    assert.equal(parseVideoId('https://youtu.be/dQw4w9WgXcQ?t=4'), 'dQw4w9WgXcQ');
    assert.equal(parseVideoId('https://www.youtube.com/watch?v=dQw4w9WgXcQ&x=1'), 'dQw4w9WgXcQ');
    assert.equal(parseVideoId('https://www.youtube.com/shorts/abcdefghijk'), 'abcdefghijk');
    assert.equal(parseVideoId('nope'), null);
    const f = parseFeed(
      '<feed><entry><yt:videoId>AAAAAAAAAAA</yt:videoId><title>عنوان &amp; تجربة</title><author><name>قناة</name></author><published>2026-12-01T10:00:00+00:00</published></entry><entry><yt:videoId>BBBBBBBBBBB</yt:videoId><title>تاني</title><published>2026-11-01T10:00:00+00:00</published></entry></feed>',
    );
    assert.equal(f.length, 2);
    assert.equal(f[0].id, 'AAAAAAAAAAA');
    assert.equal(f[0].title, 'عنوان & تجربة');
    assert.equal(f[0].channelTitle, 'قناة');
  });
  await ok('delete + logout', async () => {
    assert.equal((await call('DELETE', '/admin/opportunities/' + id)).s, 200);
    assert.equal((await call('GET', '/public')).j.opportunities.length, 0);
    assert.equal(
      (await fetch(BASE + '/api/media/opportunity-thumbnails/' + adminThumbnailKey)).status,
      404,
    );
    await call('POST', '/auth/logout');
    cookie = '';
    assert.equal((await call('GET', '/admin/overview')).s, 401);
  });

  /* ---------- MCP ---------- */
  const rpc = async (tok: string, method: string, params?: Json, id?: Json) => {
    const r = await fetch(BASE + '/api/mcp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + tok },
      body: JSON.stringify({ jsonrpc: '2.0', id: id === undefined ? 1 : id, method, params }),
    });
    const t = await r.text();
    return { s: r.status, j: t ? JSON.parse(t) : null };
  };
  const tool = async (tok: string, name: string, args?: Json) => {
    const r = await rpc(tok, 'tools/call', { name, arguments: args || {} });
    const c = r.j.result;
    if (!c) throw new Error('tool ' + name + ' failed: ' + JSON.stringify(r.j));
    // Every tool answers { success, data, error, message }; `text` is the human message.
    const env = JSON.parse(c.content[0].text);
    assert.equal(env.success, !c.isError, 'envelope.success matches isError');
    assert.ok('data' in env && 'error' in env && typeof env.message === 'string');
    return { err: c.isError, text: env.message, data: env.data, env };
  };
  const perms = (o?: Json) => ({
    collections: {
      opportunities: Object.assign(
        {
          read: 'all',
          create: 'deny',
          update: 'deny',
          delete: 'deny',
          publish: 'deny',
          denyFields: [],
        },
        o,
      ),
    },
    settings: {},
    youtubePreview: false,
  });
  const mk = async (name: string, p: Json, extra?: Json) => {
    await call('POST', '/auth/login', { username: 'admin', password: 'pw-for-tests-123' });
    const r = await call(
      'POST',
      '/admin/ai/tokens',
      Object.assign({ name, permissions: p }, extra || {}),
    );
    assert.equal(r.s, 201);
    return r.j;
  };
  let draftsTok: string, approvalTok: string, roTok: string;
  await ok('mcp: off by default (kill switch), then on', async () => {
    const t = await mk('drafts-only', perms({ create: 'allow', update: 'allow' }), {
      limits: { perMinute: 60, writesPerDay: 50 },
    });
    draftsTok = t.token;
    assert.equal((await rpc(draftsTok, 'ping')).s, 503);
    assert.equal((await call('PUT', '/admin/settings', { ai: { enabled: true } })).s, 200);
    assert.equal((await rpc(draftsTok, 'ping')).s, 200);
  });
  await ok('mcp: bad / missing token -> 401; token is stored hashed', async () => {
    assert.equal((await rpc('hubmcp_' + 'z'.repeat(40), 'ping')).s, 401);
    const r = await fetch(BASE + '/api/mcp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{}',
    });
    assert.equal(r.status, 401);
    const l = (await call('GET', '/admin/ai/tokens')).j.items;
    assert.ok(l.every((x: Json) => !x.hash && !JSON.stringify(x).includes(draftsTok)));
  });
  await ok('mcp: initialize + notification + tools/list filtered by permissions', async () => {
    const i = await rpc(draftsTok, 'initialize', {
      protocolVersion: '2025-06-18',
      capabilities: {},
      clientInfo: { name: 't', version: '1' },
    });
    assert.equal(i.j.result.protocolVersion, '2025-06-18');
    assert.ok(i.j.result.instructions);
    assert.match(i.j.result.instructions, /description\/details field/i);
    assert.match(i.j.result.instructions, /summary.*eligibility.*benefits.*steps/i);
    const nr = await fetch(BASE + '/api/mcp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + draftsTok },
      body: JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }),
    });
    assert.equal(nr.status, 202);
    const names = (await rpc(draftsTok, 'tools/list')).j.result.tools
      .map((t: Json) => t.name)
      .sort();
    assert.deepEqual(names, [
      'bulk_update_opportunities',
      'create_opportunity',
      'get_content_history',
      'get_content_version',
      'get_my_permissions',
      'get_opportunity',
      'get_opportunity_thumbnail',
      'get_proposal',
      'get_schema',
      'list_my_proposals',
      'list_opportunities',
      'prepare_opportunity_thumbnail',
      'preview_content_update',
      'rollback_content',
      'update_opportunity',
      'upload_opportunity_thumbnail',
      'validate_content',
    ]);
    const schema = (await tool(draftsTok, 'get_schema')).data;
    const fields = schema.collections.opportunities.fields as Json[];
    const typeField = fields.find((field) => field.key === 'type');
    const deadlineField = fields.find((field) => field.key === 'deadlineStatus');
    const summaryField = fields.find((field) => field.key === 'summary');
    const galleryField = fields.find((field) => field.key === 'gallery');
    assert.ok(typeField.options.internship && typeField.options.job);
    assert.equal(typeField.options.volunteering, 'تطوع');
    assert.equal(schema.taxonomy.typesEn.volunteering, 'Volunteering');
    assert.deepEqual(Object.keys(deadlineField.options).sort(), [
      'date',
      'none',
      'not_announced',
      'rolling',
      'unknown',
    ]);
    assert.equal(schema.taxonomy.deadlineStatuses.not_announced, 'الموعد غير معلن');
    assert.equal(summaryField.max, 600);
    assert.equal(galleryField.type, 'images');
    assert.equal(galleryField.maxItems, 6);
    assert.ok(schema.rules.some((rule: string) => /description\/details field/i.test(rule)));

    // The tools clients actually receive must expose the same values (not just get_schema).
    const listed = (await rpc(draftsTok, 'tools/list')).j.result.tools as Json[];
    const createTool = listed.find((t) => t.name === 'create_opportunity');
    const updateTool = listed.find((t) => t.name === 'update_opportunity');
    const uploadTool = listed.find((t) => t.name === 'upload_opportunity_thumbnail');
    assert.deepEqual(uploadTool._meta['openai/fileParams'], ['image']);
    assert.equal(uploadTool.inputSchema.required.length, 0);
    assert.equal(
      uploadTool.inputSchema.properties.image.properties.additionalProperties,
      undefined,
    );
    for (const t of [createTool, updateTool]) {
      assert.deepEqual(t.inputSchema.properties.type.enum, [
        'grant',
        'competition',
        'course',
        'workshop',
        'internship',
        'job',
        'volunteering',
      ]);
      assert.deepEqual(t.inputSchema.properties.deadlineStatus.enum, [
        'date',
        'not_announced',
        'unknown',
        'rolling',
        'none',
      ]);
      assert.equal(t.inputSchema.properties.notes.type, 'string');
      assert.equal(t.inputSchema.properties.gallery.type, 'array');
      assert.equal(t.inputSchema.properties.gallery.items.type, 'string');
      assert.equal(t.inputSchema.properties.gallery.maxItems, 6);
    }
    assert.ok(createTool.inputSchema.required.includes('deadlineStatus'));
  });
  let oid: Json;
  await ok(
    'mcp: create is a DRAFT even if published=true is requested (publish denied)',
    async () => {
      const r = await tool(draftsTok, 'create_opportunity', {
        title: 'منحة من الـ AI',
        type: 'grant',
        org: 'جهة',
        applyUrl: 'https://example.com/a',
        published: true,
        bogus: 1,
      });
      assert.ok(!r.err, r.text);
      assert.equal(r.data.status, 'created');
      assert.equal(r.data.item.published, false);
      assert.ok(r.data.notes.join(' ').includes('draft'));
      oid = r.data.item.id;
      assert.equal((await call('GET', '/public')).j.opportunities.length, 0);
    },
  );
  await ok('mcp: thumbnail prepare/upload/attach/preserve/remove workflow', async () => {
    const png =
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';
    const prepared = await tool(draftsTok, 'prepare_opportunity_thumbnail', {
      image_base64: png,
    });
    assert.ok(!prepared.err, prepared.text);
    assert.equal(prepared.data.contentType, 'image/webp');
    assert.equal(prepared.data.width, 1200);
    const uploaded = await tool(draftsTok, 'upload_opportunity_thumbnail', {
      image_base64: prepared.data.image_base64,
    });
    assert.ok(!uploaded.err, uploaded.text);
    assert.ok(uploaded.data.key.startsWith('opportunities/'));
    assert.equal(uploaded.data.width, 1200);
    assert.equal(uploaded.data.height, 675);

    const squareUploaded = await tool(draftsTok, 'upload_opportunity_thumbnail', {
      image_base64: png,
      aspect: '1:1',
    });
    assert.ok(!squareUploaded.err, squareUploaded.text);
    assert.equal(squareUploaded.data.width, 1080);
    assert.equal(squareUploaded.data.height, 1080);
    assert.match(squareUploaded.data.key, /-sq\.webp$/);
    const squareAsThumbnail = await tool(draftsTok, 'create_opportunity', {
      title: 'مربعة كغلاف',
      type: 'grant',
      thumbnail: squareUploaded.data.key,
    });
    assert.ok(squareAsThumbnail.err);
    const squareAsGallery = await tool(draftsTok, 'create_opportunity', {
      title: 'مربعة في المعرض',
      type: 'grant',
      gallery: [squareUploaded.data.key],
    });
    assert.ok(!squareAsGallery.err, squareAsGallery.text);
    assert.deepEqual(squareAsGallery.data.item.gallery, [squareUploaded.data.key]);
    await call('DELETE', '/admin/opportunities/' + squareAsGallery.data.item.id);

    const neitherImage = await tool(draftsTok, 'upload_opportunity_thumbnail', {});
    assert.ok(neitherImage.err);
    const bothImages = await tool(draftsTok, 'upload_opportunity_thumbnail', {
      image: { download_url: 'https://cdn.example.com/image.png', file_id: 'file-1' },
      image_base64: png,
    });
    assert.ok(bothImages.err);

    const created = await tool(draftsTok, 'create_opportunity', {
      title: 'فرصة بصورة',
      type: 'grant',
      thumbnail: uploaded.data.key,
    });
    assert.ok(!created.err, created.text);
    assert.equal(created.data.item.thumbnail, uploaded.data.key);
    const preserved = await tool(draftsTok, 'update_opportunity', {
      id: created.data.item.id,
      org: 'جهة بعد التعديل',
    });
    assert.equal(preserved.data.item.thumbnail, uploaded.data.key);
    const fetched = await tool(draftsTok, 'get_opportunity_thumbnail', {
      id: created.data.item.id,
    });
    assert.equal(fetched.data.thumbnail, uploaded.data.key);
    const duplicate = await call('POST', '/admin/opportunities', {
      title: 'فرصة بصورة مكررة',
      type: 'grant',
      gallery: [uploaded.data.key],
    });
    assert.equal(duplicate.s, 201);
    assert.deepEqual(duplicate.j.gallery, [uploaded.data.key]);
    const galleryFetched = await tool(draftsTok, 'get_opportunity_thumbnail', {
      id: duplicate.j.id,
    });
    assert.deepEqual(galleryFetched.data.gallery, [uploaded.data.key]);
    const galleryPreserved = await call('PUT', '/admin/opportunities/' + duplicate.j.id, {
      org: 'جهة معرض الصور',
    });
    assert.deepEqual(galleryPreserved.j.gallery, [uploaded.data.key]);
    const removed = await tool(draftsTok, 'update_opportunity', {
      id: created.data.item.id,
      thumbnail: '',
    });
    assert.equal(removed.data.item.thumbnail, '');
    // The same key is still referenced by the other record's gallery.
    assert.equal((await fetch(BASE + uploaded.data.url)).status, 200);
    assert.equal((await call('DELETE', '/admin/opportunities/' + duplicate.j.id)).s, 200);
    assert.equal((await fetch(BASE + uploaded.data.url)).status, 404);
  });
  await ok(
    'mcp: validation error is returned to the AI; update cannot publish; delete tool absent',
    async () => {
      assert.ok((await tool(draftsTok, 'create_opportunity', { title: 'x', type: 'nope' })).err);
      const u = await tool(draftsTok, 'update_opportunity', {
        id: oid,
        org: 'جهة جديدة',
        published: true,
      });
      assert.equal(u.data.item.org, 'جهة جديدة');
      assert.equal(u.data.item.published, false);
      const d = await tool(draftsTok, 'delete_opportunity', { id: oid });
      assert.ok(d.err);
    },
  );
  await ok('mcp: internship with a missing deadline and notes', async () => {
    const r = await tool(draftsTok, 'create_opportunity', {
      title: 'تدريب من الـ AI',
      type: 'internship',
      deadlineStatus: 'not_announced',
      notes: 'المصدر الرسمي مش موضح الموعد النهائي.',
    });
    assert.ok(!r.err, r.text);
    assert.equal(r.data.item.type, 'internship');
    assert.equal(r.data.item.deadline, '');
    assert.equal(r.data.item.deadlineStatus, 'not_announced');
    assert.equal(r.data.item.notes, 'المصدر الرسمي مش موضح الموعد النهائي.');
    const bad = await tool(draftsTok, 'create_opportunity', {
      title: 'x',
      type: 'job',
      deadlineStatus: 'nope',
    });
    assert.ok(bad.err);
  });
  await ok('mcp: job + all deadline statuses + update round-trip', async () => {
    const statuses = ['date', 'not_announced', 'unknown', 'rolling', 'none'];
    const made: Json[] = [];
    for (const status of statuses) {
      const r = await tool(draftsTok, 'create_opportunity', {
        title: 'وظيفة ' + status,
        type: 'job',
        deadlineStatus: status,
        ...(status === 'date' ? { deadline: '2027-05-01' } : {}),
      });
      assert.ok(!r.err, r.text);
      assert.equal(r.data.item.type, 'job');
      assert.equal(r.data.item.deadlineStatus, status);
      assert.equal(r.data.item.published, false);
      made.push(r.data.item);
    }
    assert.equal(made.length, 5);

    const note = '⚠️ ملاحظة: المصدر الرسمي مش موضح آخر موعد للتقديم.';
    const u = await tool(draftsTok, 'update_opportunity', {
      id: made[0].id,
      type: 'internship',
      deadlineStatus: 'unknown',
      deadline: '',
      notes: note,
    });
    assert.ok(!u.err, u.text);
    assert.equal(u.data.item.type, 'internship');
    assert.equal(u.data.item.deadlineStatus, 'unknown');
    assert.equal(u.data.item.notes, note);

    const got = await tool(draftsTok, 'get_opportunity', { id: made[0].id });
    assert.equal(got.data.type, 'internship');
    assert.equal(got.data.deadlineStatus, 'unknown');
    assert.equal(got.data.notes, note);
  });
  await ok('mcp: create a volunteering opportunity in its own category', async () => {
    const r = await tool(draftsTok, 'create_opportunity', {
      title: 'تطوع من الـ AI',
      type: 'volunteering',
      org: 'فريق تطوعي',
      deadlineStatus: 'rolling',
      applyUrl: 'https://example.com/join',
    });
    assert.ok(!r.err, r.text);
    assert.equal(r.data.item.type, 'volunteering');
    assert.equal(r.data.item.published, false);
    const got = await tool(draftsTok, 'get_opportunity', { id: r.data.item.id });
    assert.equal(got.data.type, 'volunteering');
    // The search index sees the category synonym as well.
    const list = await tool(draftsTok, 'list_opportunities', { q: 'volunteering' });
    assert.ok(list.data.items.some((item: Json) => item.id === r.data.item.id));
  });
  await ok('mcp: approval mode -> proposal queue; nothing changes until approved', async () => {
    approvalTok = (
      await mk(
        'needs-approval',
        perms({ create: 'approval', update: 'approval', delete: 'approval', publish: 'approval' }),
      )
    ).token;
    const png =
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';
    assert.ok((await tool(approvalTok, 'upload_opportunity_thumbnail', { image_base64: png })).err);
    assert.ok(
      !(await rpc(approvalTok, 'tools/list')).j.result.tools.find(
        (t: Json) => t.name === 'upload_opportunity_thumbnail',
      ),
    );
    const r = await tool(approvalTok, 'create_opportunity', {
      title: 'تنتظر الموافقة',
      type: 'course',
      published: true,
    });
    assert.equal(r.data.status, 'pending_approval');
    assert.equal(
      (await call('GET', '/admin/opportunities')).j.filter(
        (x: Json) => x.title === 'تنتظر الموافقة',
      ).length,
      0,
    );
    const q = (await call('GET', '/admin/ai/proposals')).j.filter(
      (p: Json) => p.status === 'pending',
    );
    assert.equal(q.length, 1);
    assert.equal(
      (await call('POST', '/admin/ai/proposals/' + q[0].id + '/approve')).j.status,
      'approved',
    );
    const made = (await call('GET', '/admin/opportunities')).j.find(
      (x: Json) => x.title === 'تنتظر الموافقة',
    );
    assert.ok(made && made.published === true);
    const d = await tool(approvalTok, 'delete_opportunity', { id: made.id });
    assert.equal(d.data.status, 'pending_approval');
    const q2 = (await call('GET', '/admin/ai/proposals')).j.find(
      (p: Json) => p.status === 'pending',
    );
    assert.equal(
      (await call('POST', '/admin/ai/proposals/' + q2.id + '/reject')).j.status,
      'rejected',
    );
    assert.ok((await call('GET', '/admin/opportunities')).j.some((x: Json) => x.id === made.id));
  });
  await ok('mcp: read levels, denied fields, read-only token', async () => {
    roTok = (await mk('read-only', perms({ read: 'published' }))).token;
    assert.equal((await tool(roTok, 'list_opportunities')).data.total, 1);
    const noReadTok = (await mk('no-read', perms({ read: 'none' }))).token;
    assert.ok((await tool(noReadTok, 'get_opportunity_thumbnail', { id: 'any' })).err);
    assert.ok(
      !(await rpc(noReadTok, 'tools/list')).j.result.tools.find(
        (t: Json) => t.name === 'get_opportunity_thumbnail',
      ),
    );
    assert.ok(
      (await rpc(roTok, 'tools/list')).j.result.tools.every(
        (t: Json) => !/^(create|update|delete)_/.test(t.name),
      ),
    );
    const w = await rpc(roTok, 'tools/call', {
      name: 'create_opportunity',
      arguments: { title: 'x', type: 'grant' },
    });
    assert.ok(w.j.result.isError);
    const dfTok = (await mk('no-url', perms({ create: 'allow', denyFields: ['applyUrl'] }))).token;
    assert.ok(
      !(await rpc(dfTok, 'tools/list')).j.result.tools.find(
        (t: Json) => t.name === 'create_opportunity',
      ).inputSchema.properties.applyUrl,
    );
    assert.ok(
      (
        await tool(dfTok, 'create_opportunity', {
          title: 'x',
          type: 'grant',
          applyUrl: 'https://example.com',
        })
      ).err,
    );
    // A token that may write only the gallery still gets the image tools, without the cover field.
    const galleryTok = (
      await mk(
        'gallery-only',
        perms({ create: 'allow', update: 'allow', denyFields: ['thumbnail'] }),
      )
    ).token;
    const galleryTools = (await rpc(galleryTok, 'tools/list')).j.result.tools as Json[];
    assert.ok(galleryTools.find((t: Json) => t.name === 'upload_opportunity_thumbnail'));
    const galleryCreate = galleryTools.find((t: Json) => t.name === 'create_opportunity');
    assert.ok(galleryCreate.inputSchema.properties.gallery);
    assert.ok(!galleryCreate.inputSchema.properties.thumbnail);
    assert.ok(
      (await tool(galleryTok, 'create_opportunity', { title: 'x', type: 'grant', thumbnail: 'a' }))
        .err,
    );
    // Denying both image fields hides the upload tool completely.
    const noImagesTok = (
      await mk(
        'no-images',
        perms({ create: 'allow', update: 'allow', denyFields: ['thumbnail', 'gallery'] }),
      )
    ).token;
    assert.ok(
      !(await rpc(noImagesTok, 'tools/list')).j.result.tools.find(
        (t: Json) => t.name === 'upload_opportunity_thumbnail',
      ),
    );
  });
  await ok('mcp: settings groups, daily write quota, revoke, expiry, audit log', async () => {
    const sTok = (
      await mk(
        'settings',
        {
          collections: {},
          settings: { announcement: 'write', links: 'read', youtube: 'none' },
          youtubePreview: false,
        },
        { limits: { perMinute: 60, writesPerDay: 2 } },
      )
    ).token;
    assert.equal(
      (
        await tool(sTok, 'update_settings', {
          group: 'announcement',
          values: { enabled: true, text: 'من الـ AI' },
        })
      ).data.status,
      'updated',
    );
    assert.equal((await call('GET', '/public')).j.settings.announcement.text, 'من الـ AI');
    assert.ok(
      (
        await tool(sTok, 'update_settings', {
          group: 'links',
          values: { youtube: 'https://x.com' },
        })
      ).err,
    );
    assert.ok((await tool(sTok, 'get_settings', { group: 'youtube' })).err);
    await tool(sTok, 'update_settings', { group: 'announcement', values: { text: 'تاني' } });
    const q = await tool(sTok, 'update_settings', {
      group: 'announcement',
      values: { text: 'تالت' },
    });
    assert.ok(q.err && /limit/i.test(q.text));
    const tk = (await call('GET', '/admin/ai/tokens')).j.items.find(
      (x: Json) => x.name === 'settings',
    );
    await call('PUT', '/admin/ai/tokens/' + tk.id, { name: 'settings', active: false });
    assert.equal((await rpc(sTok, 'ping')).s, 401);
    const exp = (await mk('expired', perms({}), { expiresAt: '2020-01-01' })).token;
    assert.equal((await rpc(exp, 'ping')).s, 401);
    const log = (await call('GET', '/admin/ai/audit')).j;
    assert.ok(
      log.some((x: Json) => x.status === 'denied') &&
        log.some((x: Json) => x.status === 'pending') &&
        log.some((x: Json) => x.status === 'ok'),
    );
  });
  await ok('mcp: tools carry hints; a broken body is a JSON-RPC error', async () => {
    const tools = (await rpc(draftsTok, 'tools/list')).j.result.tools as Json[];
    const byName = (name: string) => tools.find((t) => t.name === name);
    assert.equal(byName('list_opportunities').annotations.readOnlyHint, true);
    assert.equal(byName('create_opportunity').annotations.readOnlyHint, false);
    assert.equal(byName('create_opportunity').annotations.destructiveHint, false);
    const bad = await fetch(BASE + '/api/mcp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + draftsTok },
      body: '{not json',
    });
    assert.equal(bad.status, 400);
    assert.equal(((await bad.json()) as Json).error.code, -32700);
  });
  await ok(
    'mcp: bad Origin is 403 (never 500); CORS preflight only for allowed origins',
    async () => {
      const post = (origin: string) =>
        fetch(BASE + '/api/mcp', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: 'Bearer ' + draftsTok,
            Origin: origin,
          },
          body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'ping' }),
        });
      assert.equal((await post('null')).status, 403);
      assert.equal((await post('https://evil.example')).status, 403);
      const same = await post(BASE);
      assert.equal(same.status, 200);
      assert.equal(same.headers.get('access-control-allow-origin'), BASE);
      const evil = await fetch(BASE + '/api/mcp', {
        method: 'OPTIONS',
        headers: { Origin: 'https://evil.example', 'Access-Control-Request-Method': 'POST' },
      });
      assert.equal(evil.status, 204);
      assert.equal(evil.headers.get('access-control-allow-origin'), null);
      const mine = await fetch(BASE + '/api/mcp', {
        method: 'OPTIONS',
        headers: { Origin: BASE, 'Access-Control-Request-Method': 'POST' },
      });
      assert.equal(mine.status, 204);
      assert.ok((mine.headers.get('access-control-allow-headers') || '').includes('Authorization'));
    },
  );
  await ok('mcp: the admin overview counts match the real data', async () => {
    const overview = (await call('GET', '/admin/overview')).j;
    const list = (await call('GET', '/admin/opportunities')).j as Json[];
    assert.equal(overview.thumbnailStorage, BACKEND === 'mock' ? 'supabase' : 'local');
    assert.equal(overview.collections.opportunities.total, list.length);
    assert.equal(
      overview.collections.opportunities.published,
      list.filter((item) => item.published).length,
    );
  });
  await ok('oauth: discovery, dynamic registration and PKCE code exchange', async () => {
    const meta = (await call('GET', '/oauth/metadata/authorization-server')).j;
    assert.equal(meta.token_endpoint, BASE + '/api/oauth/token');
    assert.deepEqual(meta.code_challenge_methods_supported, ['S256']);
    const resource = (await call('GET', '/oauth/metadata/protected-resource')).j;
    assert.equal(resource.resource, BASE + '/api/mcp');
    assert.equal(
      (await call('POST', '/oauth/register', { redirect_uris: ['http://evil.example/cb'] })).s,
      400,
    );
    const reg = await call('POST', '/oauth/register', {
      client_name: 'Test MCP client',
      redirect_uris: ['https://client.example/cb'],
    });
    assert.equal(reg.s, 201);
    const clientId = reg.j.client_id as string;
    assert.ok(clientId);

    const verifier = 'test-verifier-' + 'v'.repeat(43);
    const challenge = crypto.createHash('sha256').update(verifier).digest('base64url');
    const redirectUri = 'https://client.example/cb';
    const authorize = new URLSearchParams({
      response_type: 'code',
      client_id: clientId,
      redirect_uri: redirectUri,
      state: 'state-1',
      code_challenge: challenge,
      code_challenge_method: 'S256',
      scope: 'mcp',
      preset: 'drafts',
      expires_days: '7',
      consent: 'allow',
    });
    // Without an admin session the request is bounced to the consent page (login required).
    const anon = await fetch(BASE + '/api/oauth/authorize', {
      method: 'POST',
      redirect: 'manual',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: authorize,
    });
    assert.equal(anon.status, 302);
    assert.match(anon.headers.get('location') || '', /^\/oauth\/authorize\?/);

    const consent = await fetch(BASE + '/api/oauth/authorize', {
      method: 'POST',
      redirect: 'manual',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded', Cookie: cookie },
      body: authorize,
    });
    assert.equal(consent.status, 302);
    const back = new URL(consent.headers.get('location') || '');
    assert.equal(back.origin, 'https://client.example');
    assert.equal(back.searchParams.get('state'), 'state-1');
    const code = back.searchParams.get('code') || '';
    assert.ok(code);

    const exchange = (secret: string) =>
      fetch(BASE + '/api/oauth/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          grant_type: 'authorization_code',
          code,
          client_id: clientId,
          redirect_uri: redirectUri,
          code_verifier: secret,
        }),
      });
    assert.equal((await exchange('wrong-verifier-' + 'w'.repeat(43))).status, 400);
    const tokenResponse = await fetch(BASE + '/api/oauth/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        code,
        client_id: clientId,
        redirect_uri: redirectUri,
        code_verifier: verifier,
      }),
    });
    // The wrong verifier consumed the one-time code, so even the right one must fail now.
    assert.equal(tokenResponse.status, 400);
    assert.equal(((await tokenResponse.json()) as Json).error, 'invalid_grant');
  });
  await ok('oauth: a fresh code yields a normal, revocable MCP token', async () => {
    const reg = await call('POST', '/oauth/register', {
      client_name: 'Second client',
      redirect_uris: ['https://client.example/cb'],
    });
    const verifier = 'second-verifier-' + 's'.repeat(43);
    const challenge = crypto.createHash('sha256').update(verifier).digest('base64url');
    const authorize = new URLSearchParams({
      response_type: 'code',
      client_id: reg.j.client_id,
      redirect_uri: 'https://client.example/cb',
      state: 'state-2',
      code_challenge: challenge,
      code_challenge_method: 'S256',
      scope: 'mcp',
      consent: 'allow',
    });
    const consent = await fetch(BASE + '/api/oauth/authorize', {
      method: 'POST',
      redirect: 'manual',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded', Cookie: cookie },
      body: authorize,
    });
    const code = new URL(consent.headers.get('location') || '').searchParams.get('code') || '';
    const tokenResponse = await fetch(BASE + '/api/oauth/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        code,
        client_id: reg.j.client_id,
        redirect_uri: 'https://client.example/cb',
        code_verifier: verifier,
      }),
    });
    assert.equal(tokenResponse.status, 200);
    const grant = (await tokenResponse.json()) as Json;
    assert.ok(String(grant.access_token).startsWith('hubmcp_'));
    assert.equal(grant.token_type, 'Bearer');
    assert.equal((await rpc(grant.access_token, 'ping')).s, 200);
    const tokens = (await call('GET', '/admin/ai/tokens')).j.items as Json[];
    const oauthToken = tokens.find((item) => item.name === 'OAuth · Second client');
    assert.ok(oauthToken && oauthToken.active);
    assert.ok(!JSON.stringify(oauthToken).includes(grant.access_token));
    // Revoking it in /admin also ends OAuth access.
    assert.equal((await call('DELETE', '/admin/ai/tokens/' + oauthToken.id)).s, 200);
    assert.equal((await rpc(grant.access_token, 'ping')).s, 401);
  });
  await ok('mcp: failed logins are rate limited (20 per minute per IP)', async () => {
    let last = 0;
    for (let i = 0; i < 25; i++) last = (await rpc('hubmcp_' + 'y'.repeat(40), 'ping')).s;
    assert.equal(last, 429);
  });
  await ok('mcp: GET not supported; kill switch closes everything again', async () => {
    assert.equal((await fetch(BASE + '/api/mcp')).status, 405);
    await call('PUT', '/admin/settings', { ai: { enabled: false } });
    assert.equal((await rpc(draftsTok, 'ping')).s, 503);
  });

  /* ---------- cache, health, rate limit (Supabase migration) ---------- */
  await ok(
    'cache: public bundle carries CDN policy, cache tag and ETag; If-None-Match -> 304',
    async () => {
      const r1 = await fetch(BASE + '/api/public');
      assert.equal(r1.status, 200);
      assert.match(
        r1.headers.get('vercel-cdn-cache-control') || '',
        /s-maxage=300.*stale-while-revalidate/,
      );
      assert.equal(r1.headers.get('vercel-cache-tag'), 'hub-public');
      assert.match(r1.headers.get('cache-control') || '', /max-age=0/);
      const et = r1.headers.get('etag');
      assert.ok(et);
      assert.equal(
        (await fetch(BASE + '/api/public', { headers: { 'If-None-Match': et } })).status,
        304,
      );
    },
  );
  await ok('cache: admin API is never cached or tagged', async () => {
    const r = await fetch(BASE + '/api/admin/overview', { headers: { Cookie: cookie } });
    assert.equal(r.status, 200);
    assert.equal(r.headers.get('cache-control'), 'no-store');
    assert.ok(!r.headers.get('vercel-cache-tag'));
  });
  await ok(
    'cache: publishing changes the ETag (a 304 can never hide new content) and deleting restores it',
    async () => {
      const e1 = (await fetch(BASE + '/api/public')).headers.get('etag');
      const c = await call('POST', '/admin/opportunities', {
        title: 'ETag test',
        type: 'course',
        published: true,
      });
      assert.equal(c.s, 201);
      assert.notEqual((await fetch(BASE + '/api/public')).headers.get('etag'), e1);
      assert.equal((await call('DELETE', '/admin/opportunities/' + c.j.id)).s, 200);
      assert.equal((await fetch(BASE + '/api/public')).headers.get('etag'), e1);
    },
  );
  await ok('pulse: ephemeral storage disables pulse without breaking the site', async () => {
    const disabledPort = PORT + 200;
    const disabledBase = 'http://localhost:' + disabledPort;
    const disabledServer = spawn(
      process.execPath,
      [path.join(root, 'scripts', 'api-server.ts')],
      {
        cwd: root,
        env: Object.assign({}, env, {
          PORT: String(disabledPort),
          VERCEL: '1',
          SUPABASE_URL: '',
          SUPABASE_SERVICE_ROLE_KEY: '',
          SUPABASE_SECRET_KEY: '',
          NEXT_PUBLIC_SUPABASE_URL: '',
        }),
      },
    );
    try {
      for (let i = 0; i < 40; i++) {
        try {
          await fetch(disabledBase + '/');
          break;
        } catch {
          await new Promise((resolve) => setTimeout(resolve, 150));
        }
      }
      const response = await fetch(disabledBase + '/api/pulse/visit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Origin: disabledBase },
        body: JSON.stringify({ vid: pulseVisitorA }),
      });
      assert.equal(response.status, 200);
      assert.deepEqual(await response.json(), { disabled: true });
    } finally {
      disabledServer.kill();
    }
  });
  await ok('pulse: a missing database migration degrades to disabled', async () => {
    const missingPort = PORT + 300;
    const missingMockPort = PORT + 400;
    const missingBase = 'http://localhost:' + missingPort;
    const missingKey = 'sb_secret_missing_pulse_migration';
    const missingMock = createPostgrestMock(missingMockPort, missingKey, {
      pulseRpcs: false,
    });
    const missingServer = spawn(
      process.execPath,
      [path.join(root, 'scripts', 'api-server.ts')],
      {
        cwd: root,
        env: Object.assign({}, env, {
          PORT: String(missingPort),
          SUPABASE_URL: 'http://localhost:' + missingMockPort,
          SUPABASE_SERVICE_ROLE_KEY: missingKey,
          SUPABASE_SECRET_KEY: '',
          NEXT_PUBLIC_SUPABASE_URL: '',
        }),
      },
    );
    try {
      for (let i = 0; i < 40; i++) {
        try {
          await fetch(missingBase + '/');
          break;
        } catch {
          await new Promise((resolve) => setTimeout(resolve, 150));
        }
      }
      const response = await fetch(missingBase + '/api/pulse/visit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Origin: missingBase },
        body: JSON.stringify({ vid: pulseVisitorA }),
      });
      assert.equal(response.status, 200);
      assert.deepEqual(await response.json(), { disabled: true });
    } finally {
      missingServer.kill();
      missingMock.close();
    }
  });
  await ok('courses: lessons are validated, cleaned and published with the course', async () => {
    const lesson = { videoId: 'dQw4w9WgXcQ', title: 'الدرس الأول', note: 'مقدمة', extra: 'x' };
    const created = await call('POST', '/admin/courses', {
      title: 'كورس اختبار',
      published: true,
      lessons: [lesson, lesson],
    });
    assert.equal(created.s, 201);
    assert.deepEqual(created.j.lessons, [
      { videoId: lesson.videoId, title: lesson.title, note: lesson.note },
    ]);
    const bad = await call('PUT', '/admin/courses/' + created.j.id, {
      lessons: [{ videoId: 'bad', title: 'x' }],
    });
    assert.equal(bad.s, 422);
    const invalid = await call('POST', '/admin/youtube/playlist', { url: 'not a link' });
    assert.equal(invalid.s, 400);
    assert.equal((await call('DELETE', '/admin/courses/' + created.j.id)).s, 200);
  });
  await ok('mcp courses: lessons, sections, versions, bulk, history, rollback, approvals', async () => {
    const col = (o: Json) => ({
      read: 'all',
      create: 'deny',
      update: 'deny',
      delete: 'deny',
      publish: 'deny',
      denyFields: [],
      ...o,
    });
    const LOTS = { limits: { perMinute: 1000, writesPerDay: 1000 } };
    const permsCourses = (o: Json) => ({ ...perms(), collections: { courses: col(o) } });
    const writer = (await mk('course-writer', permsCourses({ create: 'allow', update: 'allow' }), LOTS)).token;
    const publisher = (await mk('course-publisher', permsCourses({ update: 'allow', publish: 'allow' }), LOTS)).token;
    const gated = (await mk('course-approval', permsCourses({ update: 'approval' }), LOTS)).token;
    assert.equal((await call('PUT', '/admin/settings', { ai: { enabled: true } })).s, 200);
    const A = 'aaaaaaaaaaa', B = 'bbbbbbbbbbb', C = 'ccccccccccc';
    const made = await call('POST', '/admin/courses', {
      title: 'كورس Go',
      lessons: [
        { videoId: A, title: 'الأول', note: 'ن١' },
        { videoId: B, title: 'الثاني', note: 'ن٢' },
        { videoId: C, title: 'الثالث', note: 'ن٣' },
      ],
    });
    assert.equal(made.s, 201);
    const id = made.j.id;
    assert.equal(made.j.version, 1);

    const names = (await rpc(writer, 'tools/list')).j.result.tools.map((t: Json) => t.name);
    for (const n of ['update_course_lesson', 'bulk_update_lessons', 'reorder_course_lessons', 'create_course_section', 'sync_youtube_playlist', 'rollback_content', 'bulk_update_courses'])
      assert.ok(names.includes(n), n);
    assert.ok(!names.includes('publish_course'), 'publish tool hidden without publish permission');
    assert.ok((await rpc(publisher, 'tools/list')).j.result.tools.some((t: Json) => t.name === 'publish_course'));

    const list = (await tool(writer, 'list_course_lessons', { courseId: id })).data;
    assert.equal(list.total, 3);
    assert.equal(list.version, 1);
    assert.equal(list.lessons[0].description, '');

    // partial lesson update: only the sent field changes, videoId and others untouched
    const u = await tool(writer, 'update_course_lesson', {
      courseId: id, videoId: B, description: '## عنوان\n\n```go\nfmt.Println(1)\n```', expectedVersion: 1,
    });
    assert.equal(u.data.status, 'updated');
    assert.equal(u.data.version, 2);
    const after = (await tool(writer, 'list_course_lessons', { courseId: id })).data.lessons;
    assert.deepEqual(after.map((l: Json) => l.videoId), [A, B, C]);
    assert.equal(after[1].title, 'الثاني');
    assert.equal(after[1].note, 'ن٢');
    assert.match(after[1].description, /fmt\.Println/);
    assert.equal(after[0].description, '');

    // stale version is rejected with a structured error
    const stale = await tool(writer, 'update_course_lesson', { courseId: id, videoId: A, note: 'x', expectedVersion: 1 });
    assert.ok(stale.err);
    assert.equal(stale.env.error.code, 'version_conflict');
    // dry run saves nothing
    const dry = await tool(writer, 'update_course_lesson', { courseId: id, videoId: A, note: 'تجربة', dryRun: true });
    assert.equal(dry.data.status, 'dry_run');
    assert.equal((await tool(writer, 'get_course_lesson', { courseId: id, videoId: A })).data.lesson.note, 'ن١');
    // unknown video / validation errors
    assert.ok((await tool(writer, 'update_course_lesson', { courseId: id, videoId: 'zzzzzzzzzzz', note: 'x' })).err);
    assert.equal((await tool(writer, 'update_course_lesson', { courseId: id, videoId: A, title: '' })).env.error.code, 'tool_error');

    // sections + bulk with per-item results
    const sec = (await tool(writer, 'create_course_section', { courseId: id, title: 'الأساسيات' })).data;
    const sid = sec.section.id;
    assert.ok((await tool(writer, 'update_course_lesson', { courseId: id, videoId: A, sectionId: 'nope' })).err);
    const bulk = (await tool(writer, 'bulk_update_lessons', {
      courseId: id,
      updates: [
        { videoId: A, sectionId: sid, note: 'جديد ١' },
        { videoId: 'zzzzzzzzzzz', note: 'x' },
        { videoId: C, sectionId: sid },
      ],
    })).data;
    assert.equal(bulk.applied, 2);
    assert.equal(bulk.failed, 1);
    assert.deepEqual(bulk.results.map((r: Json) => r.ok), [true, false, true]);
    const atomic = (await tool(writer, 'bulk_update_lessons', {
      courseId: id, atomic: true,
      updates: [{ videoId: B, note: 'لن يحدث' }, { videoId: 'zzzzzzzzzzz', note: 'x' }],
    })).data;
    assert.equal(atomic.status, 'nothing_applied');
    assert.equal((await tool(writer, 'get_course_lesson', { courseId: id, videoId: B })).data.lesson.note, 'ن٢');
    assert.equal((await tool(writer, 'list_course_sections', { courseId: id })).data.sections[0].lessonCount, 2);

    // reorder keeps every lesson and its data
    await tool(writer, 'reorder_course_lessons', { courseId: id, videoIds: [C, A] });
    const order = (await tool(writer, 'list_course_lessons', { courseId: id, brief: true })).data.lessons;
    assert.deepEqual(order.map((l: Json) => l.videoId), [C, A, B]);
    assert.equal(order[2].hasDescription, true);

    // a whole-list update that omits description/section must not wipe them
    await tool(writer, 'update_course', { id, lessons: [{ videoId: B, title: 'الثاني (معدل)' }, { videoId: C, title: 'الثالث' }] });
    const kept = (await tool(writer, 'get_course_lesson', { courseId: id, videoId: B })).data.lesson;
    assert.equal(kept.title, 'الثاني (معدل)');
    assert.match(kept.description, /fmt\.Println/);
    // the admin editor sends complete objects back: extras survive
    const admin = await call('GET', '/admin/courses');
    const row = admin.j.find((c: Json) => c.id === id);
    assert.equal((await call('PUT', '/admin/courses/' + id, { title: 'كورس Go', lessons: row.lessons })).s, 200);
    assert.match((await tool(writer, 'get_course_lesson', { courseId: id, videoId: B })).data.lesson.description, /fmt/);

    // deleting a section unassigns its lessons, keeps them
    const del = (await tool(writer, 'delete_course_section', { courseId: id, sectionId: sid })).data;
    assert.equal(del.lessonsUnassigned, 1);
    assert.equal((await tool(writer, 'list_course_lessons', { courseId: id })).data.total, 2);

    // history + rollback
    const hist = (await tool(writer, 'get_content_history', { collection: 'courses', id })).data;
    assert.ok(hist.versions.length >= 4);
    assert.equal(hist.versions[0].version, hist.currentVersion);
    const v1 = (await tool(writer, 'get_content_version', { collection: 'courses', id, version: 1 })).data;
    assert.equal(v1.item.lessons.length, 3);
    const rb = (await tool(writer, 'rollback_content', { collection: 'courses', id, version: 1 })).data;
    assert.equal(rb.status, 'rolled_back');
    const back = (await tool(writer, 'list_course_lessons', { courseId: id })).data;
    assert.deepEqual(back.lessons.map((l: Json) => l.videoId), [A, B, C]);
    assert.equal(back.lessons[1].description, '', 'rollback restores the exact old lesson data');
    assert.equal(back.lessons[1].title, 'الثاني');

    // validate / preview / generic dry run / bulk on the collection
    const val = (await tool(writer, 'validate_content', { collection: 'courses', fields: { title: '', level: 'x' } })).data;
    assert.equal(val.valid, false);
    assert.ok(val.errors.title && val.errors.level);
    const pv = (await tool(writer, 'preview_content_update', { collection: 'courses', id, fields: { description: 'وصف' } })).data;
    assert.deepEqual(pv.changes.map((c: Json) => c.field), ['description']);
    const bc = (await tool(writer, 'bulk_update_courses', { updates: [{ id, description: 'د' }, { id: 'nope', description: 'x' }] })).data;
    assert.equal(bc.applied, 1);
    assert.equal(bc.results[1].ok, false);
    const upd = await tool(writer, 'update_course', { id, duration: 'شهر' });
    assert.equal(upd.data.version, upd.data.item.version);

    // publishing has its own permission; unpublish/bulk ids
    const pub = (await tool(publisher, 'publish_course', { ids: [id, 'nope'] })).data;
    assert.equal(pub.results[0].status, 'published');
    assert.equal(pub.results[1].ok, false);
    assert.equal((await tool(publisher, 'unpublish_course', { id })).data.results[0].status, 'unpublished');

    // approval mode: lesson edit waits; stale approval fails clearly
    const g1 = (await tool(gated, 'update_course_lesson', { courseId: id, videoId: A, note: 'بعد الموافقة' })).data;
    assert.equal(g1.status, 'pending_approval');
    assert.equal((await tool(writer, 'get_course_lesson', { courseId: id, videoId: A })).data.lesson.note, 'ن١');
    const mine = (await tool(gated, 'list_my_proposals', {})).data;
    assert.equal(mine.proposals[0].status, 'pending');
    assert.equal((await tool(gated, 'get_proposal', { id: g1.proposalId })).data.status, 'pending');
    assert.ok((await tool(writer, 'get_proposal', { id: g1.proposalId })).err, "another token cannot see it");
    assert.equal((await call('POST', '/admin/ai/proposals/' + g1.proposalId + '/approve')).j.status, 'approved');
    assert.equal((await tool(writer, 'get_course_lesson', { courseId: id, videoId: A })).data.lesson.note, 'بعد الموافقة');
    const g2 = (await tool(gated, 'update_course_lesson', { courseId: id, videoId: A, note: 'قديم' })).data;
    await tool(writer, 'update_course_lesson', { courseId: id, videoId: A, note: 'تغيّر قبل الموافقة' });
    assert.equal((await call('POST', '/admin/ai/proposals/' + g2.proposalId + '/approve')).j.status, 'failed');
    assert.equal((await tool(gated, 'get_proposal', { id: g2.proposalId })).data.status, 'failed');

    // YouTube tools: bad input is a structured error (no network needed)
    const yt = await tool(writer, 'get_youtube_playlist', { url: 'not a link' });
    assert.ok(yt.err);
    assert.equal(yt.env.error.code, 'bad_playlist');
    assert.equal((await call('DELETE', '/admin/courses/' + id)).s, 200);
    // deleted items keep their history
    assert.ok((await tool(writer, 'get_content_history', { collection: 'courses', id })).data.versions.some((v: Json) => v.action === 'delete'));
    assert.equal((await call('PUT', '/admin/settings', { ai: { enabled: false } })).s, 200);
  });
  await ok('health: round-trips the database', async () => {
    const r = await call('GET', '/health');
    assert.equal(r.s, 200);
    assert.equal(r.j.ok, true);
    assert.equal(r.j.storage, BACKEND === 'mock' ? 'supabase' : 'local-file');
    assert.equal(r.j.thumbnailStorage, BACKEND === 'mock' ? 'supabase' : 'local');
  });
  await ok('rate limit: suggestions are capped at 5 per hour per IP', async () => {
    const post = () =>
      call('POST', '/suggestions', { text: 'اقتراح تجريبي طويل كفاية' }, { cookie: false });
    assert.equal((await post()).s, 201);
    assert.equal((await post()).s, 201);
    assert.equal((await post()).s, 429);
  });
  console.log(process.exitCode ? 'SOME TESTS FAILED' : 'all ' + n + ' passed');
  stop();
})().catch((e) => {
  console.error(e);
  stop();
  process.exit(1);
});
