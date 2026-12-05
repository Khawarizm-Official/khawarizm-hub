import Icon from './Icon';
import { Line } from './OpportunityCard';
import schema from '@/lib/schema';
import { safeUrl } from '@/lib/format';

const levelField = schema.collections.courses.fields.find((f) => f.k === 'level');
const LV = (levelField && levelField.options) || {};

export default function Courses({ courses = [] }) {
  if (!courses.length) {
    return (
      <div className="empty card sketch mt-3">
        <Icon name="book" size={54} stroke={1.8} />
        <h3 className="t-h3">أول كورس جاي قريب</h3>
        <p className="muted">تابع القناة والجروبات عشان تعرف أول ما ينزل.</p>
      </div>
    );
  }
  return (
    <div className="grid grid--3 mt-3">
      {courses.map((x) => {
        const open = x.status === 'open';
        return (
          <article className="card sketch lift" key={x.id}>
            <span className={`chip bg-${open ? 'green' : 'yellow'}`}>
              <Icon name={open ? 'check' : 'clock'} size={16} stroke={2.2} />
              {open ? 'متاح' : 'قريبًا'}
            </span>
            <h3 className="t-h4 card__title">{x.title}</h3>
            {LV[x.level] ? <p className="muted">المستوى: {LV[x.level]}</p> : null}
            {x.duration ? <Line text={'المدة: ' + x.duration} /> : null}
            {x.description ? <p className="muted mt-1">{x.description}</p> : null}
            {open && x.url ? (
              <a className="btn sketch mt-2" href={safeUrl(x.url)} rel="noopener">
                ابدأ الكورس ←
              </a>
            ) : null}
          </article>
        );
      })}
    </div>
  );
}
