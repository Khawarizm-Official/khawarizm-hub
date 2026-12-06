import { Fragment } from 'react';
import { Icon } from '@/shared/ui/Icon';

const STEPS = [
  { fill: 'yellow', number: '١', title: 'شوف الفرصة', text: 'بنعرضها بتفاصيلها وتصنيفها.' },
  { fill: 'blue', number: '٢', title: 'اقرا التفاصيل', text: 'الشروط والمواعيد والمميزات.' },
  {
    fill: 'green',
    number: '٣',
    title: 'قدّم من الرابط الرسمي',
    text: 'التقديم بيتم عند الجهة نفسها.',
  },
];

export function HowItWorks() {
  return (
    <section className="container section--tight">
      <p className="t-eyebrow">إزاي بتشتغل؟</p>
      <h2 className="t-h3">
        ٣ خطوات <span className="mark">بسيطة</span>
      </h2>
      <p className="t-body-lg muted" style={{ maxWidth: 640 }}>
        من غير تسجيل ولا حسابات.
      </p>
      <div className="steps mt-3">
        {STEPS.map((step, index) => (
          <Fragment key={step.number}>
            {index > 0 ? <Icon name="arrow" size={64} color="#1971C2" stroke={3} /> : null}
            <div className={`card sketch fill-${step.fill} lift pad`}>
              <span className="num sketch">{step.number}</span>
              <h3 className="t-h4 card__title">{step.title}</h3>
              <p className="muted">{step.text}</p>
            </div>
          </Fragment>
        ))}
      </div>
    </section>
  );
}
