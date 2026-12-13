import type { DbDriver, Row } from './types';

export interface PulseVisitResult {
  number: number;
  fresh: boolean;
  today: number;
  /** This visitor's place in today's line; missing until the periods migration runs. */
  rank?: number;
}

export interface PulseStore {
  visit(vid: string, day: string): Promise<PulseVisitResult>;
  track(kind: string, subject: string, actor: string, counter: string): Promise<boolean>;
  counts(keys: string[]): Promise<Record<string, number>>;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function finiteNumber(value: unknown): number | null {
  const number = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(number) ? number : null;
}

/** Creates the pulse store. Supabase uses the atomic SQL functions; local JSON mirrors them. */
export function createPulseStore(driver: DbDriver, remote: boolean): PulseStore {
  let localQueue: Promise<void> = Promise.resolve();

  function withLocalWrite<T>(operation: () => Promise<T>): Promise<T> {
    const result = localQueue.then(operation, operation);
    localQueue = result.then(
      () => undefined,
      () => undefined,
    );
    return result;
  }

  async function localCounter(key: string): Promise<number> {
    const rows = await driver.select('hub_counters', { eq: { key }, limit: 1 });
    return finiteNumber(rows[0]?.n) || 0;
  }

  async function localBump(key: string): Promise<number> {
    const next = (await localCounter(key)) + 1;
    await driver.upsert('hub_counters', { key, n: next }, 'key');
    return next;
  }

  async function localVisit(vid: string, day: string): Promise<PulseVisitResult> {
    const visitors = await driver.select('hub_visitors', { eq: { vid }, limit: 1 });
    let number = finiteNumber(visitors[0]?.num);
    let fresh = false;
    if (number === null) {
      fresh = true;
      number = await localBump('visitors');
      await driver.insert('hub_visitors', {
        vid,
        num: number,
        created_at: new Date().toISOString(),
      });
    }

    /* Each period counts a visitor once; the day row also remembers their place in line. */
    async function firstTime(kind: string, subject: string): Promise<Row | null> {
      const seen = await driver.select('hub_seen', { eq: { kind, subject, actor: vid }, limit: 1 });
      return seen[0] || null;
    }
    async function record(kind: string, subject: string): Promise<number> {
      const count = await localBump(kind + ':' + subject);
      await driver.insert('hub_seen', {
        kind,
        subject,
        actor: vid,
        created_at: new Date().toISOString(),
        n: kind === 'day' ? count : null,
      });
      return count;
    }

    const seenToday = await firstTime('day', day);
    const rank = seenToday ? finiteNumber(seenToday.n) : await record('day', day);
    for (const [kind, subject] of [
      ['month', day.slice(0, 7)],
      ['year', day.slice(0, 4)],
    ]) {
      if (!(await firstTime(kind, subject))) await record(kind, subject);
    }

    if (Math.random() < 0.01) {
      const keepDays: Record<string, number> = { day: 40, month: 62, year: 400 };
      for (const [kind, days] of Object.entries(keepDays)) {
        const cutoff = Date.now() - days * 24 * 60 * 60 * 1000;
        for (const row of await driver.select('hub_seen', { eq: { kind } })) {
          const createdAt = Date.parse(String(row.created_at || ''));
          if (Number.isFinite(createdAt) && createdAt < cutoff) {
            await driver.delete('hub_seen', {
              eq: { kind, subject: String(row.subject || ''), actor: String(row.actor || '') },
            });
          }
        }
      }
    }

    return { number, fresh, today: await localCounter('day:' + day), ...(rank ? { rank } : {}) };
  }

  async function localTrack(
    kind: string,
    subject: string,
    actor: string,
    counter: string,
  ): Promise<boolean> {
    const seen = await driver.select('hub_seen', {
      eq: { kind, subject, actor },
      limit: 1,
    });
    if (seen.length) return false;
    await driver.insert('hub_seen', {
      kind,
      subject,
      actor,
      created_at: new Date().toISOString(),
    });
    await localBump(counter);
    return true;
  }

  async function localCounts(keys: string[]): Promise<Record<string, number>> {
    const rows = await driver.select('hub_counters');
    const wanted = new Set(keys);
    const counts: Record<string, number> = {};
    for (const row of rows) {
      const key = String(row.key || '');
      const value = finiteNumber(row.n);
      if (wanted.has(key) && value !== null) counts[key] = value;
    }
    return counts;
  }

  if (remote) {
    return {
      async visit(vid, day) {
        const result = await driver.rpc('hub_visit', { p_vid: vid, p_day: day });
        if (!isRecord(result)) throw new Error('invalid_pulse_visit');
        const number = finiteNumber(result.number);
        const today = finiteNumber(result.today);
        if (number === null || today === null || typeof result.fresh !== 'boolean') {
          throw new Error('invalid_pulse_visit');
        }
        const rank = finiteNumber(result.rank);
        return { number, fresh: result.fresh, today, ...(rank ? { rank } : {}) };
      },
      async track(kind, subject, actor, counter) {
        const result = await driver.rpc('hub_track', {
          p_kind: kind,
          p_subject: subject,
          p_actor: actor,
          p_counter: counter,
        });
        return result === true;
      },
      async counts(keys) {
        const result = await driver.rpc('hub_counts', { p_keys: keys });
        if (!isRecord(result)) return {};
        const counts: Record<string, number> = {};
        for (const key of keys) {
          const value = finiteNumber(result[key]);
          if (value !== null) counts[key] = value;
        }
        return counts;
      },
    };
  }

  return {
    visit: (vid, day) => withLocalWrite(() => localVisit(vid, day)),
    track: (kind, subject, actor, counter) =>
      withLocalWrite(() => localTrack(kind, subject, actor, counter)),
    counts: (keys) => withLocalWrite(() => localCounts(keys)),
  };
}
