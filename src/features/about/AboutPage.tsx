import { getPublicData } from '@/server/content/public-data';
import { cssVars } from '@/shared/lib/css-vars';
import type { IconName } from '@/shared/icons';
import { Icon } from '@/shared/ui/Icon';
import { taxonomy } from '@/shared/schema';
import { CategoryArt } from '@/shared/ui/art/CategoryArt';
import { PageHero } from '@/shared/ui/PageHero';
import { CategoryTiles } from '@/features/home/sections/CategoryTiles';

interface OfficialCardProps {
  fill: string;
  icon: IconName;
  title: string;
  text: string;
  url: string;
  buttonLabel: string;
}

function OfficialCard({ fill, icon, title, text, url, buttonLabel }: OfficialCardProps) {
  return (
    <article className={`card sketch fill-${fill} lift`} style={{ padding: 34 }}>
      <span className="chip">الموقع الرسمي</span>
      <div className="cluster" style={cssVars({ margin: '16px 0 8px', '--cluster': '16px' })}>
        <span className="icon-tile sketch">
          <Icon name={icon} size={34} />
        </span>
        <h2 className="t-h3">{title}</h2>
      </div>
      <p className="t-body-lg muted" style={{ marginBottom: 22 }}>
        {text}
      </p>
      <a className="btn sketch" href={url} rel="noopener">
        {buttonLabel}
      </a>
    </article>
  );
}

/** /about: what Khawarizm is, with links to the official site, and why the Hub is separate. */
export async function AboutPage() {
  const data = await getPublicData();
  const links = data.settings.links;
  return (
    <main id="main">
      <section className="container section" style={{ paddingTop: 36 }}>
        <PageHero
          eyebrow="عن خوارزم"
          title={
            <>
              خوارزم <span className="mark">وخدماتنا</span>
            </>
          }
          lead="فريق بيجمع الفرص وبيعمل محتوى برمجة بالعربي. التفاصيل الرسمية على موقع خوارزم."
          fill="green"
          art={<CategoryArt type="internship" accent={taxonomy.types.internship.accent} />}
        />
        <div className="grid grid--2 mt-3" style={cssVars({ '--gap': '36px' })}>
          <OfficialCard
            fill="blue"
            icon="users"
            title="عن خوارزم"
            text="مين إحنا، ورؤيتنا وفريقنا."
            url={links.officialAbout || '#'}
            buttonLabel="افتح صفحة عن خوارزم ↗"
          />
          <OfficialCard
            fill="yellow"
            icon="code"
            title="خدماتنا"
            text="محتوى البرمجة وعمل الكورسات وخدماتنا للعملاء."
            url={links.officialServices || '#'}
            buttonLabel="افتح صفحة الخدمات ↗"
          />
        </div>
      </section>

      <section className="container section--tight">
        <p className="t-eyebrow">هنا في الـ Hub</p>
        <h2 className="t-h3">
          هتلاقي <span className="mark">إيه؟</span>
        </h2>
      </section>
      <CategoryTiles opportunities={data.opportunities} />

      <section className="container section--tight">
        <p className="t-eyebrow">الفرق</p>
        <h2 className="t-h3">
          ليه الـ Hub <span className="mark">منفصل؟</span>
        </h2>
        <div className="steps mt-3">
          <div className="card sketch fill-green" style={{ padding: 26 }}>
            <h3 className="t-h4" style={{ marginTop: 0 }}>
              مجتمع خوارزم (الـ Hub)
            </h3>
            <p>الفرص والمنح، والمجتمع، والكورسات قريبًا.</p>
          </div>
          <Icon name="arrow" size={64} color="#1971C2" stroke={3} />
          <div className="card sketch fill-purple" style={{ padding: 26 }}>
            <h3 className="t-h4" style={{ marginTop: 0 }}>
              الموقع الرسمي
            </h3>
            <p>التعريف بينا وخدماتنا والتواصل.</p>
          </div>
        </div>
        <p className="center mt-4">
          <a className="btn sketch" href={links.official || '#'} rel="noopener">
            اذهب للموقع الرسمي ↗
          </a>
        </p>
      </section>
    </main>
  );
}
