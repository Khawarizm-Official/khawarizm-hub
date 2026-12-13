'use client';

import { useEffect, useState, type CSSProperties } from 'react';
import { arabicNumber, pluralAr } from '@/shared/lib/format';
import { useVisitorState } from '@/shared/lib/visitor';
import { OPEN_FORMS, OPPORTUNITY_FORMS, impactLevel } from './impact-model';
import { fetchPulseOpens } from './lib/pulse-client';

/** The visitor's real sharing impact on the home page. */
export function ImpactPanel() {
  const visitor = useVisitorState();
  const [opens, setOpens] = useState<number | null>(null);

  useEffect(() => {
    if (!visitor.sid) return;
    let active = true;
    void fetchPulseOpens(visitor.sid).then((count) => {
      if (active) setOpens(count);
    });
    return () => {
      active = false;
    };
  }, [visitor.sid]);

  if (opens === null) return null;
  const sharedCount = visitor.shared.length;

  if (opens === 0) {
    if (sharedCount === 0) return null;
    return (
      <section className="card sketch container impact-panel" aria-labelledby="impact-panel-title">
        <div>
          <p className="t-eyebrow">أثرك</p>
          <h2 className="t-h4" id="impact-panel-title">
            لسه في أول رابط
          </h2>
        </div>
        <p className="t-small">
          بعت {pluralAr(sharedCount, OPPORTUNITY_FORMS)} لحد دلوقتي. أول ما حد يفتح رابطك هتشوف هنا.
        </p>
      </section>
    );
  }

  const level = impactLevel(opens);
  if (!level) return null;
  const previousThreshold = opens >= 20 ? 20 : opens >= 5 ? 5 : 1;
  const progress = level.nextThreshold
    ? Math.min(
        100,
        Math.max(
          0,
          ((opens - previousThreshold) / (level.nextThreshold - previousThreshold)) * 100,
        ),
      )
    : null;

  return (
    <section className="card sketch container impact-panel" aria-labelledby="impact-panel-title">
      <div>
        <p className="t-eyebrow">أثرك</p>
        <h2 className="t-h3" id="impact-panel-title">
          {level.title}
        </h2>
      </div>
      <p className="t-small">{pluralAr(opens, OPEN_FORMS)}. في ناس وصلت لفرص عن طريقك.</p>
      {level.remaining !== undefined && level.nextTitle && level.nextThreshold ? (
        <div className="impact-panel__progress-wrap">
          <p className="t-small">
            فاضل {arabicNumber(level.remaining)} للقب «{level.nextTitle}»
          </p>
          <div
            className="impact-panel__progress"
            role="progressbar"
            aria-label="التقدم للقب التالي"
            aria-valuemin={previousThreshold}
            aria-valuemax={level.nextThreshold}
            aria-valuenow={opens}
          >
            <span
              className="impact-panel__progress-fill"
              style={{ '--impact-progress': `${progress ?? 0}%` } as CSSProperties}
            />
          </div>
        </div>
      ) : null}
    </section>
  );
}
