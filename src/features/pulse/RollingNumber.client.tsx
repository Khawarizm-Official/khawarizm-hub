'use client';

import { useEffect, useState, type CSSProperties } from 'react';
import { arabicNumber } from '@/shared/lib/format';

const DIGITS = '٠١٢٣٤٥٦٧٨٩';

/** A subscriber-counter style number: every digit is a reel that rolls to its new value. */
export function RollingNumber({ value, className }: { value: number; className?: string }) {
  const [rolling, setRolling] = useState(false);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => setRolling(true));
    return () => window.cancelAnimationFrame(frame);
  }, []);

  const text = arabicNumber(value);
  const chars = [...text];

  return (
    <span className={`odo ${className || ''}`} dir="ltr" role="img" aria-label={text}>
      {chars.map((char, index) => {
        // Keyed from the right, so existing reels stay in place when a digit is added.
        const key = chars.length - index;
        const digit = DIGITS.indexOf(char);
        if (digit < 0) {
          return (
            <span className="odo__sep" key={key} aria-hidden="true">
              {char}
            </span>
          );
        }
        return (
          <span className="odo__col" key={key} aria-hidden="true">
            <span className="odo__reel" style={{ '--digit': rolling ? digit : 0 } as CSSProperties}>
              {[...DIGITS].map((item) => (
                <span key={item}>{item}</span>
              ))}
            </span>
          </span>
        );
      })}
    </span>
  );
}
