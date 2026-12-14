const SHARE_ID_PATTERN = /^[a-z0-9]{12}$/;

/** Whether a value is a valid public sharing id. */
export function isSharedId(value: string | null | undefined): value is string {
  return SHARE_ID_PATTERN.test(value || '');
}

/** Reads a valid public sharing id from a URL. */
export function readSharedId(url: string): string | null {
  const sid = new URL(url).searchParams.get('s');
  return isSharedId(sid) ? sid : null;
}

/** Removes only the sharing parameter while preserving every other URL part. */
export function withoutShareParam(url: string): string {
  const parsed = new URL(url);
  parsed.searchParams.delete('s');
  return `${parsed.pathname}${parsed.search}${parsed.hash}`;
}

/** Whether a shared arrival belongs to this device and should only be removed. */
export function isOwnSharedArrival(sharedId: string, ownShareId: string): boolean {
  return sharedId === ownShareId;
}
