import Link from 'next/link';
import { cssVars } from '@/shared/lib/css-vars';
import { hasLink } from '@/shared/lib/format';
import type { YoutubeVideo } from '@/shared/types/domain';
import { YouTubeCard } from '@/features/youtube';

interface HeroProps {
  video: YoutubeVideo | null;
  channelUrl: string;
}

export function Hero({ video, channelUrl }: HeroProps) {
  return (
    <section className="container hero split">
      <div className="stack" style={cssVars({ '--stack': '20px' })}>
        <span className="chip bg-yellow">Khawarizm Hub · مجتمع خوارزم</span>
        <h1 className="t-h2">
          كل منحة ومسابقة <span className="mark mark--draw">مجانية</span>، في مكان واحد.
        </h1>
        <p className="t-body-lg muted" style={{ maxWidth: 520 }}>
          بنجمع لك الفرص والمنح اللي بننزلها على قناة Khawarizm Opportunity Family، ونعرضها
          بتفاصيلها بشكل واضح.
        </p>
        <div className="cluster" style={cssVars({ '--cluster': '18px' })}>
          <Link className="btn sketch" href="/opportunities">
            شوف أحدث الفرص
          </Link>
          {hasLink(channelUrl) ? (
            <a className="btn btn--light sketch" href={channelUrl}>
              تابع القناة ↗
            </a>
          ) : null}
        </div>
      </div>
      <div className="hero__media">
        <p className="hand-note">آخر فيديو نزل على القناة ↙</p>
        <YouTubeCard video={video} channelUrl={channelUrl} />
      </div>
    </section>
  );
}
