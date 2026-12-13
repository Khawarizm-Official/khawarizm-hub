/* Minimal in-memory imitation of the PostgREST endpoints the Supabase driver uses (eq/lt filters,
   order, limit, offset, upsert, delete, 2 RPCs, column validation).
   It lets `bun run test:api` run the real Supabase code path (URLs, headers, encoding, RPC
   argument names) with no network. It encodes OUR assumptions about PostgREST, so it does not
   replace one smoke test on the real project (see docs/SUPABASE.md). */
import http from 'node:http';

type Row = Record<string, unknown>;
type Filter = [column: string, operator: string, value: string];
type Reply = [status: number, body?: unknown];

const COLUMNS: Record<string, string[]> = {
  hub_items: ['collection', 'id', 'published', 'sort_order', 'created_at', 'updated_at', 'data'],
  hub_settings: ['key', 'value', 'updated_at'],
  hub_ai_tokens: ['id', 'hash', 'created_at', 'data'],
  hub_ai_proposals: ['id', 'status', 'created_at', 'data'],
  hub_ai_audit: ['id', 't', 'data'],
  hub_oauth_codes: ['hash', 'expires_at', 'created_at'],
  hub_visitors: ['vid', 'num', 'created_at'],
  hub_seen: ['kind', 'subject', 'actor', 'created_at', 'n'],
  hub_counters: ['key', 'n'],
};
const PRIMARY_KEYS: Record<string, string[]> = {
  hub_items: ['collection', 'id'],
  hub_settings: ['key'],
  hub_ai_tokens: ['id'],
  hub_ai_proposals: ['id'],
  hub_ai_audit: ['id'],
  hub_oauth_codes: ['hash'],
  hub_visitors: ['vid'],
  hub_seen: ['kind', 'subject', 'actor'],
  hub_counters: ['key'],
};
const RESERVED_PARAMS = ['select', 'order', 'limit', 'offset', 'on_conflict'];

const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value));
const isLess = (a: unknown, b: string) =>
  Number.isNaN(Number(a)) || Number.isNaN(Number(b)) ? String(a) < b : Number(a) < Number(b);

