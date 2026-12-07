'use client';

import type { CSSProperties } from 'react';

interface BoxProps {
  w?: number | string;
  h?: number | string;
  r?: number | string;
  className?: string;
  style?: CSSProperties;
}

/** One shimmering block. Sizes are CSS values (numbers are px). */
export function Skeleton({ w = '100%', h = 16, r, className = '', style }: BoxProps) {
  return (
    <span
      className={('skeleton sk ' + className).trim()}
      style={{ width: w, height: h, borderRadius: r, ...style }}
      aria-hidden="true"
    />
  );
}

/** Wrapper that tells screen readers the area is loading (the shapes themselves are hidden). */
function Busy({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={className} aria-busy="true" role="status">
      <span className="visually-hidden">جاري التحميل</span>
      {children}
    </div>
  );
}

export function StatsSkeleton({ count = 6 }: { count?: number }) {
  return (
    <Busy className="grid grid--3">
      {Array.from({ length: count }, (_, index) => (
        <div className="stat sketch" key={index}>
          <Skeleton w={54} h={54} r="50%" />
          <Skeleton w={64} h={36} style={{ marginTop: 8 }} />
          <Skeleton w="70%" h={20} />
          <Skeleton w="45%" h={14} />
        </div>
      ))}
    </Busy>
  );
}

export function ListSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <Busy className="stack-list">
      {Array.from({ length: rows }, (_, index) => (
        <div className="row sketch" key={index}>
          <Skeleton w={22} h={22} r={6} />
          <div className="row__main">
            <Skeleton w={`${55 + ((index * 13) % 35)}%`} h={22} style={{ marginBottom: 10 }} />
            <div className="cluster">
              <Skeleton w={64} h={22} r={99} />
              <Skeleton w={78} h={22} r={99} />
              <Skeleton w={92} h={14} />
            </div>
          </div>
          <Skeleton w={150} h={34} r={10} />
        </div>
      ))}
    </Busy>
  );
}

/** A settings-like panel: a title and a few fields. */
export function PanelSkeleton({ fields = 4 }: { fields?: number }) {
  return (
    <Busy>
      <div className="panel sketch">
        <Skeleton w="38%" h={26} style={{ marginBottom: 22 }} />
        {Array.from({ length: fields }, (_, index) => (
          <div className="field" key={index}>
            <Skeleton w={110 + index * 14} h={16} style={{ marginBottom: 10 }} />
            <Skeleton h={46} r={12} />
          </div>
        ))}
        <Skeleton w={120} h={46} r={14} />
      </div>
    </Busy>
  );
}

/** The whole admin while the session is being checked: sidebar + content shapes. */
export function AdminShellSkeleton() {
  return (
    <div className="adm" aria-busy="true" role="status">
      <span className="visually-hidden">جاري التحميل</span>
      <aside className="adm__side">
        <div className="cluster">
          <Skeleton w={46} h={46} r={12} />
          <Skeleton w={110} h={22} />
        </div>
        <div className="adm__nav">
          {Array.from({ length: 8 }, (_, index) => (
            <Skeleton key={index} h={42} r={12} />
          ))}
        </div>
      </aside>
      <main className="adm__main">
        <Skeleton w={220} h={40} style={{ marginBottom: 28 }} />
        <StatsSkeleton />
      </main>
    </div>
  );
}
