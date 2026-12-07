'use client';

import { Icon } from '@/shared/ui/Icon';

export interface ToastState {
  message: string;
  bad: boolean;
  /** Changes on every toast so the entrance animation replays. */
  key: number;
}

/** The small status message at the bottom of the screen (click to dismiss). */
export function Toast({ toast, onDismiss }: { toast: ToastState | null; onDismiss: () => void }) {
  return (
    <div className="toast-host" role="status" aria-live="polite">
      {toast ? (
        <button
          type="button"
          key={toast.key}
          className={'toast' + (toast.bad ? ' toast--bad' : '')}
          onClick={onDismiss}
        >
          <Icon name={toast.bad ? 'warn' : 'check'} size={20} color="currentColor" />
          <span>{toast.message}</span>
        </button>
      ) : null}
    </div>
  );
}
