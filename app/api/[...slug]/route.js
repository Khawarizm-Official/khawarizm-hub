import { revalidatePath } from 'next/cache';
import handler from '@/lib/api-handler';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 15;

/* Adapts the project's Node-style API handler to a Next.js App Router route handler.
   Keeping the original handler means the API contract, auth, MCP and caching behave exactly as before. */
async function run(request) {
  const url = new URL(request.url);
  const method = request.method;
  let bodyText;
  if (method !== 'GET' && method !== 'HEAD') bodyText = await request.text();

  const headers = {};
  request.headers.forEach((value, key) => {
    headers[key] = value;
  });

  const req = {
    method,
    url: url.pathname + url.search,
    headers,
    body: bodyText ? bodyText : undefined,
    socket: { remoteAddress: headers['x-forwarded-for'] || '' },
    on() {},
  };

  let status = 200;
  const outHeaders = new Headers();
  const chunks = [];
  const res = {
    get statusCode() {
      return status;
    },
    set statusCode(v) {
      status = v;
    },
    setHeader(k, v) {
      outHeaders.set(k, String(v));
    },
    getHeader(k) {
      return outHeaders.get(k);
    },
    removeHeader(k) {
      outHeaders.delete(k);
    },
    end(chunk) {
      if (chunk !== undefined && chunk !== null) {
        chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk)));
      }
    },
    write(chunk) {
      if (chunk !== undefined && chunk !== null) {
        chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk)));
      }
    },
  };

  try {
    await handler(req, res);
  } catch (e) {
    console.error('api handler failed:', e);
    if (!chunks.length) {
      status = 500;
      outHeaders.set('Content-Type', 'application/json; charset=utf-8');
      chunks.push(Buffer.from(JSON.stringify({ error: 'server_error', message: 'Server error' })));
    }
  }

  /* Any successful write (admin, MCP, suggestions) refreshes the statically generated pages. */
  if (method !== 'GET' && status < 400) {
    try {
      revalidatePath('/', 'layout');
    } catch (_) {
      /* not in a Next request context */
    }
  }

  const noBody = status === 204 || status === 304;
  return new Response(noBody ? null : chunks.length ? Buffer.concat(chunks) : null, {
    status,
    headers: outHeaders,
  });
}

export const GET = run;
export const POST = run;
export const PUT = run;
export const DELETE = run;
export const PATCH = run;
export const OPTIONS = run;
