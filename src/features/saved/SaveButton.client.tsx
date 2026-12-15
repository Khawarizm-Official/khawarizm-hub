'use client';

import { showToast } from '@/shared/ui/Toast.client';
import { Icon } from '@/shared/ui/Icon';
import { openSavedTray, toggleSaved, useSaved, type SavedItem } from './saved-store';

/** The heart on a card or detail page. */
export function SaveButton({ item, label = false }: { item: SavedItem; label?: boolean }) {
  const saved = useSaved().some((entry) => entry.id === item.id);
  return (
    <button
      type="button"
      className={'save-btn' + (label ? ' save-btn--label' : '')}
      aria-pressed={saved}
      aria-label={(saved ? 'شيل من محفوظاتك: ' : 'احفظ: ') + item.title}
      onClick={() => {
        if (toggleSaved(item)) {
          showToast({
            tone: 'saved',
            title: 'اتحفظت',
            message: 'هنفكّرك لما معادها يقرّب.',
            action: { label: 'محفوظاتي', onClick: openSavedTray },
          });
        }
      }}
    >
      <Icon name="heart" size={label ? 18 : 20} stroke={2.2} />
      {label ? <span>{saved ? 'محفوظة' : 'احفظها'}</span> : null}
    </button>
  );
}
