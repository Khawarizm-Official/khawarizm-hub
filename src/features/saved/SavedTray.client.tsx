'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef } from 'react';
import { daysLeft, daysLeftLabel, deadlineText } from '@/shared/lib/dates';
import { arabicNumber } from '@/shared/lib/format';
import { taxonomy } from '@/shared/schema';
import { Icon } from '@/shared/ui/Icon';
import { showToast } from '@/shared/ui/Toast.client';
import { onOpenSavedTray, toggleSaved, useSaved } from './saved-store';

const REMIND_KEY = 'hub.saved.reminded';

/** Header button and side panel: what you saved, nearest deadline first. */
export function SavedTray() {
  const saved = useSaved();
  const dialog = useRef<HTMLDialogElement>(null);
  const pathname = usePathname();

  const rows = saved
    .map((item) => ({ item, days: daysLeft(item) }))
    .sort((a, b) => rank(a.days) - rank(b.days));
  const urgent = rows.filter((row) => row.days !== undefined && row.days >= 0 && row.days <= 3);

  useEffect(() => onOpenSavedTray(() => dialog.current?.showModal()), []);
  useEffect(() => dialog.current?.close(), [pathname]);

  // One reminder per visit when something saved is about to close.
  const first = urgent[0];
  useEffect(() => {
    if (!first) return;
    try {
      if (window.sessionStorage.getItem(REMIND_KEY)) return;
      window.sessionStorage.setItem(REMIND_KEY, '1');
    } catch {
      return;
    }
    showToast({
      tone: 'reminder',
      variant: 'sheet',
      title: daysLeftLabel(first.days!),
      message: `على «${first.item.title}» اللي حفظتها. لسه تلحق.`,
      action: { label: 'افتح محفوظاتي', onClick: () => dialog.current?.showModal() },
    });
  }, [first?.item.id]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <>
      <button
        type="button"
        className="saved-toggle sketch"
        data-urgent={urgent.length > 0}
        aria-label={'محفوظاتي: ' + saved.length}
        onClick={() => dialog.current?.showModal()}
      >
        <Icon name="heart" size={22} stroke={2.2} />
        {saved.length ? <b>{arabicNumber(saved.length)}</b> : null}
      </button>
      <dialog
        ref={dialog}
        className="saved-tray"
        aria-labelledby="saved-title"
        onClick={(event) => {
          if (event.target === dialog.current) dialog.current.close();
        }}
      >
        <div className="saved-tray__panel">
          <div className="saved-tray__head">
            <h2 className="t-h4" id="saved-title">
              محفوظاتي
            </h2>
            <button type="button" aria-label="إغلاق" onClick={() => dialog.current?.close()}>
              <Icon name="close" size={22} />
            </button>
          </div>
          {rows.length ? (
            <ul>
              {rows.map(({ item, days }) => (
                <li key={item.id} data-urgent={days !== undefined && days >= 0 && days <= 3}>
                  <Link href={'/opportunities/' + encodeURIComponent(item.id)}>
                    <small>{taxonomy.types[item.type]?.label}</small>
                    <b>{item.title}</b>
                    <span>
                      {days === undefined
                        ? deadlineText(item)
                        : days < 0
                          ? 'التقديم خلص'
                          : daysLeftLabel(days)}
                    </span>
                  </Link>
                  <button
                    type="button"
                    aria-label={'شيل ' + item.title}
                    onClick={() => toggleSaved(item)}
                  >
                    <Icon name="trash" size={18} />
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <div className="saved-tray__empty">
              <Icon name="heart" size={46} stroke={1.8} />
              <p>لسه محفظتش حاجة. دوس على القلب في أي فرصة، ونفكّرك قبل ما تقفل.</p>
              <Link className="btn sketch" href="/opportunities">
                شوف الفرص
              </Link>
            </div>
          )}
          <p className="saved-tray__note">المحفوظات على جهازك إنت بس، من غير تسجيل.</p>
        </div>
      </dialog>
    </>
  );
}

/** Open deadlines first (soonest on top), then undated, then closed. */
function rank(days: number | undefined): number {
  if (days === undefined) return 10_000;
  return days < 0 ? 20_000 : days;
}
