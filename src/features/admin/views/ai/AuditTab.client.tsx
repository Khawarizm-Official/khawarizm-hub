'use client';

import type { AuditEntry } from '@/shared/types/ai';
import { formatDateTime } from '../../lib/format';

const STATUS_CLASSES: Record<string, string> = {
  ok: 'bg-green',
  pending: 'bg-yellow',
  denied: 'bg-pink',
  error: 'bg-pink',
};
const STATUS_LABELS: Record<string, string> = {
  ok: 'اتنفذ',
  pending: 'منتظر',
  denied: 'ممنوع',
  error: 'خطأ',
};

export function AuditTab({ entries }: { entries: AuditEntry[] }) {
  if (!entries.length) {
    return (
      <div className="empty card sketch">
        <h3 className="t-h3">السجل فاضي</h3>
      </div>
    );
  }
  return (
    <>
      {entries.map((entry, index) => (
        <article className="row sketch" key={index}>
          <div className="row__main">
            <div className="cluster">
              <span className={'chip ' + (STATUS_CLASSES[entry.status] || '')}>
                {STATUS_LABELS[entry.status] || entry.status}
              </span>
              <b className="t-code" dir="ltr">
                {entry.tool}
              </b>
              <span className="muted t-small">{entry.token}</span>
              <span className="muted t-small">{formatDateTime(entry.t)}</span>
            </div>
            {entry.detail ? (
              <p className="muted t-small" dir="auto">
                {entry.detail}
              </p>
            ) : null}
          </div>
        </article>
      ))}
    </>
  );
}
