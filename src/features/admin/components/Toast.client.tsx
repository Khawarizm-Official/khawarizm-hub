'use client';

import { cssVars } from '@/shared/lib/css-vars';
import { Icon } from '@/shared/ui/Icon';

export interface ToastState {
  message: string;
  bad: boolean;
  /** Changes on every toast so the entrance animation replays. */
  key: number;
}

/** The status card of the admin (tap to dismiss). The bar shows how long it stays. */
export function Toast({
  toast,
  duration,
  onDismiss,
}: {
  toast: ToastState | null;
  duration: number;
  onDismiss: () => void;
}) {
  return (
    <div className="toast-host" role="status" aria-live="polite">
      {toast ? (
        <button
          type="button"
          key={toast.key}
          className={'toast' + (toast.bad ? ' toast--bad' : '')}
          onClick={onDismiss}
        >
          <span className="toast__icon" aria-hidden="true">
            <Icon name={toast.bad ? 'warn' : 'check'} size={22} color="currentColor" />
          </span>
          <span className="toast__text">
            <strong>{toast.bad ? 'في مشكلة' : 'تمام'}</strong>
            {toast.message}
          </span>
          <Icon name="close" size={16} />
          <span
            className="toast__timer"
            aria-hidden="true"
            style={cssVars({ '--life': `${duration}ms` })}
          />
        </button>
      ) : null}
    </div>
  );
}
