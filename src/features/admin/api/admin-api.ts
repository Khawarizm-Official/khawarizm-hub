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

/** The typed client for every admin endpoint. `preview` swaps the network for an in-memory demo. */
export function createAdminApi(preview: boolean) {
  const request = <T>(method: Method, path: string, body?: Body): Promise<T> =>
    preview
      ? (previewRequest(method, path, body) as Promise<T>)
      : sendRequest<T>(method, path, body);

  return {
    overview: () => request<AdminOverview>('GET', '/admin/overview'),
    listItems: (collection: CollectionName) => request<AdminItem[]>('GET', '/admin/' + collection),
    createItem: (collection: CollectionName, values: Body) =>
      request<AdminItem>('POST', '/admin/' + collection, values),
    updateItem: (collection: CollectionName, id: string, values: Body) =>
      request<AdminItem>('PUT', `/admin/${collection}/${id}`, values),
    deleteItem: (collection: CollectionName, id: string) =>
      request<{ ok: true }>('DELETE', `/admin/${collection}/${id}`),
    getSettings: () => request<AdminSettings>('GET', '/admin/settings'),
    saveSettings: (patch: Body) => request<AdminSettings>('PUT', '/admin/settings', patch),
    previewYoutube: (values: Body) =>
      request<YoutubePreview>('POST', '/admin/youtube/preview', values),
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
