import Link from 'next/link';
import { cssVars } from '@/shared/lib/css-vars';
import { arabicNumber, hasLink } from '@/shared/lib/format';
import type { YoutubeVideo } from '@/shared/types/domain';
import { Icon } from '@/shared/ui/Icon';
import { LatestVideo } from './LatestVideo';

interface HeroProps {
  video: YoutubeVideo | null;
  channelUrl: string;
  openCount: number;
  stats?: Parameters<typeof LatestVideo>[0]['stats'];
}

const PROMISES = ['من غير تسجيل', 'روابط التقديم رسمية', 'معظمها مجاني'];

/** The first screen: the promise and its actions beside the latest channel video. */
export function Hero({ video, channelUrl, openCount, stats }: HeroProps) {
  return (
    <section className="container hero">
      <div className="hero__copy stack" style={cssVars({ '--stack': '22px' })}>
        <span className="chip bg-yellow hero__kicker">
          <span className="live-dot" aria-hidden="true" />
          Khawarizm Hub · مجتمع خوارزم
        </span>
        <h1 className="hero__title">
          كل منحة ومسابقة{' '}
          <span className="hero__nowrap">
            <span className="mark mark--draw">مجانية</span>،
          </span>{' '}
          في مكان واحد.
        </h1>
        <p className="t-body-lg muted hero__lead">
          بنجمع لك الفرص والمنح اللي بننزلها على قناة Khawarizm Opportunity Family، ونعرضها
          بتفاصيلها بشكل واضح.
        </p>
        <div className="cluster" style={cssVars({ '--cluster': '18px' })}>
          <Link className="btn btn--lg sketch" href="/opportunities">
            {openCount > 0 ? `شوف الفرص المفتوحة (${arabicNumber(openCount)})` : 'شوف أحدث الفرص'}
          </Link>
          {hasLink(channelUrl) ? (
            <a className="btn btn--lg btn--light sketch" href={channelUrl}>
              تابع القناة ↗
            </a>
          ) : null}
        </div>
        <ul className="hero__promises">
          {PROMISES.map((promise) => (
            <li key={promise}>
              <Icon name="check" size={18} stroke={3} color="#16a34a" />
              {promise}
            </li>
          ))}
        </ul>
      </div>
      <LatestVideo video={video} channelUrl={channelUrl} stats={stats} />
    </section>
  );
}
