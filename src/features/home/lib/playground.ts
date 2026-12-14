import { arabicNumber } from '@/shared/lib/format';

/** The three tiny Go programs a visitor can change and run on the home page. */
export const SAMPLES = [
  { id: 'vars', label: 'المتغيرات', hint: 'اكتب اسمك جوه الكود' },
  { id: 'if', label: 'الشروط', hint: 'غيّر عدد الساعات' },
  { id: 'loop', label: 'التكرار', hint: 'غيّر عدد اللفّات' },
] as const;

export type SampleId = (typeof SAMPLES)[number]['id'];

export type SampleValues = { name: string; hours: number; times: number };

export const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

/** What the program on screen would print: nothing is executed, the three cases are known. */
export function runSample(id: SampleId, values: SampleValues): string[] {
  if (id === 'vars') return [`أهلًا يا ${values.name.trim() || 'بطل'}، نورت خوارزم 👋`];
  if (id === 'if') {
    return [values.hours >= 2 ? 'برافو، كمّل على كده 🔥' : 'ساعة كمان وتبقى تمام 💪'];
  }
  return Array.from(
    { length: clamp(values.times, 1, 5) },
    (_, index) => `الدرس رقم ${arabicNumber(index + 1)} خلص ✓`,
  );
}
