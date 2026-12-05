import Link from 'next/link';
import { notFound } from 'next/navigation';
import Icon from '@/components/Icon';
import OpportunityCard from '@/components/OpportunityCard';
import JsonLd from '@/components/JsonLd';
import { getPublicData, findOpportunity } from '@/lib/data';
import schema from '@/lib/schema';
import site from '@/lib/site';
import { fmtDate, safeUrl, isPlaceholder, arabicNumber } from '@/lib/format';

export const revalidate = 300;
export const dynamicParams = true;

const T = schema.taxonomy;

export async function generateStaticParams() {
  const data = await getPublicData();
  if (!data.live) return [];
  return data.opportunities.map((o) => ({ id: o.id }));
}

export async function generateMetadata({ params }) {
  const { id } = await params;
  const data = await getPublicData();
  const o = findOpportunity(data, id);
  if (!o) return { title: 'الفرصة مش موجودة', robots: { index: false, follow: false } };
  const description = (o.summary || o.title || '').slice(0, 160);
  const url = `/opportunities/${encodeURIComponent(o.id)}`;
  return {
    title: o.title,
    description,
    alternates: { canonical: url },
    openGraph: {
      type: 'article',
      title: o.title,
      description,
      url,
    },
    twitter: { card: 'summary_large_image', title: o.title, description },
  };
}

export default async function OpportunityPage({ params }) {
  const { id } = await params;
  const data = await getPublicData();
  const o = findOpportunity(data, id);
  if (!o) notFound();

  const t = T.types[o.type] || T.types.grant;
  const funding = T.funding[o.funding];
  const status = T.statuses[o.status] || '';
  const country = T.countries[o.country] || '';
  const related = data.opportunities.filter((x) => x.id !== o.id).slice(0, 3);
  const url = site.url + '/opportunities/' + encodeURIComponent(o.id);

  const breadcrumb = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'الرئيسية', item: site.url + '/' },
      { '@type': 'ListItem', position: 2, name: 'الفرص', item: site.url + '/opportunities' },
      { '@type': 'ListItem', position: 3, name: o.title, item: url },
    ],
  };
  const org = { '@type': 'Organization', name: 'خوارزم', url: site.url };
  const schemaData =
    o.type === 'course'
      ? {
          '@context': 'https://schema.org',
          '@type': 'Course',
          name: o.title,
          ...(o.summary ? { description: o.summary } : {}),
          provider: org,
          url,
          inLanguage: 'ar',
        }
      : {
          '@context': 'https://schema.org',
          '@type': 'Article',
          headline: o.title,
          ...(o.summary ? { description: o.summary } : {}),
          ...(o.updatedAt ? { dateModified: o.updatedAt } : {}),
          author: org,
          publisher: org,
          mainEntityOfPage: url,
          inLanguage: 'ar',
        };

  return (
    <main id="main">
      <JsonLd data={breadcrumb} />
      <JsonLd data={schemaData} />
      <section className="container" style={{ paddingTop: 36, paddingBottom: 84 }} id="detail">
        <nav className="crumbs t-small" aria-label="مسار الصفحة">
          <Link href="/">الرئيسية</Link> / <Link href="/opportunities">الفرص</Link> /{' '}
          <span>{o.title}</span>
        </nav>
        <header className="card sketch fill-blue pad-lg" style={{ padding: 36, marginBottom: 44 }}>
          <div className="cluster">
            <span className="chip bg-yellow">
              <Icon name={t.icon} size={16} stroke={2.2} />
              {t.label}
            </span>
            <span className="chip bg-green">{funding || ''}</span>
            <span className="chip">{status}</span>
          </div>
          <h1 className="t-h3" style={{ margin: '14px 0 10px' }}>
            {o.title}
          </h1>
          <p className="t-body-lg">
            <span>{o.org || '—'}</span> · آخر موعد{' '}
            <span>{o.deadline ? fmtDate(o.deadline) : 'مفتوحة'}</span>
          </p>
        </header>

        <div className="split split--top">
          <div className="detail__main" style={{ flex: 2 }}>
            {o.summary ? (
              <section>
                <h2>نبذة</h2>
                <p className="t-body-lg">{o.summary}</p>
              </section>
            ) : null}

            {o.eligibility && o.eligibility.length ? (
              <section>
                <h2>الشروط</h2>
                <ul>
                  {o.eligibility.map((x, i) => (
                    <li style={{ marginBottom: 8 }} key={i}>
                      {isPlaceholder(x) ? <p className="placeholder">{x}</p> : x}
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}

            {o.benefits && o.benefits.length ? (
              <section>
                <h2>المميزات</h2>
                <ul>
                  {o.benefits.map((x, i) => (
                    <li style={{ marginBottom: 8 }} key={i}>
                      {isPlaceholder(x) ? <p className="placeholder">{x}</p> : x}
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}

            {o.steps && o.steps.length ? (
              <section>
                <h2>طريقة التقديم</h2>
                <ol>
                  {o.steps.map((x, i) => (
                    <li className="cluster" style={{ marginBottom: 14 }} key={i}>
                      <span className="num sketch">{arabicNumber(i + 1)}</span>
                      <span style={{ flex: 1 }}>{x}</span>
                    </li>
                  ))}
                </ol>
              </section>
            ) : null}
          </div>

          <aside className="card sketch pad detail__aside" style={{ padding: 26 }}>
            <h2 className="t-h4" style={{ marginTop: 0 }}>
              ملخص سريع
            </h2>
            <dl style={{ margin: 0 }}>
              <div className="facts">
                <dt>الجهة</dt>
                <dd className="placeholder">{o.org || '—'}</dd>
              </div>
              <div className="facts">
                <dt>الدولة</dt>
                <dd className="placeholder">{country}</dd>
              </div>
              <div className="facts">
                <dt>الحالة</dt>
                <dd className="placeholder">{status}</dd>
              </div>
              <div className="facts">
                <dt>آخر موعد</dt>
                <dd className="placeholder">{o.deadline ? fmtDate(o.deadline) : 'مفتوحة'}</dd>
              </div>
            </dl>
            {o.applyUrl && o.applyUrl !== '#' ? (
              <a className="btn btn--block sketch mt-2" href={safeUrl(o.applyUrl)} rel="noopener">
                قدّم من الرابط الرسمي ↗
              </a>
            ) : null}
            <p className="hand-note center mt-1">التقديم بيتم عند الجهة نفسها</p>
          </aside>
        </div>

        {related.length ? (
          <div className="mt-4">
            <p className="t-eyebrow">كمان</p>
            <h2 className="t-h3">
              فرص <span className="mark">ممكن تعجبك</span>
            </h2>
            <div className="grid grid--3 mt-3" id="related">
              {related.map((x) => (
                <OpportunityCard key={x.id} o={x} />
              ))}
            </div>
          </div>
        ) : null}
      </section>
    </main>
  );
}
