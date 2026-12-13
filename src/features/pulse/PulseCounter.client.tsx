'use client';

import { useEffect, useState } from 'react';
import { arabicNumber, pluralAr, type ArabicPluralForms } from '@/shared/lib/format';
import { fetchPulseStats, type PulseStats, type PulseVisitResult } from './lib/pulse-client';
import { usePulseVisit } from './lib/visit-store';
import { RollingNumber } from './RollingNumber.client';

const REFRESH_MS = 30_000;

const TODAY_FORMS: ArabicPluralForms = {
  zero: 'زائر في خوارزم النهارده',
  one: 'زائر في خوارزم النهارده',
  two: 'زائرين في خوارزم النهارده',
  few: 'زوار في خوارزم النهارده',
  many: 'زائر في خوارزم النهارده',
  other: 'زائر في خوارزم النهارده',
};

/** Live totals, refreshed while the tab is visible. */
function usePulseStats(): PulseStats | 'off' | null {
  const [stats, setStats] = useState<PulseStats | 'off' | null>(null);

  useEffect(() => {
    let active = true;
    const load = async () => {
      if (document.visibilityState !== 'visible') return;
      const result = await fetchPulseStats();
      // A failed refresh keeps the last good numbers on screen.
      if (active && result) setStats(result);
    };
    void load();
    const timer = window.setInterval(() => void load(), REFRESH_MS);
    document.addEventListener('visibilitychange', load);
    return () => {
      active = false;
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', load);
    };
  }, []);

  return stats;
}

interface CounterCardProps {
  stats: PulseStats | null;
  visit: PulseVisitResult | null;
}

/** The counter itself: one big number, one small line, and a side drawer for the long view. */
export function CounterCard({ stats, visit }: CounterCardProps) {
  const [open, setOpen] = useState(false);
  // The shared totals are cached for a few seconds; our own visit may already be newer.
  const todayCount = Math.max(stats?.today || 0, visit?.today || 0);

  return (
    <div className="counter sketch" onKeyDown={(e) => e.key === 'Escape' && setOpen(false)}>
      <h2 className="counter__eyebrow" id="pulse-title">
        <span className="live-dot" aria-hidden="true" />
        نبض خوارزم · مباشر
      </h2>
      <p className="counter__big">
        {todayCount > 0 ? <RollingNumber value={todayCount} /> : <span>…</span>}
      </p>
      <p className="counter__label">{pluralAr(todayCount, TODAY_FORMS)}</p>
      <p className="counter__you">
        {visit?.rank ? (
          <>
            وإنت الزائر رقم <b>{arabicNumber(visit.rank)}</b> النهارده
          </>
        ) : visit ? (
          <>
            رقمك في خوارزم <b>{arabicNumber(visit.number)}</b>
          </>
        ) : (
          'أهلًا بيك في خوارزم'
        )}
      </p>

      {stats ? (
        <>
          <button
            type="button"
            className="counter__tab"
            aria-expanded={open}
            aria-controls="pulse-drawer"
            onClick={() => setOpen((value) => !value)}
          >
            {open ? 'إغلاق ×' : 'الشهر والسنة'}
          </button>
          <dl className="counter__drawer" id="pulse-drawer" data-open={open}>
            <div>
              <dt>زوار الشهر ده</dt>
              <dd>{arabicNumber(Math.max(stats.month, todayCount))}</dd>
            </div>
            <div>
              <dt>زوار السنة دي</dt>
              <dd>{arabicNumber(Math.max(stats.year, stats.month, todayCount))}</dd>
            </div>
          </dl>
        </>
      ) : null}
    </div>
  );
}

/** Anonymous visitor counter; renders nothing when the pulse is switched off. */
export function PulseCounter() {
  const stats = usePulseStats();
  const visit = usePulseVisit();
  if (stats === 'off') return null;
  return <CounterCard stats={stats} visit={visit} />;
}
