import type { OpportunityType } from '@/shared/types/domain';

/**
 * The visual identity of every opportunity category.
 *
 * Keep this map as the single source of truth for category accents. Components receive the
 * values as CSS custom properties, while the taxonomy reuses them for labels and icons.
 * `ink` is the darker, accessible text colour; `accent` is intentionally used for decoration.
 */
export interface CategoryColor {
  /** CSS `background` tone name used by the existing chip system. */
  tone: 'blue' | 'orange' | 'purple' | 'teal' | 'green' | 'navy' | 'coral';
  /** Bright category accent for illustrations, borders and focus states. */
  accent: string;
  /** Strong accent with enough contrast for small text on the cream paper. */
  ink: string;
  /** Soft category surface for badges and image fallbacks. */
  surface: string;
  /** Very soft edge/border tint. */
  border: string;
}

export const categoryColors = {
  grant: {
    tone: 'blue',
    accent: '#2563eb',
    ink: '#1e40af',
    surface: '#dbeafe',
    border: '#93c5fd',
  },
  competition: {
    tone: 'orange',
    accent: '#f97316',
    ink: '#9a3412',
    surface: '#ffedd5',
    border: '#fdba74',
  },
  course: {
    tone: 'purple',
    accent: '#8b5cf6',
    ink: '#5b21b6',
    surface: '#ede9fe',
    border: '#c4b5fd',
  },
  workshop: {
    tone: 'teal',
    accent: '#0d9488',
    ink: '#115e59',
    surface: '#ccfbf1',
    border: '#5eead4',
  },
  internship: {
    tone: 'green',
    accent: '#16a34a',
    ink: '#166534',
    surface: '#dcfce7',
    border: '#86efac',
  },
  job: {
    tone: 'navy',
    accent: '#1e3a8a',
    ink: '#172554',
    surface: '#dbe4f5',
    border: '#a5b4d4',
  },
  volunteering: {
    tone: 'coral',
    accent: '#f43f5e',
    ink: '#9f1239',
    surface: '#ffe4e6',
    border: '#fda4af',
  },
} satisfies Record<OpportunityType, CategoryColor>;

export type OpportunityCategoryStyle = CSSPropertiesWithStrings;

type CSSPropertiesWithStrings = Record<
  '--cat-accent' | '--cat-ink' | '--cat-surface' | '--cat-border',
  string
>;

/** CSS custom properties that let one component use a category without hard-coded colours. */
export function categoryColorVars(type: OpportunityType): CSSPropertiesWithStrings {
  const color = categoryColors[type] || categoryColors.grant;
  return {
    '--cat-accent': color.accent,
    '--cat-ink': color.ink,
    '--cat-surface': color.surface,
    '--cat-border': color.border,
  };
}
