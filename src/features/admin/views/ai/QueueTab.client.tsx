'use client';

import { useState } from 'react';
import type { Proposal } from '@/shared/types/ai';
import { Icon } from '@/shared/ui/Icon';
import { PROPOSAL_KIND_LABELS } from '../../lib/admin-text';
import { formatDateTime } from '../../lib/format';
import { useAdmin } from '../../use-admin';

const STATUS_LABELS: Record<string, string> = {
  approved: 'اتوافق',
  rejected: 'اترفض',
  failed: 'فشل',
};

function ProposalRow({
  proposal,
  onDecide,
}: {
  proposal: Proposal;
  onDecide: (id: string, decision: 'approve' | 'reject') => void;
}) {
  const [busy, setBusy] = useState(false);
  const open = proposal.status === 'pending';
  const payload = proposal.payload
    ? Object.keys(proposal.payload)
        .map(
          (key) => key + ': ' + JSON.stringify((proposal.payload as Record<string, unknown>)[key]),
        )
        .join('\n')
    : '';
  const decide = (decision: 'approve' | 'reject') => {
    setBusy(true);
    onDecide(proposal.id, decision);
  };
  return (
    <article
      className="row sketch"
      data-id={proposal.id}
      style={open ? undefined : { opacity: 0.65 }}
    >
      <div className="row__main">
        <h3 className="t-h4">{proposal.summary || PROPOSAL_KIND_LABELS[proposal.kind]}</h3>
        <div className="cluster">
          <span className="chip bg-yellow">
            {PROPOSAL_KIND_LABELS[proposal.kind] || proposal.kind}
          </span>
          <span className="muted t-small">من: {proposal.tokenName}</span>
          <span className="muted t-small">{formatDateTime(proposal.createdAt)}</span>
          {open ? null : (
            <span className="chip">{STATUS_LABELS[proposal.status] || proposal.status}</span>
          )}
        </div>
        {payload ? (
          <details className="deny">
            <summary>التفاصيل</summary>
            <pre className="code" dir="auto">
              {payload}
            </pre>
          </details>
        ) : null}
      </div>
      {open ? (
        <div className="row__act">
          <button
            type="button"
            className="btn sketch btn--sm"
            disabled={busy}
            onClick={() => decide('approve')}
          >
            موافقة
          </button>
          <button
            type="button"
            className="btn btn--light sketch btn--sm"
            disabled={busy}
            onClick={() => decide('reject')}
          >
            رفض
          </button>
        </div>
      ) : null}
    </article>
  );
}

export function QueueTab({ proposals, reload }: { proposals: Proposal[]; reload: () => void }) {
  const { api, toast, handleError, refreshBadges } = useAdmin();

  async function decide(id: string, decision: 'approve' | 'reject') {
    try {
      const result = await api.decideProposal(id, decision);
      toast(
        result.status === 'approved'
          ? 'اتنفذ'
          : result.status === 'failed'
            ? 'فشل: ' + result.error
            : 'اترفض',
        result.status === 'failed',
      );
      reload();
      refreshBadges();
    } catch (error) {
      handleError(error);
    }
  }

  if (!proposals.length) {
    return (
      <div className="empty card sketch">
        <Icon name="check" size={48} />
        <h3 className="t-h3">مفيش حاجة مستنية</h3>
        <p className="muted">أي تعديل محتاج موافقتك هيظهر هنا.</p>
      </div>
    );
  }
  return (
    <>
      {proposals.map((proposal) => (
        <ProposalRow key={proposal.id} proposal={proposal} onDecide={decide} />
      ))}
    </>
  );
}
