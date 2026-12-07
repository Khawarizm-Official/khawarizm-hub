const REQUEST_HEADERS = {
  'User-Agent': 'Mozilla/5.0 (compatible; KhawarizmHub/1.0)',
  'Accept-Language': 'ar,en;q=0.8',
};
const DEFAULT_TIMEOUT_MS = 5000;

/** GET with a timeout and the headers YouTube expects from a browser-like client. */
export async function fetchWithTimeout(
  url: string,
  timeoutMs = DEFAULT_TIMEOUT_MS,
  revalidateSeconds?: number,
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      headers: REQUEST_HEADERS,
      signal: controller.signal,
      redirect: 'follow',
      // The Next.js data cache is shared by every serverless instance (the in-memory cache is
      // not), so a cold start does not hit YouTube again. Without a number: always fresh.
      ...(revalidateSeconds ? { next: { revalidate: revalidateSeconds } } : {}),
    });
  } finally {
    clearTimeout(timer);
  }
}
