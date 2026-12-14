const INK = '#0B1F44';

const STEPS = [
  {
    fill: 'yellow',
    title: 'اكتشف الفرصة',
    text: 'دوّر حسب النوع أو البلد أو التكلفة، ولقي اللي يناسبك.',
    art: (
      <>
        <circle cx="28" cy="28" r="17" fill="#fff" />
        <path d="m41 41 14 14" strokeWidth="6" />
        <path d="m28 18 3 7 7 .8-5 5 1.5 7-6.500-3.800-6.500 3.800 1.500-7-5-5 7-.8Z" fill="#F0B323" />
      </>
    ),
  },
  {
    fill: 'blue',
    title: 'اتأكد إنها ليك',
    text: 'الشروط والمميزات وآخر موعد، مكتوبين في نقط واضحة.',
    art: (
      <>
        <rect x="13" y="10" width="38" height="47" rx="6" fill="#fff" />
        <rect x="24" y="5" width="16" height="10" rx="3" fill="#F0B323" />
        <path d="m20 27 3 3 6-6M34 28h10M20 41l3 3 6-6M34 42h10" />
      </>
    ),
  },
  {
    fill: 'green',
    title: 'قدّم من المصدر',
    text: 'زرار التقديم بيوديك للجهة نفسها، من غير وسيط.',
    art: (
      <>
        <path d="M55 8 7 27l17 9 5 19 10-13 13 7Z" fill="#fff" />
        <path d="m24 36 31-28-26 47" />
        <path d="M7 45l8-4M11 56l10-8" />
      </>
    ),
  },
];

/** The three steps as stations on one dashed route. */
export function HowItWorks() {
  return (
    <section className="container section--tight" aria-labelledby="how-title">
      <div className="section-head center">
        <p className="t-eyebrow">من أول ما تدخل لحد ما تقدّم</p>
        <h2 className="t-h3" id="how-title">
          طريقك في <span className="mark">٣ محطات</span>
        </h2>
      </div>
      <ol className="route">
        {STEPS.map((step, index) => (
          <li className="route__stop" key={step.title}>
            <span className={`route__art sketch fill-${step.fill}`}>
              <svg
                width="64"
                height="64"
                viewBox="0 0 64 64"
                fill="none"
                stroke={INK}
                strokeWidth="2.6"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                {step.art}
              </svg>
              <b className="route__num">{['١', '٢', '٣'][index]}</b>
            </span>
            <h3 className="t-h4">{step.title}</h3>
            <p className="muted">{step.text}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}
