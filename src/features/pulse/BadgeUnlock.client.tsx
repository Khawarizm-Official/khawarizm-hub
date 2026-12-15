'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { arabicNumber } from '@/shared/lib/format';
import { cssVars } from '@/shared/lib/css-vars';
import { useVisitorState } from '@/shared/lib/visitor';
import { BadgeArt } from '@/shared/ui/art/BadgeArt';
import { dismissToast } from '@/shared/ui/Toast.client';
import { buildBadges, type Badge } from './badges';
import { fetchPulseOpens } from './lib/pulse-client';
import { usePulseVisit } from './lib/visit-store';
import { nextUnlock, parseSeen, praiseFor } from './unlocks';

const SEEN_KEY = 'kh.badges.seen';
/** Lets the tap that earned it finish (and a share sheet open) before the curtain rises. */
const REVEAL_DELAY_MS = 900;
const CONFETTI = 28;
const CONFETTI_COLORS = ['#f0b323', '#f43f5e', '#2563eb', '#16a34a', '#8b5cf6', '#ffffff'];

let seenInMemory: string[] = [];

function readSeen(): string[] {
  try {
    return [...seenInMemory, ...parseSeen(window.localStorage.getItem(SEEN_KEY))];
  } catch {
    return seenInMemory;
  }
}

function markSeen(id: string): void {
  seenInMemory = [...new Set([...readSeen(), id])];
  try {
    window.localStorage.setItem(SEEN_KEY, JSON.stringify(seenInMemory));
  } catch {
    // Blocked storage: it is remembered for this tab only.
  }
}

/** The celebration itself, a game-style curtain over the page. */
export function UnlockScene({
  badge,
  badges,
  onClose,
}: {
  badge: Badge;
  badges: Badge[];
  onClose: () => void;
}) {
  const earned = badges.filter((entry) => entry.earned).length;
  // Point at the step after this one, not just the first locked tile.
  const at = badges.findIndex((entry) => entry.id === badge.id);
  const next = [...badges.slice(at + 1), ...badges].find((entry) => !entry.earned);
  return (
    <div className="unlock__panel">
      <div className="unlock__stage" aria-hidden="true">
        <span className="unlock__rays" />
        <span className="unlock__confetti">
          {Array.from({ length: CONFETTI }, (_, index) => {
            const angle = (index / CONFETTI) * Math.PI * 2;
            const reach = 110 + (index % 4) * 34;
            return (
              <i
                key={index}
                style={cssVars({
                  '--x': `${Math.round(Math.cos(angle) * reach)}px`,
                  '--y': `${Math.round(Math.sin(angle) * reach)}px`,
                  '--turn': `${(index % 7) * 110 - 320}deg`,
                  '--wait': `${0.3 + (index % 5) * 0.04}s`,
                  '--color': CONFETTI_COLORS[index % CONFETTI_COLORS.length],
                })}
              />
            );
          })}
        </span>
        <span className="unlock__medal">
          <BadgeArt id={badge.id} size={176} />
        </span>
      </div>

      <p className="unlock__ribbon">بادج جديد اتفتح!</p>
      <h2 className="unlock__title" id="unlock-title">
        {badge.title}
      </h2>
      <p className="unlock__praise">{praiseFor(badge.id)}</p>

      <div className="unlock__score">
        <span className="unlock__pips" aria-hidden="true">
          {badges.map((entry) => (
            <i key={entry.id} data-on={entry.earned} data-new={entry.id === badge.id} />
          ))}
        </span>
        <span>
          {arabicNumber(earned)} من {arabicNumber(badges.length)} بادجات
        </span>
      </div>
      {next ? (
        <p className="unlock__next">
          الجاي: <b>{next.title}</b> ({next.hint})
        </p>
      ) : null}

      <div className="unlock__actions">
        <button type="button" className="btn btn--lg btn--block sketch" onClick={onClose} autoFocus>
          استلمت!
        </button>
        <Link className="unlock__link" href="/#badges" onClick={onClose}>
          شوف كل بادجاتي
        </Link>
      </div>
    </div>
  );
}

/** Watches what this device has really earned and celebrates each new badge once. */
export function BadgeUnlock() {
  const visitor = useVisitorState();
  const visit = usePulseVisit();
  const [opens, setOpens] = useState(0);
  const [current, setCurrent] = useState<Badge | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const shared = visitor.shared.length;

  const badges = buildBadges({
    visited: !!visitor.vid,
    returning: visitor.prevVisit > 0 || (!!visit && !visit.fresh),
    rank: visit?.rank,
    shared,
    opens,
  });

  // Link opens live on the server; only a device that has shared something can have any.
  useEffect(() => {
    if (!visitor.sid || !shared) return;
    let active = true;
    void fetchPulseOpens(visitor.sid).then((count) => {
      if (active && count !== null) setOpens(count);
    });
    return () => {
      active = false;
    };
  }, [visitor.sid, shared]);

  const earnedKey = badges.filter((badge) => badge.earned).map((badge) => badge.id).join();

  useEffect(() => {
    if (!visitor.vid || current) return;
    const fresh = nextUnlock(badges, readSeen());
    if (!fresh) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const schedule = () => {
      clearTimeout(timer);
      if (document.visibilityState !== 'visible') return;
      timer = setTimeout(() => {
        markSeen(fresh.id);
        dismissToast();
        setCurrent(fresh);
      }, REVEAL_DELAY_MS);
    };
    document.addEventListener('visibilitychange', schedule);
    schedule();
    return () => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', schedule);
    };
  }, [earnedKey, current]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!current || dialog.current?.open) return;
    dialog.current?.showModal();
    try {
      navigator.vibrate?.([40, 60, 40, 60, 140]);
    } catch {
      // Vibration is a bonus; many browsers do not have it.
    }
  }, [current]);

  if (!current) return null;
  return (
    <dialog
      ref={dialog}
      className="unlock"
      aria-labelledby="unlock-title"
      onClose={() => setCurrent(null)}
    >
      <UnlockScene badge={current} badges={badges} onClose={() => dialog.current?.close()} />
    </dialog>
  );
}
