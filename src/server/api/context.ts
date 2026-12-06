/** What a route handler receives. */
export interface ApiContext {
  request: Request;
  url: URL;
  /** Path segments after `/api/`, URL-decoded (`/api/admin/ai/tokens` -> `['admin','ai','tokens']`). */
  segments: string[];
  /** Values of `:name` parts of the matched route path. */
  params: Record<string, string>;
}

export type ApiHandler = (context: ApiContext) => Promise<Response> | Response;
