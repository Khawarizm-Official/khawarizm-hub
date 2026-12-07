import { handleApi } from '@/server/api/router';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 15;

/* Cache refreshing is NOT done here: only a real public content write (content-service) may
   refresh the site. Logins, logouts, suggestions and MCP reads must never throw away the cache. */
function run(request: Request): Promise<Response> {
  return handleApi(request);
}

export { run as GET, run as POST, run as PUT, run as DELETE, run as PATCH, run as OPTIONS };
