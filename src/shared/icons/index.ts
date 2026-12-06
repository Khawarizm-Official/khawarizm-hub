import { iconPaths } from './paths';

export { iconPaths };

/** Every icon name that exists in the registry. */
export type IconName = keyof typeof iconPaths;

/** An icon is either a bare path string (24x24) or an object with its own viewBox. */
export type IconEntry = string | { readonly viewBox: string; readonly paths: string };

export const DEFAULT_ICON_VIEW_BOX = '0 0 24 24';

/** Returns the viewBox and inner SVG markup of an icon. */
export function getIconGraphic(name: IconName): { viewBox: string; markup: string } {
  const entry: IconEntry = iconPaths[name];
  return typeof entry === 'string'
    ? { viewBox: DEFAULT_ICON_VIEW_BOX, markup: entry }
    : { viewBox: entry.viewBox, markup: entry.paths };
}
