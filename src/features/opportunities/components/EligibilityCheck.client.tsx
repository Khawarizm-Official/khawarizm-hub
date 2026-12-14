'use client';

import { useEffect, useState } from 'react';
import { arabicNumber, isPlaceholder } from '@/shared/lib/format';
import { Icon } from '@/shared/ui/Icon';

/** The conditions as a checklist the visitor can tick, to see whether this one is for them. */
export function EligibilityCheck({
  opportunityId,
  items,
}: {
  opportunityId: string;
  items: string[];
}) {
  const storageKey = 'hub_check_' + opportunityId;
  const [ticked, setTicked] = useState<string[]>([]);

  useEffect(() => {
    try {
      const saved: unknown = JSON.parse(window.localStorage.getItem(storageKey) || '[]');
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (Array.isArray(saved)) setTicked(saved.filter((entry) => typeof entry === 'string'));
    } catch {
      /* Private mode: the ticks just live for this visit. */
    }
  }, [storageKey]);

  const toggle = (item: string) => {
    const next = ticked.includes(item)
      ? ticked.filter((entry) => entry !== item)
      : [...ticked, item];
    setTicked(next);
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(next));
    } catch {
      /* Same as above. */
    }
  };

  const done = items.filter((item) => ticked.includes(item)).length;
  const all = done === items.length;

  return (
    <>
      <div className="check-meter" data-complete={all}>
        <progress max={items.length} value={done} aria-label="الشروط اللي منطبقة عليك" />
        <p role="status">
          {all
            ? 'كل الشروط منطبقة عليك، قدّم ومتأجلش 🎉'
            : done
              ? `منطبق عليك ${arabicNumber(done)} من ${arabicNumber(items.length)}`
              : 'علّم على الشروط المنطبقة عليك'}
        </p>
      </div>
      <ul className="check-list">
        {items.map((item, index) => (
          <li key={index}>
            <label>
              <input type="checkbox" checked={ticked.includes(item)} onChange={() => toggle(item)} />
              <span className="check-list__box" aria-hidden="true">
                <Icon name="check" size={15} stroke={3} />
              </span>
              <span className={isPlaceholder(item) ? 'placeholder' : ''}>{item}</span>
            </label>
          </li>
        ))}
      </ul>
    </>
  );
}
