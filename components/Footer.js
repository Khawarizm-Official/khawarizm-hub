import Image from 'next/image';
import Link from 'next/link';
import Icon from './Icon';
import site from '@/lib/site';

function edgePath() {
  let d = 'M0 24';
  for (let x = 0; x < 1360; x += 40) d += ` Q${x + 20} 0 ${x + 40} 24`;
  return d;
}

function FooterLink({ label, href, linkKey, links }) {
  const url = linkKey ? links[linkKey] || href : href;
  if (url && url.startsWith('/')) {
    return (
      <Link className="site-footer__link" href={url}>
        {label}
      </Link>
    );
  }
  return (
    <a className="site-footer__link" href={url || '#'}>
      {label}
    </a>
  );
}

export default function Footer({ links = {} }) {
  const year = new Intl.NumberFormat('ar-EG', { useGrouping: false }).format(
    new Date().getFullYear(),
  );
  return (
    <footer className="site-footer">
      <svg
        className="site-footer__edge"
        viewBox="0 0 1360 24"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <path d={edgePath()} fill="#0B1F44" filter="url(#hub-rough-sm)" />
      </svg>
      <div className="container">
        <div className="site-footer__top">
          <div>
            <p className="hand-note">تابعنا عشان توصلك الفرص أول بأول</p>
            <p className="t-h3 site-footer__title">خليك قريب من الفرص</p>
          </div>
          <div className="social">
            {site.social.map(([key, label, icon, fill]) => (
              <a
                className={`soc sketch fill-${fill}`}
                key={key}
                href={links[key] || '#'}
                aria-label={label}
              >
                <Icon name={icon} size={26} />
              </a>
            ))}
          </div>
        </div>
        <div className="site-footer__cols">
          <div className="site-footer__brand">
            <Link className="brand" href="/">
              <Image
                className="brand__logo"
                src="/assets/img/logo.jpg"
                alt=""
                width={50}
                height={50}
              />
              <span className="brand__name">{site.name}</span>
            </Link>
            <p style={{ maxWidth: 300 }}>
              بنجمع المنح والفرص المجانية، ونقدم محتوى برمجة وكورسات بالعربي.
            </p>
          </div>
          {site.footer.map((c) => (
            <div key={c.title}>
              <div className="site-footer__head">{c.title}</div>
              {c.links.map(([label, href, linkKey]) => (
                <FooterLink key={label} label={label} href={href} linkKey={linkKey} links={links} />
              ))}
            </div>
          ))}
        </div>
        <div className="site-footer__bottom">
          <span>
            © {year} {site.name}
          </span>
          <span className="cluster" style={{ '--cluster': '8px' }}>
            اتعمل بإيدينا <Icon name="heart" size={18} stroke={2} color="#F0B323" fill="#F0B323" />
          </span>
        </div>
      </div>
    </footer>
  );
}
