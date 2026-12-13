'use client';

import Link from 'next/link';
import { arabicNumber, pluralAr } from '@/shared/lib/format';
import { useVisitorState } from '@/shared/lib/visitor';
import type { Opportunity } from '@/shared/types/domain';
import { Icon, type IconName } from '@/shared/ui/Icon';
import { pulseConfig } from '@/shared/config/pulse';
import { OPEN_OPPORTUNITY_FORMS, countNewOpportunities } from './pulse-model';
import { usePulseVisit } from './lib/visit-store';

interface PulseStripProps {
  opportunities: Opportunity[];
}

interface PulseCell {
  icon: IconName;
  number: number;
  label: string;
  href?: string;
  note?: string;
}

/** The anonymous visitor pulse shown directly below the home-page hero. */
export function PulseStrip({ opportunities }: PulseStripProps) {
  const visit = usePulseVisit();
  const visitor = useVisitorState();
  const openCount = opportunities.filter((opportunity) => opportunity.status === 'open').length;
  const newCount = countNewOpportunities(opportunities, visitor.prevVisit);
  const cells: PulseCell[] = [];

  if (visit) {
    cells.push({
      icon: 'users',
      number: visit.number,
      label: 'رقمك في خوارزم',
      note: visit.fresh ? 'أهلًا! دي أول زيارة ليك' : undefined,
    });
  }
  if (visit && visit.today >= pulseConfig.minToday) {
    cells.push({ icon: 'eye', number: visit.today, label: 'زاروا النهارده' });
  }
  cells.push({
    icon: 'trophy',
    number: openCount,
    label: pluralAr(openCount, OPEN_OPPORTUNITY_FORMS),
  });
  if (visitor.prevVisit > 0 && newCount >= 1) {
    cells.push({
      icon: 'bell',
      number: newCount,
      label: 'جديدة من آخر زيارة',
      href: '/opportunities?new=1',
    });
  }

  return (
    <section className="card sketch container pulse-strip" aria-labelledby="pulse-strip-title">
      <div className="pulse-strip__head">
        <div>
          <p className="t-eyebrow">نبض خوارزم</p>
          <h2 className="t-h4" id="pulse-strip-title">
            عدّ مجهول من غير حسابات ولا بيانات شخصية
          </h2>
        </div>
        {visit?.fresh ? <p className="hand-note">أهلًا! دي أول زيارة ليك</p> : null}
      </div>
      <div className="pulse-strip__grid">
        {cells.map((cell) => {
          const content = (
            <>
              <span className="icon-tile icon-tile--sm sketch" aria-hidden="true">
                <Icon name={cell.icon} size={23} />
              </span>
              <span className="pulse-strip__number">{arabicNumber(cell.number)}</span>
              <span className="t-small muted">{cell.label}</span>
            </>
          );
          return cell.href ? (
            <Link className="pulse-strip__cell" href={cell.href} key={cell.label}>
              {content}
            </Link>
          ) : (
            <div className="pulse-strip__cell" key={cell.label}>
              {content}
            </div>
          );
        })}
      </div>
    </section>
  );
}
