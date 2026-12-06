'use client';

import type { ReactNode } from 'react';

/** Page title row of an admin view, with an optional action on the side. */
export function AdminHead({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="cluster between adm__head">
      <h1 className="t-h3">{title}</h1>
      {children}
    </div>
  );
}
