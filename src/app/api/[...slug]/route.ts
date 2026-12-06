import { handleApi } from '@/server/api/router';
import { revalidatePublicPages } from '@/server/cache/revalidate';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 15;

async function run(request: Request): Promise<Response> {
  const response = await handleApi(request);
  // Any successful write refreshes the statically generated pages.
  if (request.method !== 'GET' && response.status < 400) revalidatePublicPages();
  return response;
}

export { run as GET, run as POST, run as PUT, run as DELETE, run as PATCH, run as OPTIONS };
