'use client';

import { useCallback, useEffect, useState } from 'react';
import type { AuditEntry, Proposal } from '@/shared/types/ai';
import type { TokenList } from '../../api/api-types';
import { AdminHead } from '../../components/AdminHead.client';
import { PanelSkeleton } from '../../components/Skeleton.client';
import { copyToClipboard } from '../../lib/copy-to-clipboard';
import { useAdmin } from '../../use-admin';
import { AuditTab } from './AuditTab.client';
import { QueueTab } from './QueueTab.client';
import { TokenEditor } from './TokenEditor.client';
import { TokensTab } from './TokensTab.client';

export type AiTab = 'tokens' | 'queue' | 'audit';

interface AiData {
  tokens: TokenList;
  proposals: Proposal[];
  audit: AuditEntry[];
}

interface AiViewProps {
  tab: AiTab;
  onTabChange: (tab: AiTab) => void;
}

const TITLE = 'الذكاء الاصطناعي (MCP)';

/** AI access: on/off switch, tokens with permission matrix, approval queue and audit log. */
export function AiView({ tab, onTabChange }: AiViewProps) {
  const { api, toast, handleError, openDrawer } = useAdmin();
  const [data, setData] = useState<AiData | null>(null);

  const fetchAll = useCallback(() => {
    Promise.all([api.listTokens(), api.listProposals(), api.listAudit()])
      .then(([tokens, proposals, audit]) => setData({ tokens, proposals, audit }))
      .catch(handleError);
  }, [api, handleError]);

  /** Shows the loading text again and re-reads everything (after a change). */
  const load = useCallback(() => {
    setData(null);
    fetchAll();
  }, [fetchAll]);

  useEffect(() => {
    fetchAll();
  }, [fetchAll, tab]);

  const changeTab = (next: AiTab) => {
    setData(null);
    onTabChange(next);
  };

  if (!data) {
    return (
      <>
        <AdminHead title={TITLE} />
        <PanelSkeleton fields={3} />
      </>
    );
  }

  const { tokens, proposals, audit } = data;
  const pending = proposals.filter((proposal) => proposal.status === 'pending');
  const tabs: [AiTab, string][] = [
    ['tokens', 'التوكنات (' + tokens.items.length + ')'],
    ['queue', 'قايمة المراجعة (' + pending.length + ')'],
    ['audit', 'السجل'],
  ];

  async function setEnabled(enabled: boolean) {
    try {
      await api.saveSettings({ ai: { enabled } });
      toast(enabled ? 'وصول الـ AI اتفتح' : 'وصول الـ AI اتقفل');
    } catch (error) {
      handleError(error);
    }
  }

  return (
    <>
      <AdminHead title={TITLE}>
        {tab === 'tokens' ? (
          <button
            type="button"
            className="btn sketch"
            id="nt"
            onClick={() =>
              openDrawer(<TokenEditor token={null} mcpUrl={tokens.mcpUrl} onSaved={load} />)
            }
          >
            + توكن جديد
          </button>
        ) : null}
      </AdminHead>
      <div className="panel sketch">
        <label className="switch">
          <input
            type="checkbox"
            id="ai-on"
            defaultChecked={tokens.enabled}
            onChange={(event) => setEnabled(event.target.checked)}
          />
          تشغيل وصول الـ AI (مفتاح الطوارئ)
        </label>
        <small className="hint">لو مقفول، أي AI بيتقفل في وشه حتى لو معاه توكن صالح.</small>
        <p className="mt-1">
          <span className="muted">رابط MCP:</span>{' '}
          <code className="t-code" dir="ltr" id="murl">
            {tokens.mcpUrl}
          </code>{' '}
          <button
            type="button"
            className="lnk"
            id="cp-url"
            onClick={() => copyToClipboard(tokens.mcpUrl, toast)}
          >
            نسخ
          </button>
        </p>
      </div>
      <div className="choice" role="tablist" style={{ marginBottom: 22 }}>
        {tabs.map(([value, label]) => (
          <span key={value} style={{ display: 'contents' }}>
            <input
              type="radio"
              name="aitab"
              id={'at-' + value}
              value={value}
              checked={tab === value}
              onChange={() => changeTab(value)}
            />
            <label className="chip" htmlFor={'at-' + value}>
              {label}
            </label>
          </span>
        ))}
      </div>
      <div id="aib" className="stack-list">
        {tab === 'tokens' ? (
          <TokensTab tokens={tokens.items} mcpUrl={tokens.mcpUrl} reload={load} />
        ) : null}
        {tab === 'queue' ? <QueueTab proposals={proposals} reload={load} /> : null}
        {tab === 'audit' ? <AuditTab entries={audit} /> : null}
      </div>
    </>
  );
}
