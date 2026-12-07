type Sortable = {
  [key: string]: unknown;
  order?: unknown;
  updatedAt?: unknown;
  featured?: unknown;
};

/** Most recently updated first. */
export function byDate(a: Sortable, b: Sortable): number {
  return String(b.updatedAt || '').localeCompare(String(a.updatedAt || ''));
}

/** Featured items first, then the most recently updated. */
export function rank(a: Sortable, b: Sortable): number {
  return (b.featured ? 1 : 0) - (a.featured ? 1 : 0) || byDate(a, b);
}

/** Smaller `order` first. */
export function byOrder(a: Sortable, b: Sortable): number {
  return (Number(a.order) || 0) - (Number(b.order) || 0);
}
