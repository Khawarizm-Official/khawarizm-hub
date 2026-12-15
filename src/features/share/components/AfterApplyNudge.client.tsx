'use client';

import { useEffect, useRef } from 'react';
import { shareText, shareUrl, whatsappShareUrl } from '@/shared/lib/share';
import { getVisitorState, markVisitorNudged } from '@/shared/lib/visitor';
import type { Opportunity } from '@/shared/types/domain';
import { showToast } from '@/shared/ui/Toast.client';
import { shouldShowAfterApplyNudge } from '../lib/after-apply';
import { completeShare } from '../lib/complete-share';

interface PendingApply {
  id: string;
  at: number;
}

/** Offers one optional share after the visitor returns from an application page. */
export function AfterApplyNudge({ opportunity }: { opportunity: Opportunity }) {
  const pending = useRef<PendingApply | null>(null);

  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (!(event.target instanceof Element)) return;
      const link = event.target.closest('a[data-hub-apply-id]');
      if (!(link instanceof HTMLAnchorElement)) return;
      const id = link.dataset.hubApplyId;
      if (!id) return;
      pending.current = { id, at: Date.now() };
    };

    const onVisibilityChange = () => {
      if (document.visibilityState !== 'visible' || !pending.current) return;
      const current = pending.current;
      const visitor = getVisitorState();
      if (
        !shouldShowAfterApplyNudge({
          id: current.id,
          at: current.at,
          now: Date.now(),
          shared: visitor.shared,
          nudged: visitor.nudged,
        })
      ) {
        if (visitor.shared.includes(current.id) || visitor.nudged.includes(current.id)) {
          pending.current = null;
        }
        return;
      }

      markVisitorNudged(current.id);
      pending.current = null;
      showToast({
        tone: 'share',
        variant: 'sheet',
        title: 'تعرف حد يقدّم معاك؟',
        message: 'فتحت صفحة التقديم. ابعت الفرصة لصاحبك وقدّموا سوا.',
        actions: [
          {
            label: 'ابعتها له',
            onClick: () => {
              const state = getVisitorState();
              const url = shareUrl(opportunity.id, state.sid || undefined);
              const whatsapp = whatsappShareUrl(shareText(opportunity), url);
              void completeShare(opportunity.id);
              const opened = window.open(whatsapp, '_blank', 'noopener,noreferrer');
              if (!opened) window.location.assign(whatsapp);
            },
          },
          { label: 'مش دلوقتي', onClick: () => undefined },
        ],
      });
    };

    document.addEventListener('click', onClick);
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      document.removeEventListener('click', onClick);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [opportunity.id, opportunity]);

  return null;
}