/** Starts the mock on `port`; requests must carry `key` as the apikey header. */
export function createPostgrestMock(
  port: number,
  key: string,
  options: { pulseRpcs?: boolean } = {},
): http.Server {
  const tables: Record<string, Row[]> = {};
  Object.keys(COLUMNS).forEach((name) => (tables[name] = []));
  const storageBuckets = new Map<string, Record<string, unknown>>();
  const storageObjects = new Map<string, { bytes: Buffer; contentType: string }>();
  const rateWindows = new Map<string, { hits: number; reset: number }>();

  function filtersOf(url: URL, table: string): Filter[] {
    const filters: Filter[] = [];
    for (const [column, value] of url.searchParams) {
      if (RESERVED_PARAMS.includes(column)) continue;
      if (!COLUMNS[table].includes(column)) {
        throw [400, { code: '42703', message: 'column ' + column + ' does not exist' }];
      }
      const match = value.match(/^(eq|lt)\.([\s\S]*)$/);
      if (!match) throw [400, { message: 'bad filter on ' + column }];
      filters.push([column, match[1], match[2]]);
    }
    return filters;
  }

  const hits = (row: Row, filters: Filter[]) =>
    filters.every(([column, operator, value]) =>
      operator === 'eq' ? String(row[column]) === value : isLess(row[column], value),
    );

  function rateLimit(body: Row): Reply {
    const rateKey = body.p_key;
    const now = Date.now();
    if (
      typeof rateKey !== 'string' ||
      !Number.isInteger(body.p_max) ||
      !Number.isInteger(body.p_sec)
    ) {
      return [
        404,
        { code: 'PGRST202', message: 'no function matches the given name and argument names' },
      ];
    }
    const window = rateWindows.get(rateKey);
    if (!window || window.reset <= now) {
      rateWindows.set(rateKey, { hits: 1, reset: now + (body.p_sec as number) * 1000 });
    } else window.hits++;
    return [200, (rateWindows.get(rateKey) as { hits: number }).hits <= (body.p_max as number)];
  }

  function pulseBump(key: string): number {
    const row = tables.hub_counters.find((counter) => counter.key === key);
    if (row) {
      row.n = Number(row.n || 0) + 1;
      return Number(row.n);
    }
    tables.hub_counters.push({ key, n: 1 });
    return 1;
  }

  function pulseVisit(body: Row): Reply {
    const vid = body.p_vid;
    const day = body.p_day;
    if (typeof vid !== 'string' || typeof day !== 'string') {
      return [400, { message: 'hub_visit requires p_vid and p_day' }];
    }

    let visitor = tables.hub_visitors.find((row) => row.vid === vid);
    const fresh = !visitor;
    if (!visitor) {
      const num = pulseBump('visitors');
      visitor = { vid, num, created_at: new Date().toISOString() };
      tables.hub_visitors.push(visitor);
    }

    const record = (kind: string, subject: string) => {
      const found = tables.hub_seen.find(
        (row) => row.kind === kind && row.subject === subject && row.actor === vid,
      );
      if (found) return found;
      const n = pulseBump(kind + ':' + subject);
      const row = { kind, subject, actor: vid, created_at: new Date().toISOString(), n };
      tables.hub_seen.push(row);
      return row;
    };
    const rank = Number(record('day', day).n);
    record('month', day.slice(0, 7));
    record('year', day.slice(0, 4));

    if (Math.random() < 0.01) {
      const cutoff = Date.now() - 40 * 24 * 60 * 60 * 1000;
      tables.hub_seen = tables.hub_seen.filter((row) => {
        if (row.kind !== 'day') return true;
        const createdAt = Date.parse(String(row.created_at || ''));
        return !Number.isFinite(createdAt) || createdAt >= cutoff;
      });
    }

    return [
      200,
      {
        number: Number(visitor.num || 0),
        fresh,
        rank,
        today: Number(
          tables.hub_counters.find((counter) => counter.key === 'day:' + day)?.n || 0,
        ),
      },
    ];
  }

  function pulseTrack(body: Row): Reply {
    const kind = body.p_kind;
    const subject = body.p_subject;
    const actor = body.p_actor;
    const counter = body.p_counter;
    if (
      typeof kind !== 'string' ||
      typeof subject !== 'string' ||
      typeof actor !== 'string' ||
      typeof counter !== 'string'
    ) {
      return [400, { message: 'hub_track requires four text arguments' }];
    }
    const seen = tables.hub_seen.find(
      (row) => row.kind === kind && row.subject === subject && row.actor === actor,
    );
    if (seen) return [200, false];
    tables.hub_seen.push({
      kind,
      subject,
      actor,
      created_at: new Date().toISOString(),
    });
    pulseBump(counter);
    return [200, true];
  }

  function pulseCounts(body: Row): Reply {
    const keys = body.p_keys;
    if (!Array.isArray(keys) || keys.some((key) => typeof key !== 'string')) {
      return [400, { message: 'hub_counts requires p_keys' }];
    }
    const counts: Record<string, number> = {};
    for (const key of keys) {
      const row = tables.hub_counters.find((counter) => counter.key === key);
      if (row) counts[key] = Number(row.n || 0);
    }
    return [200, counts];
  }

  function publicBundle(): Reply {
    const published = (collection: string) =>
      tables.hub_items.filter((r) => r.collection === collection && r.published).map((r) => r.data);
    const settings = tables.hub_settings.find((r) => r.key === 'main');
    return [
      200,
      {
        settings: settings ? settings.value : {},
        opportunities: published('opportunities'),
        courses: published('courses'),
        groups: published('groups'),
        activities: published('activities'),
      },
    ];
  }

  function select(url: URL, table: string, filters: Filter[]): Reply {
    let rows = tables[table].filter((row) => hits(row, filters));
    const order = url.searchParams.get('order');
    if (order) {
      const [column, direction] = order.split('.');
      if (!COLUMNS[table].includes(column)) return [400, { message: 'bad order column' }];
      const sign = direction === 'desc' ? -1 : 1;
      rows = rows
        .slice()
        .sort(
          (x, y) =>
            ((x[column] as number) > (y[column] as number)
              ? 1
              : (x[column] as number) < (y[column] as number)
                ? -1
                : 0) * sign,
        );
    }
    rows = rows.slice(Number(url.searchParams.get('offset')) || 0);
    const limit = url.searchParams.get('limit');
    if (limit != null) rows = rows.slice(0, Number(limit));
    return [200, clone(rows)];
  }

  function insertRows(url: URL, table: string, prefer: string, body: Row | Row[]): Reply {
    const input = Array.isArray(body) ? body : [body];
    const upsert = prefer.includes('resolution=merge-duplicates');
    const conflict = (url.searchParams.get('on_conflict') || '').split(',').filter(Boolean);
    const saved: Row[] = [];
    for (const row of input) {
      for (const column of Object.keys(row)) {
        if (!COLUMNS[table].includes(column)) {
          return [
            400,
            { code: 'PGRST204', message: `Could not find the '${column}' column of '${table}'` },
          ];
        }
      }
      if (table === 'hub_ai_audit' && row.id == null) {
        row.id = tables[table].reduce((max, existing) => Math.max(max, Number(existing.id)), 0) + 1;
      }
      const keys = upsert
        ? conflict.length
          ? conflict
          : PRIMARY_KEYS[table]
        : PRIMARY_KEYS[table];
      const index = tables[table].findIndex((existing) =>
        keys.every((k) => existing[k] === row[k]),
      );
      if (index >= 0 && !upsert) return [409, { code: '23505', message: 'duplicate key' }];
      if (index >= 0) {
        Object.assign(tables[table][index], clone(row));
        saved.push(tables[table][index]);
      } else {
        tables[table].push(clone(row));
        saved.push(tables[table][tables[table].length - 1]);
      }
    }
    return [201, prefer.includes('return=representation') ? clone(saved) : undefined];
  }

  function storage(
    method: string,
    url: URL,
    body: Buffer,
    contentType: string,
  ): [number, unknown, string] {
    const bucketMatch = url.pathname.match(/^\/storage\/v1\/bucket\/([^/]+)$/);
    if (bucketMatch) {
      const id = decodeURIComponent(bucketMatch[1]);
      if (method === 'GET') {
        const bucket = storageBuckets.get(id);
        return bucket
          ? [200, clone(bucket), 'application/json']
          : [404, { message: 'Bucket not found' }, 'application/json'];
      }
      return [405, { message: 'method not allowed' }, 'application/json'];
    }

    if (url.pathname === '/storage/v1/bucket' && method === 'POST') {
      const input = JSON.parse(body.toString('utf8') || '{}') as Row;
      const id = String(input.id || input.name || '');
      if (!id) return [400, { message: 'bucket id is required' }, 'application/json'];
      if (storageBuckets.has(id)) {
        return [409, { message: 'Bucket already exists' }, 'application/json'];
      }
      const bucket = { ...input, id, name: input.name || id };
      storageBuckets.set(id, bucket);
      return [200, clone(bucket), 'application/json'];
    }

    const objectMatch = url.pathname.match(/^\/storage\/v1\/object\/([^/]+)\/(.+)$/);
    if (objectMatch) {
      const bucket = decodeURIComponent(objectMatch[1]);
      const key = objectMatch[2]
        .split('/')
        .map((part) => decodeURIComponent(part))
        .join('/');
      const objectKey = bucket + '/' + key;
      if (!storageBuckets.has(bucket)) {
        return [404, { message: 'Bucket not found' }, 'application/json'];
      }
      if (method === 'POST') {
        storageObjects.set(objectKey, { bytes: Buffer.from(body), contentType });
        return [200, { Key: key }, 'application/json'];
      }
      if (method === 'GET') {
        const object = storageObjects.get(objectKey);
        return object
          ? [200, object.bytes, object.contentType]
          : [404, { message: 'Object not found' }, 'application/json'];
      }
      if (method === 'DELETE') {
        if (!storageObjects.delete(objectKey)) {
          return [404, { message: 'Object not found' }, 'application/json'];
        }
        return [200, { Key: key }, 'application/json'];
      }
      return [405, { message: 'method not allowed' }, 'application/json'];
    }

    return [404, { message: 'Storage endpoint not found' }, 'application/json'];
  }

  function handle(method: string, url: URL, prefer: string, body: unknown): Reply {
    const match = url.pathname.match(/^\/rest\/v1\/(.+)$/);
    if (!match) return [404, { message: 'not found' }];
    const name = decodeURIComponent(match[1]);
    if (name === 'rpc/hub_rate_limit') return rateLimit(body as Row);
    if (name === 'rpc/hub_public_bundle') return publicBundle();
    const pulseRpcNames = ['hub_bump', 'hub_visit', 'hub_track', 'hub_counts'];
    if (options.pulseRpcs === false && pulseRpcNames.includes(name.replace('rpc/', ''))) {
      return [404, { code: 'PGRST202', message: 'unknown function' }];
    }
    if (name === 'rpc/hub_bump') {
      const key = (body as Row)?.p_key;
      return typeof key === 'string'
        ? [200, pulseBump(key)]
        : [400, { message: 'hub_bump requires p_key' }];
    }
    if (name === 'rpc/hub_visit') return pulseVisit((body || {}) as Row);
    if (name === 'rpc/hub_track') return pulseTrack((body || {}) as Row);
    if (name === 'rpc/hub_counts') return pulseCounts((body || {}) as Row);
    if (name.startsWith('rpc/')) return [404, { code: 'PGRST202', message: 'unknown function' }];
    if (!tables[name])
      return [404, { code: '42P01', message: 'relation ' + name + ' does not exist' }];
    const filters = filtersOf(url, name);
    if (method === 'GET') return select(url, name, filters);
    if (method === 'POST') return insertRows(url, name, prefer, body as Row | Row[]);
    if (method === 'DELETE') {
      if (!filters.length) return [400, { message: 'DELETE requires a WHERE clause' }];
      const gone = tables[name].filter((row) => hits(row, filters));
      tables[name] = tables[name].filter((row) => !hits(row, filters));
      return [200, prefer.includes('return=representation') ? clone(gone) : undefined];
    }
    return [405, { message: 'method not allowed' }];
  }

  return http
    .createServer((req, res) => {
      const chunks: Buffer[] = [];
      req.on('data', (chunk) => {
        chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
      });
      req.on('end', () => {
        const raw = Buffer.concat(chunks);
        const reply = (status: number, body?: unknown, contentType = 'application/json') => {
          res.statusCode = status;
          res.setHeader('Content-Type', contentType);
          if (body === undefined) return res.end();
          if (Buffer.isBuffer(body)) return res.end(body);
          res.end(JSON.stringify(body));
        };
        try {
          if (req.headers.apikey !== key) return reply(401, { message: 'Invalid API key' });
          if (
            req.headers.authorization &&
            (!key.startsWith('eyJ') || req.headers.authorization !== 'Bearer ' + key)
          ) {
            return reply(401, { message: 'Invalid Authorization header' });
          }
          const url = new URL(req.url || '/', 'http://x');
          const method = req.method || 'GET';
          if (url.pathname.startsWith('/storage/v1/')) {
            const [status, body, contentType] = storage(
              method,
              url,
              raw,
              String(req.headers['content-type'] || 'application/octet-stream'),
            );
            return reply(status, body, contentType);
          }
          const prefer = String(req.headers.prefer || '');
          const text = raw.toString('utf8');
          const [status, json] = handle(method, url, prefer, text ? JSON.parse(text) : undefined);
          reply(status, json);
        } catch (error) {
          if (Array.isArray(error)) return reply(error[0], error[1]);
          reply(500, { message: String((error as Error)?.message || error) });
        }
      });
    })
    .listen(port);
}
