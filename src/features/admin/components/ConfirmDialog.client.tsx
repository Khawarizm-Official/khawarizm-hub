'use client';

import { useEffect, useRef } from 'react';
import { Icon } from '@/shared/ui/Icon';
import { useFocusTrap } from '../lib/use-focus-trap';

export interface ConfirmOptions {
  title: string;
  message?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  /** Red confirm button, for things that cannot be undone. */
  danger?: boolean;
}

interface ConfirmDialogProps extends ConfirmOptions {
  onAnswer: (confirmed: boolean) => void;
}

/** In-app confirmation (replaces window.confirm): focus is trapped, Esc cancels, Enter on the button confirms. */
export function ConfirmDialog({
  title,
  message,
  confirmLabel = 'تأكيد',
  cancelLabel = 'إلغاء',
  danger,
  onAnswer,
}: ConfirmDialogProps) {
  const box = useRef<HTMLDivElement>(null);
  const cancelButton = useRef<HTMLButtonElement>(null);
  useFocusTrap(box);

  useEffect(() => {
    cancelButton.current?.focus(); // the safe choice is the one under the keyboard
    // Capture on window: Esc closes only this dialog, not the drawer underneath it.
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.stopPropagation();
      onAnswer(false);
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [onAnswer]);

  return (
    <>
      <div className="scrim scrim--top" onClick={() => onAnswer(false)} />
      <div
        className="dialog sketch"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="dlg-title"
        aria-describedby={message ? 'dlg-msg' : undefined}
        ref={box}
      >
        <span className={'icon-tile sketch' + (danger ? ' fill-pink' : ' fill-yellow')}>
          <Icon name={danger ? 'warn' : 'question'} size={26} />
        </span>
        <h2 id="dlg-title" className="t-h4">
          {title}
        </h2>
        {message ? (
          <p id="dlg-msg" className="muted">
            {message}
          </p>
        ) : null}
        <div className="cluster dialog__act">
          <button
            type="button"
            className={'btn sketch' + (danger ? ' btn--danger' : '')}
            onClick={() => onAnswer(true)}
          >
            {confirmLabel}
          </button>
          <button
            type="button"
            className="btn btn--light sketch"
            ref={cancelButton}
            onClick={() => onAnswer(false)}
          >
            {cancelLabel}
          </button>
        </div>
      </div>
    </>
  );
}
