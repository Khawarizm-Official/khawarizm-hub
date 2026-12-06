import type { CSSProperties } from 'react';

/** Inline styles that also set CSS custom properties (e.g. `--cluster`). */
export type CssVars = CSSProperties & { [custom: `--${string}`]: string | number };

/** Type-checks an inline style object that sets CSS custom properties. */
export function cssVars(style: CssVars): CSSProperties {
  return style;
}
