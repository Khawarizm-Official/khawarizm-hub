'use client';

import { OpportunityProof } from '@/features/pulse';
import { daysLeft } from '@/shared/lib/dates';
import { pluralAr } from '@/shared/lib/format';
import {
  runNativeShare,
  shareText,
  shareUrl,
  telegramShareUrl,
  whatsappShareUrl,
} from '@/shared/lib/share';
import { useVisitorState } from '@/shared/lib/visitor';
import type { Opportunity, OpportunityType } from '@/shared/types/domain';
import { Icon } from '@/shared/ui/Icon';
import { completeShare } from '../lib/complete-share';
import { useNativeShare } from '../lib/use-native-share';
import { CopyLinkButton } from './CopyLinkButton.client';

const TYPE_LINES: Record<OpportunityType, string> = {
  grant: 'صاحبك اللي بيدوّر على منحة، ممكن تكون دي فرصته.',
  competition: 'عندك صاحب بيحب التحدي؟ ابعتهاله وادخلوا سوا.',
  course: 'تعرف حد عايز يتعلم؟ الكورس ده ممكن يفرق معاه.',
  workshop: 'صاحبك اللي عايز يطوّر نفسه هيحب يعرف عنها.',
  internship: 'حد من أصحابك بيدوّر على أول خبرة؟ ابعتهاله.',
  job: 'تعرف حد بيدوّر على شغل؟ رسالة منك ممكن تفرق.',
  volunteering: 'عندك صاحب بيحب يساعد؟ اتطوعوا سوا.',
};

const DAYS_LEFT_FORMS = {
  zero: 'آخر يوم النهارده',
  one: 'باقي يوم واحد',
  two: 'باقي يومين',
  few: 'باقي {n} أيام',
  many: 'باقي {n} يوم',
  other: 'باقي {n} يوم',
};

/** The sharing panel under the apply card. */
export function ShareBox({ opportunity }: { opportunity: Opportunity }) {
  const visitor = useVisitorState();
  const canNativeShare = useNativeShare();

  if (opportunity.status === 'ended') return null;
  const url = shareUrl(opportunity.id, visitor.sid || undefined);
  const text = shareText(opportunity);
  const whatsappUrl = whatsappShareUrl(text, url);
  const telegramUrl = telegramShareUrl(text, url);
  const remaining = daysLeft(opportunity);
  const closing = remaining !== undefined && remaining <= 7;

  async function nativeShare() {
    const result = await runNativeShare(() =>
      navigator.share({ title: opportunity.title, text, url }),
    );
    if (result !== 'shared') return;
    await completeShare(opportunity.id);
  }

  return (
    <section className="card sketch fill-yellow share-box" aria-labelledby="share-box-title">
      <div>
        <p className="t-eyebrow">شاركها</p>
        <h2 className="t-h4" id="share-box-title">
          تعرف حد محتاجها؟
        </h2>
      </div>
      <p className="t-small">{TYPE_LINES[opportunity.type]}</p>
      <OpportunityProof opportunityId={opportunity.id} />
      {closing ? (
        <p className="t-bold">
          {pluralAr(remaining, DAYS_LEFT_FORMS)} — لو حد محتاجها، دلوقتي وقتها.
        </p>
      ) : null}
      <a
        className="btn btn--block sketch share-box__whatsapp"
        href={whatsappUrl}
        target="_blank"
        rel="noopener noreferrer"
        onClick={() => void completeShare(opportunity.id)}
      >
        <Icon name="wa" size={19} /> ابعتها على واتساب
      </a>
      <div className="share-box__secondary">
        <CopyLinkButton opportunityId={opportunity.id} />
        <a
          className="btn btn--light btn--sm"
          href={telegramUrl}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => void completeShare(opportunity.id)}
        >
          <Icon name="tg" size={17} /> تيليجرام
        </a>
        {canNativeShare ? (
          <button
            type="button"
            className="btn btn--light btn--sm"
            onClick={() => void nativeShare()}
          >
            <Icon name="share" size={17} /> مشاركة تانية
          </button>
        ) : null}
      </div>
    </section>
  );
}
