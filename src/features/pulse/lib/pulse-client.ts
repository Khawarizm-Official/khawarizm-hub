const PULSE_TIMEOUT_MS = 5000;

export interface PulseVisitResult {
  number: number;
  fresh: boolean;
  today: number;
  /** This visitor's place in today's line, when the server knows it. */
  rank?: number;
}

export interface PulseStats {
  today: number;
  month: number;
  year: number;
}

export interface PulseProof {
  views: number;
  sharers: number;
}

interface PulseRecord {
  [key: string]: unknown;
}

function isRecord(value: unknown): value is PulseRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

async function postPulse(path: string, body: Record<string, string>): Promise<PulseRecord | null> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), PULSE_TIMEOUT_MS);
  try {
    const response = await fetch(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      cache: 'no-store',
      signal: controller.signal,
    });
    if (!response.ok) return null;
    const data: unknown = await response.json();
    return isRecord(data) ? data : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

async function getPulse(path: string): Promise<PulseRecord | null> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), PULSE_TIMEOUT_MS);
  try {
    const response = await fetch(path, {
      headers: { Accept: 'application/json' },
      cache: 'no-store',
      signal: controller.signal,
    });
    if (!response.ok) return null;
    const data: unknown = await response.json();
    return isRecord(data) ? data : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

function isTracked(data: PulseRecord | null): boolean {
  return data?.ok === true && data.disabled !== true;
}

/** Assigns or refreshes this device's anonymous visitor number. */
export async function sendPulseVisit(vid: string): Promise<PulseVisitResult | null> {
  const data = await postPulse('/api/pulse/visit', { vid });
  if (!data || data.disabled === true) return null;
  if (
    typeof data.number !== 'number' ||
    !Number.isFinite(data.number) ||
    typeof data.today !== 'number' ||
    !Number.isFinite(data.today) ||
    typeof data.fresh !== 'boolean'
  ) {
    return null;
  }
  const rank = typeof data.rank === 'number' && data.rank > 0 ? data.rank : undefined;
  return { number: data.number, fresh: data.fresh, today: data.today, rank };
}

/** Sends one detail-page view event. */
export async function sendPulseView(vid: string, opportunityId: string): Promise<boolean> {
  const data = await postPulse('/api/pulse/event', {
    vid,
    type: 'view',
    id: opportunityId,
  });
  return isTracked(data);
}

/** Sends a share event. Missing or disabled pulse storage is a safe no-op. */
export async function sendPulseShare(vid: string, opportunityId: string): Promise<boolean> {
  const data = await postPulse('/api/pulse/event', {
    vid,
    type: 'share',
    id: opportunityId,
  });
  return isTracked(data);
}

/** Sends the receiver's unique-open event. */
export async function sendPulseOpen(
  vid: string,
  sid: string,
  opportunityId: string,
): Promise<boolean> {
  const data = await postPulse('/api/pulse/open', { vid, sid, id: opportunityId });
  return isTracked(data);
}

/** Reads this device's real unique-open count; null means unavailable or disabled. */
export async function fetchPulseOpens(sid: string): Promise<number | null> {
  const data = await getPulse(`/api/pulse/mine?sid=${encodeURIComponent(sid)}`);
  if (!data || data.disabled === true) return null;
  return typeof data.opens === 'number' && Number.isFinite(data.opens) ? data.opens : null;
}

/** Reads the public view/share proof for one opportunity. */
export async function fetchPulseProof(opportunityId: string): Promise<PulseProof | null> {
  const data = await getPulse(`/api/pulse/opportunity/${encodeURIComponent(opportunityId)}`);
  if (!data || data.disabled === true) return null;
  if (typeof data.views !== 'number' || typeof data.sharers !== 'number') return null;
  return { views: data.views, sharers: data.sharers };
}

/** Reads the live anonymous totals. `'off'` = pulse disabled; `null` = try again later. */
export async function fetchPulseStats(): Promise<PulseStats | 'off' | null> {
  const data = await getPulse('/api/pulse/stats');
  if (!data) return null;
  if (data.disabled === true) return 'off';
  const { today, month, year } = data;
  if (typeof today !== 'number' || typeof month !== 'number' || typeof year !== 'number') {
    return null;
  }
  return { today, month, year };
}
