import Image from 'next/image';
import Link from 'next/link';
import { footerColumns, type FooterLinkItem } from '@/shared/config/footer';
import { siteConfig } from '@/shared/config/site';
import { socialAccounts } from '@/shared/config/social';
import { cssVars } from '@/shared/lib/css-vars';
import { hasLink } from '@/shared/lib/format';
import type { LinkSettings } from '@/shared/types/domain';
import { Icon } from '../Icon';

const EDGE_WIDTH = 1360;
const EDGE_HEIGHT = 24;
const EDGE_SCALLOP_WIDTH = 40;

/** SVG path of the scalloped top edge of the footer. */
function buildEdgePath(): string {
  let path = `M0 ${EDGE_HEIGHT}`;
  for (let x = 0; x < EDGE_WIDTH; x += EDGE_SCALLOP_WIDTH) {
    path += ` Q${x + EDGE_SCALLOP_WIDTH / 2} 0 ${x + EDGE_SCALLOP_WIDTH} ${EDGE_HEIGHT}`;
  }
  return path;
}

interface FooterLinkProps {
  link: FooterLinkItem;
  links: Partial<LinkSettings>;
}

function FooterLink({ link, links }: FooterLinkProps) {
  const url = link.linkKey ? links[link.linkKey] || '' : link.href;
  if (link.linkKey && !hasLink(url)) return null;
  if (url && url.startsWith('/')) {
    return (
      <Link className="site-footer__link" href={url}>
        {link.label}
      </Link>
    );
  }
  return (
    <a className="site-footer__link" href={url || '#'}>
      {link.label}
    </a>
  );
}

interface FooterProps {
  links?: Partial<LinkSettings>;
}

/** Site footer: social buttons, link columns and the copyright line. */
export function Footer({ links = {} }: FooterProps) {
  const year = new Intl.NumberFormat('ar-EG', { useGrouping: false }).format(
    new Date().getFullYear(),
  );
  const availableSocial = socialAccounts.filter((account) => hasLink(links[account.key]));
  return (
    <footer className="site-footer">
      <svg
        className="site-footer__edge"
        viewBox={`0 0 ${EDGE_WIDTH} ${EDGE_HEIGHT}`}
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <path d={buildEdgePath()} fill="#0B1F44" filter="url(#hub-rough-sm)" />
      </svg>
      <div className="container">
        <div className="site-footer__top">
          <div>
            <p className="hand-note">تابعنا عشان توصلك الفرص أول بأول</p>
            <p className="t-h3 site-footer__title">خليك قريب من الفرص</p>
          </div>
          {availableSocial.length ? (
            <div className="social">
              {availableSocial.map((account) => (
                <a
                  className={`soc sketch fill-${account.fill}`}
                  key={account.key}
                  href={links[account.key]}
                  aria-label={account.label}
                >
                  <Icon name={account.icon} size={26} />
                </a>
              ))}
            </div>
          ) : null}
        </div>
        <div className="site-footer__cols">
          <div className="site-footer__brand">
            <Link className="brand" href="/">
              <Image className="brand__logo" src={siteConfig.logo} alt="" width={50} height={50} />
              <span className="brand__name">{siteConfig.name}</span>
            </Link>
            <p style={{ maxWidth: 300 }}>
              بنجمع المنح والفرص المجانية، ونقدم محتوى برمجة وكورسات بالعربي.
            </p>
          </div>
          {footerColumns.map((column) => (
            <div key={column.title}>
              <div className="site-footer__head">{column.title}</div>
              {column.links.map((link) => (
                <FooterLink key={link.label} link={link} links={links} />
              ))}
            </div>
          ))}
        </div>
        <div className="site-footer__bottom">
          <span>
            © {year} {siteConfig.name}
          </span>
          <span className="cluster" style={cssVars({ '--cluster': '8px' })}>
            اتعمل بإيدينا <Icon name="heart" size={18} stroke={2} color="#F0B323" fill="#F0B323" />
          </span>
        </div>
      </div>
    </footer>
  );
}
