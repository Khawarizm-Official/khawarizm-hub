'use client';

import { useEffect, useState } from 'react';
import { arabicNumber } from '@/shared/lib/format';

interface AnimatedNumberProps {
  value: number;
  duration?: number;
  className?: string;
}

/** Counts up to a real API value and exposes the final value to assistive technology. */
export function AnimatedNumber({ value, duration = 1200, className }: AnimatedNumberProps) {
  const target = Number.isFinite(value) ? Math.max(0, Math.round(value)) : 0;
  const [display, setDisplay] = useState(Math.min(1, target));

  useEffect(() => {
    let frame = 0;

    if (target <= 1 || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      frame = window.requestAnimationFrame(() => setDisplay(target));
      return () => window.cancelAnimationFrame(frame);
    }

    let startedAt = 0;
    const tick = (timestamp: number) => {
      if (!startedAt) startedAt = timestamp;
      const progress = Math.min(1, (timestamp - startedAt) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(Math.round(target * eased));
      if (progress < 1) frame = window.requestAnimationFrame(tick);
    };

    frame = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(frame);
  }, [duration, target]);

  return (
    <span className={className} aria-label={arabicNumber(target)}>
      <span aria-hidden="true">{arabicNumber(display)}</span>
    </span>
  );
}
