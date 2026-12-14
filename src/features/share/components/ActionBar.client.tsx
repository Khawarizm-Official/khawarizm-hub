'use client';

import Link from 'next/link';
import { opportunityCategoryPath } from '@/shared/config/categories';
import { safeUrl } from '@/shared/lib/format';
import { runNativeShare, shareText, shareUrl, whatsappShareUrl } from '@/shared/lib/share';
import { useVisitorState } from '@/shared/lib/visitor';
import type { Opportunity } from '@/shared/types/domain';
import { Icon } from '@/shared/ui/Icon';
import { completeShare } from '../lib/complete-share';
import { useNativeShare } from '../lib/use-native-share';
import { CopyLinkButton } from './CopyLinkButton.client';

/** Mobile-only apply and share bar at the end of the opportunity details. */
export function ActionBar({ opportunity }: { opportunity: Opportunity }) {
  const visitor = useVisitorState();
  const canNativeShare = useNativeShare();

  const ended = opportunity.status === 'ended';
  const applyUrl = opportunity.applyUrl ? safeUrl(opportunity.applyUrl) : '';
  const hasApplyAction = !ended && !!applyUrl && applyUrl !== '#';
  const hasPrimaryAction = ended || hasApplyAction;
  const url = shareUrl(opportunity.id, visitor.sid || undefined);
  const text = shareText(opportunity);

  async function share() {
    if (canNativeShare) {
      const result = await runNativeShare(() =>
        navigator.share({ title: opportunity.title, text, url }),
      );
      if (result !== 'shared') return;
      await completeShare(opportunity.id);
      return;
    }
    const whatsapp = whatsappShareUrl(text, url);
    void completeShare(opportunity.id);
    const opened = window.open(whatsapp, '_blank', 'noopener,noreferrer');
    if (!opened) window.location.assign(whatsapp);
  }

  return (
    <div className="detail-action-bar" aria-label="التقديم والمشاركة">
      {ended ? (
        <Link
          className="btn detail-action-bar__apply"
          href={`${opportunityCategoryPath(opportunity.type)}?status=open`}
        >
          شوف فرص مفتوحة
        </Link>
      ) : hasApplyAction ? (
        <a
          className="btn detail-action-bar__apply"
          href={applyUrl}
          target="_blank"
          rel="noopener noreferrer"
          data-hub-apply-id={opportunity.id}
        >
          قدّم الآن <span aria-hidden="true">↗</span>
        </a>
      ) : null}
      <button
        type="button"
        className={
          'btn btn--light detail-action-bar__share' +
          (hasPrimaryAction ? '' : ' detail-action-bar__share--wide')
        }
        onClick={() => void share()}
      >
        <Icon name="share" size={18} /> ابعتها
      </button>
      <CopyLinkButton opportunityId={opportunity.id} iconOnly />
    </div>
  );
}
