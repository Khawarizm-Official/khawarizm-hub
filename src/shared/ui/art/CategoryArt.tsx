/* One illustrated icon per opportunity category: ink outline with the category's accent. */
import type { OpportunityType } from '@/shared/types/domain';

const INK = '#0B1F44';
const GOLD = '#F0B323';

const ART: Record<OpportunityType, (accent: string) => React.ReactNode> = {
  grant: (accent) => (
    <>
      <path d="M17 27v13c8 7 22 7 30 0V27" fill="#fff" />
      <path d="M32 11 59 23 32 35 5 23Z" fill={accent} />
      <path d="M54 26v15" />
      <circle cx="50" cy="48" r="8" fill={GOLD} />
    </>
  ),
  competition: (accent) => (
    <>
      <path d="M19 14H9c0 11 4 16 13 17M45 14h10c0 11-4 16-13 17" />
      <path d="M19 9h26v17a13 13 0 0 1-26 0Z" fill={accent} />
      <path d="M32 39v9M22 56h20l-3-8H25Z" fill="#fff" />
      <path d="m32 15 2.500 5.500 6 .500-4.500 4 1.500 6-5.500-3-5.500 3 1.500-6-4.500-4 6-.500Z" fill={GOLD} />
    </>
  ),
  course: (accent) => (
    <>
      <rect x="7" y="11" width="50" height="36" rx="6" fill="#fff" />
      <path d="M27 21v16l14-8Z" fill={accent} />
      <path d="M32 47v8M19 56h26" />
      <circle cx="52" cy="12" r="6" fill={GOLD} />
    </>
  ),
  workshop: (accent) => (
    <>
      <path d="M41 9a13 13 0 0 0-10 17L10 47a5.500 5.500 0 0 0 8 8l21-21a13 13 0 0 0 17-16l-8 8-8-2-2-8 8-8c-2-1-3-1-5-1Z" fill={accent} />
      <path d="m9 17 8-8 17 17-8 8Z" fill={GOLD} />
    </>
  ),
  internship: (accent) => (
    <>
      <path d="M32 40V26" />
      <path d="M32 28C32 15 23 11 10 12c0 12 9 18 22 16Z" fill={accent} />
      <path d="M32 33c0-12 9-18 22-17 0 12-8 19-22 17Z" fill="#fff" />
      <path d="M18 41h28l-4 16H22Z" fill={GOLD} />
    </>
  ),
  job: (accent) => (
    <>
      <path d="M22 19v-6a4 4 0 0 1 4-4h12a4 4 0 0 1 4 4v6" />
      <rect x="7" y="19" width="50" height="36" rx="7" fill={accent} />
      <path d="M7 33c16 8 34 8 50 0" />
      <rect x="26" y="32" width="12" height="11" rx="3" fill={GOLD} />
    </>
  ),
  volunteering: (accent) => (
    <>
      <path d="M32 36S17 27 17 17a8 8 0 0 1 15-4 8 8 0 0 1 15 4c0 10-15 19-15 19Z" fill={accent} />
      <path d="M6 40h9l11 5h10a4 4 0 0 1 0 8H24M36 49l14-7c6-2 9 4 4 7L38 57H22l-7-3H6" fill="#fff" />
    </>
  ),
};

export function CategoryArt({
  type,
  accent,
  size = 56,
}: {
  type: OpportunityType;
  accent: string;
  size?: number;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      stroke={INK}
      strokeWidth="2.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {ART[type](accent)}
    </svg>
  );
}
