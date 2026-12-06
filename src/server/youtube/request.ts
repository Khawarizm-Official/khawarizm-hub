const REQUEST_HEADERS = {
  'User-Agent': 'Mozilla/5.0 (compatible; KhawarizmHub/1.0)',
  'Accept-Language': 'ar,en;q=0.8',
};
const DEFAULT_TIMEOUT_MS = 6000;

/** GET with a timeout and the headers YouTube expects from a browser-like client. */
export async function fetchWithTimeout(
  url: string,
  timeoutMs = DEFAULT_TIMEOUT_MS,
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      headers: REQUEST_HEADERS,
      signal: controller.signal,
      redirect: 'follow',
    });
  } finally {
    clearTimeout(timer);
  }
}
