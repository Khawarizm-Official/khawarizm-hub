'use client';

import { useState } from 'react';
import { arabicNumber } from '@/shared/lib/format';
import { SAMPLES, clamp, runSample, type SampleId, type SampleValues } from '../lib/playground';

function Stepper({
  label,
  value,
  min,
  max,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
}) {
  return (
    <span className="play__step" role="group" aria-label={label}>
      <button type="button" aria-label="قلّل" disabled={value <= min} onClick={() => onChange(value - 1)}>
        −
      </button>
      <output>{value}</output>
      <button type="button" aria-label="زوّد" disabled={value >= max} onClick={() => onChange(value + 1)}>
        +
      </button>
    </span>
  );
}

const Text = ({ children }: { children: string }) => (
  <q>
    <bdi>{children}</bdi>
  </q>
);

/** A real first taste of programming: change a value inside the code, run it, see the result. */
export function CodePlayground() {
  const [sample, setSample] = useState<SampleId>('vars');
  const [values, setValues] = useState<SampleValues>({ name: '', hours: 1, times: 3 });
  const [output, setOutput] = useState<string[] | null>(null);
  const [run, setRun] = useState(0);

  const set = (patch: Partial<SampleValues>) => {
    setValues((current) => ({ ...current, ...patch }));
    setOutput(null);
  };

  const hint = SAMPLES.find((item) => item.id === sample)?.hint;

  return (
    <form
      className="play card sketch"
      onSubmit={(event) => {
        event.preventDefault();
        setOutput(runSample(sample, values));
        setRun((count) => count + 1);
      }}
    >
      <div className="play__head">
        <h3 className="t-h4">جرّب تكتب كود دلوقتي</h3>
        <div className="play__tabs" role="group" aria-label="اختار الدرس">
          {SAMPLES.map((item) => (
            <button
              type="button"
              key={item.id}
              aria-pressed={sample === item.id}
              onClick={() => {
                setSample(item.id);
                setOutput(null);
              }}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>
      <p className="play__hint">👇 {hint} ودوس «شغّل»</p>

      <div className="play__code" dir="ltr">
        {sample === 'vars' ? (
          <>
            <div>
              name := &quot;
              <input
                className="play__input"
                dir="auto"
                value={values.name}
                maxLength={20}
                placeholder="اسمك"
                aria-label="اسمك"
                onChange={(event) => set({ name: event.target.value })}
              />
              &quot;
            </div>
            <div>
              <b>println</b>(<Text>أهلًا يا </Text> + name)
            </div>
          </>
        ) : null}
        {sample === 'if' ? (
          <>
            <div>
              hours :={' '}
              <Stepper
                label="عدد ساعات المذاكرة"
                value={values.hours}
                min={0}
                max={6}
                onChange={(hours) => set({ hours: clamp(hours, 0, 6) })}
              />
            </div>
            <div>
              <em>if</em> hours &gt;= 2 {'{'}
            </div>
            <div className="play__in">
              <b>println</b>(<Text>برافو، كمّل على كده</Text>)
            </div>
            <div>
              {'}'} <em>else</em> {'{'}
            </div>
            <div className="play__in">
              <b>println</b>(<Text>ساعة كمان</Text>)
            </div>
            <div>{'}'}</div>
          </>
        ) : null}
        {sample === 'loop' ? (
          <>
            <div>
              <em>for</em> i := 1; i &lt;={' '}
              <Stepper
                label="عدد اللفّات"
                value={values.times}
                min={1}
                max={5}
                onChange={(times) => set({ times: clamp(times, 1, 5) })}
              />
              ; i++ {'{'}
            </div>
            <div className="play__in">
              <b>println</b>(<Text>الدرس رقم</Text>, i)
            </div>
            <div>{'}'}</div>
          </>
        ) : null}
      </div>

      <button type="submit" className="btn sketch play__run">
        ▶ شغّل الكود
      </button>

      <div className="play__out" role="status" aria-live="polite" data-ran={!!output}>
        {output ? (
          <ul key={run}>
            {output.map((line, index) => (
              <li key={line} style={{ animationDelay: index * 160 + 'ms' }}>
                {line}
              </li>
            ))}
          </ul>
        ) : (
          <p>النتيجة هتظهر هنا…</p>
        )}
      </div>
      {run >= 2 ? (
        <p className="play__cheer">
          شغّلت الكود {arabicNumber(run)} مرات… شكلك ناوي تبقى مبرمج 😉
        </p>
      ) : null}
    </form>
  );
}
