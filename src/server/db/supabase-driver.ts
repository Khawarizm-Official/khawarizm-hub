import type { DbDriver, DeleteOptions, FilterValue, Row, SelectOptions } from './types';
import { assertSafeDelete } from './types';

/* Supabase Postgres through its REST API (PostgREST) with the service-role key.
   No SDK, no dependencies: plain fetch. */

const REQUEST_TIMEOUT_MS = 8000;
/** Legacy JWT keys start with this and must also be sent as a Bearer token. */
const LEGACY_JWT_PREFIX = 'eyJ';

function filterQuery(
  equals: Record<string, FilterValue> = {},
  lessThan: Record<string, FilterValue> = {},
): string {
  let query = '';
  for (const [column, value] of Object.entries(equals)) {
    query += `&${column}=eq.${encodeURIComponent(value)}`;
  }
  for (const [column, value] of Object.entries(lessThan)) {
    query += `&${column}=lt.${encodeURIComponent(value)}`;
  }
  return query;
}

export function createSupabaseDriver(baseUrl: string, key: string): DbDriver {
  async function rest(method: string, path: string, body?: unknown, prefer?: string) {
    const headers: Record<string, string> = {
      apikey: key,
      'Content-Type': 'application/json',
      Accept: 'application/json',
    };
    // New sb_secret_... keys go in `apikey` only.
    if (key.startsWith(LEGACY_JWT_PREFIX)) headers.Authorization = 'Bearer ' + key;
    if (prefer) headers.Prefer = prefer;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    try {
      const response = await fetch(baseUrl + '/rest/v1/' + path, {
        method,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: controller.signal,
      });
      const text = await response.text();
      if (!response.ok) throw new Error('db_' + response.status + ' ' + text.slice(0, 300));
      return text ? (JSON.parse(text) as unknown) : null;
    } finally {
      clearTimeout(timer);
    }
  }

  const rows = (result: unknown): Row[] => (result as Row[] | null) || [];

  return {
    async select(table, options: SelectOptions = {}) {
      let path = `${table}?select=${options.columns || '*'}${filterQuery(options.eq, options.lt)}`;
      if (options.order) path += '&order=' + options.order;
      if (options.limit != null) path += '&limit=' + options.limit;
      if (options.offset) path += '&offset=' + options.offset;
      return rows(await rest('GET', path));
    },
    async upsert(table, row, conflictColumns) {
      const result = await rest(
        'POST',
        `${table}?on_conflict=${conflictColumns}`,
        row,
        'resolution=merge-duplicates,return=representation',
      );
      return rows(result)[0];
    },
    async insert(table, row) {
      return rows(await rest('POST', table, row, 'return=representation'))[0];
    },
    async delete(table, options: DeleteOptions) {
      assertSafeDelete(options);
      const query = filterQuery(options.eq, options.lt).slice(1);
      return rows(await rest('DELETE', `${table}?${query}`, undefined, 'return=representation'));
    },
    async rpc(functionName, args = {}) {
      return rest('POST', 'rpc/' + functionName, args);
    },
  };
}
