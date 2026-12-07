import { safeUrl } from '@/shared/lib/format';
import { collections } from '@/shared/schema';
import type { Course } from '@/shared/types/domain';
import { Icon } from '@/shared/ui/Icon';
import { PlaceholderLine } from '@/shared/ui/PlaceholderLine';

const levelLabels =
  collections.courses.fields.find((field) => field.key === 'level')?.options || {};

export function Courses({ courses = [] }: { courses?: Course[] }) {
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
      {courses.map((course) => {
        const open = course.status === 'open';
        return (
          <article className="card sketch lift" key={course.id}>
            <span className={`chip bg-${open ? 'green' : 'yellow'}`}>
              <Icon name={open ? 'check' : 'clock'} size={16} stroke={2.2} />
              {open ? 'متاح' : 'قريبًا'}
            </span>
            <h3 className="t-h4 card__title">{course.title}</h3>
            {levelLabels[course.level] ? (
              <p className="muted">المستوى: {levelLabels[course.level]}</p>
            ) : null}
            {course.duration ? <PlaceholderLine text={'المدة: ' + course.duration} /> : null}
            {course.description ? <p className="muted mt-1">{course.description}</p> : null}
            {open && course.url ? (
              <a className="btn sketch mt-2" href={safeUrl(course.url)} rel="noopener">
                ابدأ الكورس ←
              </a>
            ) : null}
          </article>
        );
      })}
    </div>
  );
}
