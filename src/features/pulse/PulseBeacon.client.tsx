'use client';

import { useEffect } from 'react';
import { getVisitorState } from '@/shared/lib/visitor';
import { sendPulseVisit } from './lib/pulse-client';
import {
  hasPulseVisitAttempt,
  markPulseVisitAttempt,
  setPulseVisit,
  usePulseVisit,
} from './lib/visit-store';

const VISIBLE_DELAY_MS = 2000;

/** Records one anonymous visit after the page has stayed visible for two seconds. */
export function PulseBeacon() {
  const cached = usePulseVisit();

  useEffect(() => {
    if (cached || hasPulseVisitAttempt()) return;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let stopped = false;

    const track = async () => {
      if (stopped) return;
      markPulseVisitAttempt();
      const visitor = getVisitorState();
      const result = await sendPulseVisit(visitor.vid);
      if (result && !stopped) setPulseVisit(result);
    };

    const schedule = () => {
      if (timer) clearTimeout(timer);
      timer = null;
      if (document.visibilityState !== 'visible') return;
      timer = setTimeout(() => void track(), VISIBLE_DELAY_MS);
    };

    const onVisibilityChange = () => schedule();
    document.addEventListener('visibilitychange', onVisibilityChange);
    schedule();

    return () => {
      stopped = true;
      if (timer) clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [cached]);

  return null;
}
