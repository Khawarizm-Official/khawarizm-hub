'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useRef } from 'react';
import { sendPulseOpen } from '@/features/pulse';
import { opportunityCategoryPath } from '@/shared/config/categories';
import { getVisitorState } from '@/shared/lib/visitor';
import type { Opportunity } from '@/shared/types/domain';
import { showToast } from '@/shared/ui/Toast.client';
import { isOwnSharedArrival, isSharedId, withoutShareParam } from '../lib/shared-arrival';

/** Welcomes a visitor arriving through somebody else's shared opportunity link. */
export function SharedArrival({ opportunity }: { opportunity: Opportunity }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const shareParam = searchParams.get('s');
  const handled = useRef<string | null>(null);

  useEffect(() => {
    if (!isSharedId(shareParam) || handled.current === shareParam) return;
    const sid = shareParam;
    handled.current = sid;

    const visitor = getVisitorState();
    if (isOwnSharedArrival(sid, visitor.sid)) {
      window.history.replaceState(
        window.history.state,
        '',
        withoutShareParam(window.location.href),
      );
      return;
    }

    const ended = opportunity.status === 'ended';
    showToast({
      tone: 'info',
      variant: 'sheet',
      title: ended ? 'التقديم عليها خلص' : 'اللينك ده وصلك من حد؟',
      message: ended ? 'بس في زيها لسه مفتوح.' : 'غالبًا شايف إن الفرصة دي تناسبك.',
      action: ended
        ? {
            label: 'شوف المفتوح',
            onClick: () => {
              router.push(`${opportunityCategoryPath(opportunity.type)}?status=open`);
            },
          }
        : { label: 'تمام', onClick: () => undefined },
    });
    void sendPulseOpen(visitor.vid, sid, opportunity.id);
    window.history.replaceState(window.history.state, '', withoutShareParam(window.location.href));
  }, [opportunity.id, opportunity.status, opportunity.type, router, shareParam]);

  return null;
}
