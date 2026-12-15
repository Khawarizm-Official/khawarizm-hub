'use client';

import Link from 'next/link';
import { useEffect, useState, type CSSProperties } from 'react';
import { arabicNumber, pluralAr } from '@/shared/lib/format';
import { useVisitorState } from '@/shared/lib/visitor';
import type { Opportunity } from '@/shared/types/domain';
import { BadgeArt } from '@/shared/ui/art/BadgeArt';
import { buildBadges, type Badge } from './badges';
import { OPEN_FORMS, impactLevel } from './impact-model';
import { fetchPulseOpens } from './lib/pulse-client';
import { usePulseVisit } from './lib/visit-store';
import { countNewOpportunities } from './pulse-model';

/** The shelf itself: earned badges in colour, the rest waiting with how to get them. */
export function Shelf({
  badges,
  opens,
  newCount,
}: {
  badges: Badge[];
  opens: number;
  newCount: number;
}) {
  const earned = badges.filter((badge) => badge.earned).length;
  const level = impactLevel(opens);

  return (
    <div className="shelf card sketch" id="badges">
      <div className="shelf__head">
        <h2 className="t-h4">
          بادجاتك <span className="mark">في خوارزم</span>
        </h2>
        <span className="chip bg-yellow">
          {arabicNumber(earned)} من {arabicNumber(badges.length)}
        </span>
      </div>

      <ul className="shelf__grid">
        {badges.map((badge) => (
          <li className="badge-tile" data-earned={badge.earned} key={badge.id}>
            <BadgeArt id={badge.id} />
            <b>{badge.title}</b>
            <span>{badge.earned ? 'اتفتحت' : badge.hint}</span>
          </li>
        ))}
      </ul>

      {level?.nextThreshold ? (
        <div className="shelf__progress">
          <p className="t-small">
            {pluralAr(opens, OPEN_FORMS)}. فاضل {arabicNumber(level.remaining || 0)} للقب «
            {level.nextTitle}»
          </p>
          <div
            className="shelf__bar"
            role="progressbar"
            aria-label="التقدم للقب التالي"
            aria-valuemin={0}
            aria-valuemax={level.nextThreshold}
            aria-valuenow={opens}
          >
            <span style={{ '--progress': `${(opens / level.nextThreshold) * 100}%` } as CSSProperties} />
          </div>
        </div>
      ) : null}

      <div className="shelf__foot">
        <Link className="btn btn--sm sketch" href="/opportunities?status=open">
          شارك فرصة وافتح بادج
        </Link>
        {newCount > 0 ? (
          <Link className="shelf__new" href="/opportunities?new=1">
            {arabicNumber(newCount)} جديد من آخر زيارة ←
          </Link>
        ) : null}
      </div>
    </div>
  );
}

/** This device's badges, built only from real visits, shares and link opens. */
export function BadgeShelf({ opportunities }: { opportunities: Opportunity[] }) {
  const visit = usePulseVisit();
  const visitor = useVisitorState();
  const [opens, setOpens] = useState(0);

  useEffect(() => {
    if (!visitor.sid) return;
    let active = true;
    void fetchPulseOpens(visitor.sid).then((count) => {
      if (active && count !== null) setOpens(count);
    });
    return () => {
      active = false;
    };
  }, [visitor.sid]);

  const badges = buildBadges({
    visited: !!visitor.vid,
    returning: visitor.prevVisit > 0 || (!!visit && !visit.fresh),
    rank: visit?.rank,
    shared: visitor.shared.length,
    opens,
  });

  return (
    <Shelf
      badges={badges}
      opens={opens}
      newCount={
        visitor.prevVisit > 0 ? countNewOpportunities(opportunities, visitor.prevVisit) : 0
      }
    />
  );
}
