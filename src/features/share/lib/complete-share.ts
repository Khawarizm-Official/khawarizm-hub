import { sendPulseShare } from '@/features/pulse';
import { getVisitorState, markVisitorShared } from '@/shared/lib/visitor';
import { showToast } from '@/shared/ui/Toast.client';

export const SHARE_CONFIRMED_MESSAGE = 'لما حد يفتح الرابط هتلاقي أثرك في الصفحة الرئيسية.';
export const SHARE_SENT_MESSAGE = 'شكرًا إنك فكّرت في حد.';

/** Records a share, reports the pulse event, and confirms the action to the visitor. */
export async function completeShare(opportunityId: string): Promise<void> {
  const visitor = getVisitorState();
  markVisitorShared(opportunityId);
  const tracked = visitor.vid ? await sendPulseShare(visitor.vid, opportunityId) : false;
  showToast({
    tone: 'share',
    title: 'اتبعتت!',
    message: tracked ? SHARE_CONFIRMED_MESSAGE : SHARE_SENT_MESSAGE,
  });
}
