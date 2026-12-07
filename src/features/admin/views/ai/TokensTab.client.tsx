'use client';

import type { PublicAiToken } from '@/shared/types/ai';
import { Icon } from '@/shared/ui/Icon';
import { formatDateTime, todayUtc } from '../../lib/format';
import { useAdmin } from '../../use-admin';
import { PermissionSummary } from './PermissionSummary.client';
import { TokenEditor } from './TokenEditor.client';

interface TokensTabProps {
  tokens: PublicAiToken[];
  mcpUrl: string;
  reload: () => void;
}

function TokenRow({
  token,
  onEdit,
  onToggle,
  onDelete,
}: {
  token: PublicAiToken;
  onEdit: () => void;
  onToggle: () => void;
  onDelete: () => void;
}) {
  const today = todayUtc();
  const expired = token.expiresAt && token.expiresAt < today;
  const on = token.active && !expired;
  const writesToday = token.usage && token.usage.day === today ? token.usage.writes : 0;
  return (
    <article className="row sketch" data-id={token.id}>
      <div className="row__main">
        <h3 className="t-h4">{token.name}</h3>
        <div className="cluster">
          <span className={'chip ' + (on ? 'bg-green' : 'bg-pink')}>
            {expired ? 'منتهي' : token.active ? 'فعّال' : 'موقوف'}
          </span>
          <span className="muted t-small" dir="ltr">
            {token.prefix}…
          </span>
          <span className="muted t-small">آخر استخدام: {formatDateTime(token.lastUsedAt)}</span>
          <span className="muted t-small">
            كتابة النهارده: {writesToday}
            {token.limits.writesPerDay ? '/' + token.limits.writesPerDay : ''}
          </span>
        </div>
        <div className="cluster mt-1" style={{ ['--cluster' as string]: '6px' }}>
          <PermissionSummary permissions={token.permissions} />
        </div>
      </div>
      <div className="row__act">
        <button type="button" className="lnk" onClick={onEdit}>
          تعديل
        </button>
        <button type="button" className="lnk" onClick={onToggle}>
          {token.active ? 'إيقاف' : 'تشغيل'}
        </button>
        <button type="button" className="lnk lnk--bad" onClick={onDelete}>
          حذف
        </button>
      </div>
    </article>
  );
}

export function TokensTab({ tokens, mcpUrl, reload }: TokensTabProps) {
  const { api, toast, handleError, openDrawer, confirm } = useAdmin();

  async function toggle(token: PublicAiToken) {
    try {
      await api.updateToken(token.id, { name: token.name, active: !token.active });
      toast(token.active ? 'اتوقف' : 'اشتغل');
      reload();
    } catch (error) {
      handleError(error);
    }
  }

  async function remove(token: PublicAiToken) {
    const ok = await confirm({
      title: 'تحذف التوكن؟',
      message: 'أي ذكاء اصطناعي بيستخدمه هيتقفل فورًا.',
      confirmLabel: 'احذف التوكن',
      danger: true,
    });
    if (!ok) return;
    try {
      await api.deleteToken(token.id);
      toast('اتحذف');
      reload();
    } catch (error) {
      handleError(error);
    }
  }

  if (!tokens.length) {
    return (
      <div className="empty card sketch">
        <Icon name="bot" size={48} />
        <h3 className="t-h3">مفيش توكنات</h3>
        <p className="muted">اعمل توكن لكل AI أو أداة، وحدد له الصلاحيات بالظبط.</p>
      </div>
    );
  }
  return (
    <>
      {tokens.map((token) => (
        <TokenRow
          key={token.id}
          token={token}
          onEdit={() => openDrawer(<TokenEditor token={token} mcpUrl={mcpUrl} onSaved={reload} />)}
          onToggle={() => toggle(token)}
          onDelete={() => remove(token)}
        />
      ))}
      <p className="hint">* = بعد موافقتك.</p>
    </>
  );
}
