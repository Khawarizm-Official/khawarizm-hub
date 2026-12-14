import type { CSSProperties, ReactNode } from 'react';
import { arabicNumber } from '@/shared/lib/format';

export interface HeroStat {
  label: string;
  value: number;
}

interface PageHeroProps {
  eyebrow: ReactNode;
  title: ReactNode;
  lead?: ReactNode;
  /** Real numbers about what is on this page; zeros are left out. */
  stats?: HeroStat[];
  /** Illustration on the far side of the title. */
  art?: ReactNode;
  /** Fill colour name from the design tokens (`yellow`, `blue`, ...). */
  fill?: string;
  style?: CSSProperties;
  children?: ReactNode;
}

/** The shared opening panel of every inner page, so they all speak the home page's language. */
export function PageHero({
  eyebrow,
  title,
  lead,
  stats = [],
  art,
  fill = 'yellow',
  style,
  children,
}: PageHeroProps) {
  const shown = stats.filter((stat) => stat.value > 0);
  return (
    <header className={`page-hero card sketch fill-${fill}`} style={style}>
      <div className="page-hero__copy">
        <p className="t-eyebrow">{eyebrow}</p>
        <h1 className="t-h2">{title}</h1>
        {lead ? <p className="t-body-lg page-hero__lead">{lead}</p> : null}
        {shown.length ? (
          <dl className="page-hero__stats">
            {shown.map((stat) => (
              <div key={stat.label}>
                <dt>{stat.label}</dt>
                <dd>{arabicNumber(stat.value)}</dd>
              </div>
            ))}
          </dl>
        ) : null}
        {children}
      </div>
      {art ? (
        <div className="page-hero__art" aria-hidden="true">
          {art}
        </div>
      ) : null}
    </header>
  );
}
