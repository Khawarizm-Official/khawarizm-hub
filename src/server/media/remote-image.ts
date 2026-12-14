import dns from 'node:dns';
import https from 'node:https';
import { BlockList, isIP, type LookupFunction } from 'node:net';
import { ToolError } from '@/server/ai/tool-error';
import { env } from '@/server/config/env';
import { THUMBNAIL_MAX_INPUT_BYTES } from '@/shared/lib/thumbnails';

/** Safe remote image downloads for MCP chat files. Signed URLs are never logged or returned. */

export interface RemoteImageResponse {
  status: number;
  headers: { get(name: string): string | null };
  body: AsyncIterable<Uint8Array>;
  /** Releases a response that will not be read, such as a redirect. */
  cancel?: () => void;
}

export type ImageTransport = (
  url: URL,
  options: https.RequestOptions,
) => Promise<RemoteImageResponse>;

const REQUEST_TIMEOUT_MS = 15_000;
const MAX_REDIRECTS = 3;

const blockedAddresses = new BlockList();
for (const [network, prefix] of [
  ['0.0.0.0', 8],
  ['10.0.0.0', 8],
  ['100.64.0.0', 10],
  ['127.0.0.0', 8],
  ['169.254.0.0', 16],
  ['172.16.0.0', 12],
  ['192.0.0.0', 24],
  ['192.0.2.0', 24],
  ['192.168.0.0', 16],
  ['198.18.0.0', 15],
  ['198.51.100.0', 24],
  ['203.0.113.0', 24],
  ['224.0.0.0', 4],
  ['240.0.0.0', 4],
] as const) {
  blockedAddresses.addSubnet(network, prefix, 'ipv4');
}
blockedAddresses.addSubnet('2001:db8::', 32, 'ipv6');

function mappedIPv4(address: string): string | null {
  const lower = address.toLowerCase();
  if (!lower.startsWith('::ffff:')) return null;
  const tail = lower.slice('::ffff:'.length);
  if (isIP(tail) === 4) return tail;
  const parts = tail.split(':');
  if (parts.length !== 2) return null;
  const high = Number.parseInt(parts[0], 16);
  const low = Number.parseInt(parts[1], 16);
  if (!Number.isFinite(high) || !Number.isFinite(low)) return null;
  return [high >> 8, high & 255, low >> 8, low & 255].join('.');
}

function isGlobalIPv6(address: string): boolean {
  const first = Number.parseInt(address.slice(0, 2), 16);
  return first >= 0x20 && first <= 0x3f;
}

function isBlockedAddress(address: string): boolean {
  const family = isIP(address);
  if (family === 4) return blockedAddresses.check(address, 'ipv4');
  if (family !== 6) return true;
  const mapped = mappedIPv4(address);
  if (mapped) return blockedAddresses.check(mapped, 'ipv4');
  if (!isGlobalIPv6(address)) return true;
  return blockedAddresses.check(address, 'ipv6');
}

function hostIsAllowed(hostname: string): boolean {
  const allowed = env.mcpFileHosts
    .split(',')
    .map((value) =>
      value
        .trim()
        .toLowerCase()
        .replace(/^\.+|\.+$/g, ''),
    )
    .filter(Boolean);
  if (!allowed.length) return true;
  const host = hostname.toLowerCase().replace(/\.$/, '');
  return allowed.some((suffix) => host === suffix || host.endsWith('.' + suffix));
}

function parseRemoteUrl(value: string): URL {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new ToolError('The image URL is not valid.');
  }
  if (url.protocol !== 'https:') throw new ToolError('The image URL is not allowed.');
  if (url.username || url.password) throw new ToolError('The image URL is not allowed.');
  if (url.port && url.port !== '443') throw new ToolError('The image URL is not allowed.');
  const hostname = url.hostname.replace(/^\[|\]$/g, '').replace(/\.$/, '');
  const isLocalHost =
    hostname.toLowerCase() === 'localhost' || hostname.toLowerCase().endsWith('.localhost');
  if (!hostname || isLocalHost || !hostIsAllowed(hostname)) {
    throw new ToolError('The image host is not allowed.');
  }
  if (isIP(hostname) && isBlockedAddress(hostname)) {
    throw new ToolError('The image host is not allowed.');
  }
  return url;
}

/** DNS lookup that rejects the whole request if any resolved address is private or special. */
const safeLookup: LookupFunction = (hostname, options, callback) => {
  dns.lookup(hostname, { all: true, verbatim: true }, (error, addresses) => {
    if (error) {
      callback(error, '', 0);
      return;
    }
    if (!addresses.length || addresses.some((entry) => isBlockedAddress(entry.address))) {
      callback(new Error('blocked_address'), '', 0);
      return;
    }
    if (options.all) {
      callback(null, addresses);
      return;
    }
    const first = addresses[0];
    callback(null, first.address, first.family);
  });
};

/** The default transport; tests can inject a deterministic fake. */
export const httpsTransport: ImageTransport = (url, options) =>
  new Promise<RemoteImageResponse>((resolve, reject) => {
    const request = https.get(url, options, (response) => {
      resolve({
        status: response.statusCode || 0,
        headers: {
          get(name) {
            const value = response.headers[name.toLowerCase()];
            return Array.isArray(value) ? value[0] : value || null;
          },
        },
        body: response,
        cancel() {
          response.destroy();
        },
      });
    });
    request.on('error', reject);
  });

/** Downloads one HTTPS image, following only safe redirects and never exposing its URL in errors. */
export async function downloadImage(
  value: string,
  transport: ImageTransport = httpsTransport,
): Promise<Buffer> {
  let current = parseRemoteUrl(value);
  const controller = new AbortController();
  let timer: NodeJS.Timeout | undefined;
  const timeout = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => {
      controller.abort();
      reject(new ToolError('The image download timed out.'));
    }, REQUEST_TIMEOUT_MS);
  });

  try {
    for (let redirects = 0; redirects <= MAX_REDIRECTS; redirects++) {
      const response = await Promise.race([
        transport(current, { lookup: safeLookup, signal: controller.signal }),
        timeout,
      ]);

      if (response.status >= 300 && response.status < 400) {
        const location = response.headers.get('location');
        response.cancel?.();
        if (!location) throw new ToolError('The image download failed.');
        if (redirects === MAX_REDIRECTS) throw new ToolError('Too many image redirects.');
        current = parseRemoteUrl(new URL(location, current).toString());
        continue;
      }

      if (response.status !== 200) {
        response.cancel?.();
        throw new ToolError('The image download failed.');
      }
      const length = Number(response.headers.get('content-length') || 0);
      if (length > THUMBNAIL_MAX_INPUT_BYTES) {
        response.cancel?.();
        throw new ToolError('The image is larger than 8 MB.');
      }

      const chunks: Buffer[] = [];
      let received = 0;
      for await (const chunk of response.body) {
        received += chunk.byteLength;
        if (received > THUMBNAIL_MAX_INPUT_BYTES) {
          response.cancel?.();
          throw new ToolError('The image is larger than 8 MB.');
        }
        chunks.push(Buffer.from(chunk));
      }
      return Buffer.concat(chunks);
    }
    throw new ToolError('Too many image redirects.');
  } catch (error) {
    if (error instanceof ToolError) throw error;
    throw new ToolError('The image download failed.');
  } finally {
    if (timer) clearTimeout(timer);
  }
}
