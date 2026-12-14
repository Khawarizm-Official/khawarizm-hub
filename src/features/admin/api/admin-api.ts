import type { CollectionName } from '@/shared/types/domain';
import type {
  AdminItem,
  AdminOverview,
  AdminSettings,
  AuditEntry,
  CreatedToken,
  Proposal,
  PublicAiToken,
  TokenForm,
  TokenList,
  PlaylistImport,
  YoutubePreview,
} from './api-types';
import { previewRequest } from './preview-adapter';

type Method = 'GET' | 'POST' | 'PUT' | 'DELETE';
type Body = Record<string, unknown>;

/** Browser cache keys of the public site's data (cleared after every admin write). */
const PUBLIC_CACHE_PREFIX = 'hub:c1:';

export class AdminApiError extends Error {
  status?: number;
  fields?: Record<string, string>;
}

/** After a successful admin write, clear this browser's cached public data so the owner sees it. */
function clearCachedPublicData(): void {
  try {
    Object.keys(localStorage).forEach((key) => {
      if (key.indexOf(PUBLIC_CACHE_PREFIX) === 0) localStorage.removeItem(key);
    });
  } catch {
    // Storage may be unavailable; the cache then simply expires by itself.
  }
}

async function sendRequest<T>(method: Method, path: string, body?: Body): Promise<T> {
  const response = await fetch('/api' + path, {
    method,
    credentials: 'same-origin',
    headers: { 'X-Hub-Admin': '1', ...(body ? { 'Content-Type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new AdminApiError(json.message || json.error || 'حصلت مشكلة');
    error.status = response.status;
    error.fields = json.fields;
    throw error;
  }
  if (method !== 'GET') clearCachedPublicData();
  return json as T;
}

/** The dashboard counts are reused for this long (badges + overview share one request). */
const OVERVIEW_TTL_MS = 20_000;

/** The typed client for every admin endpoint. `preview` swaps the network for an in-memory demo. */
export function createAdminApi(preview: boolean) {
  const request = <T>(method: Method, path: string, body?: Body): Promise<T> =>
    preview
      ? (previewRequest(method, path, body) as Promise<T>)
      : sendRequest<T>(method, path, body);

  /* Stale-while-revalidate for the admin: the last list of a collection is shown at once when you
     come back to it, and refreshed from the server in the background. Writes keep it current. */
  const lists = new Map<CollectionName, AdminItem[]>();
  let overviewCache: { at: number; value: AdminOverview } | null = null;
  const touch = () => {
    overviewCache = null;
  };
  const patchList = (collection: CollectionName, change: (items: AdminItem[]) => AdminItem[]) => {
    const current = lists.get(collection);
    if (current) lists.set(collection, change(current));
  };

  return {
    overview: async (options: { fresh?: boolean } = {}) => {
      if (!options.fresh && overviewCache && Date.now() - overviewCache.at < OVERVIEW_TTL_MS) {
        return overviewCache.value;
      }
      const value = await request<AdminOverview>('GET', '/admin/overview');
      overviewCache = { at: Date.now(), value };
      return value;
    },
    peekOverview: () => overviewCache?.value ?? null,
    listItems: async (collection: CollectionName) => {
      const items = await request<AdminItem[]>('GET', '/admin/' + collection);
      lists.set(collection, items);
      return items;
    },
    peekItems: (collection: CollectionName) => lists.get(collection) ?? null,
    createItem: async (collection: CollectionName, values: Body) => {
      const item = await request<AdminItem>('POST', '/admin/' + collection, values);
      patchList(collection, (items) => [item, ...items]);
      touch();
      return item;
    },
    updateItem: async (collection: CollectionName, id: string, values: Body) => {
      const item = await request<AdminItem>('PUT', `/admin/${collection}/${id}`, values);
      patchList(collection, (items) =>
        items.map((existing) => (existing.id === id ? item : existing)),
      );
      touch();
      return item;
    },
    deleteItem: async (collection: CollectionName, id: string) => {
      const result = await request<{ ok: true }>('DELETE', `/admin/${collection}/${id}`);
      patchList(collection, (items) => items.filter((existing) => existing.id !== id));
      touch();
      return result;
    },
    /** Forgets everything cached (on logout, so the next login never sees the previous data). */
    clearCache: () => {
      lists.clear();
      touch();
    },
    getSettings: () => request<AdminSettings>('GET', '/admin/settings'),
    saveSettings: (patch: Body) => request<AdminSettings>('PUT', '/admin/settings', patch),
    previewYoutube: (values: Body) =>
      request<YoutubePreview>('POST', '/admin/youtube/preview', values),
    importPlaylist: (url: string, order?: string) =>
      request<PlaylistImport>('POST', '/admin/youtube/playlist', { url, order }),
    listTokens: () => request<TokenList>('GET', '/admin/ai/tokens'),
    createToken: (form: TokenForm) => request<CreatedToken>('POST', '/admin/ai/tokens', form),
    updateToken: (id: string, values: Body) =>
      request<PublicAiToken>('PUT', '/admin/ai/tokens/' + id, values),
    deleteToken: (id: string) => request<{ ok: true }>('DELETE', '/admin/ai/tokens/' + id),
    listProposals: () => request<Proposal[]>('GET', '/admin/ai/proposals'),
    decideProposal: (id: string, decision: 'approve' | 'reject') =>
      request<Proposal>('POST', `/admin/ai/proposals/${id}/${decision}`),
    listAudit: () => request<AuditEntry[]>('GET', '/admin/ai/audit'),
    logout: () => request<{ ok: true }>('POST', '/auth/logout'),
  };
}

export type AdminApi = ReturnType<typeof createAdminApi>;
