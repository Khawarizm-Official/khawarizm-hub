'use client';

export interface ToastState {
  message: string;
  bad: boolean;
}

/** The small status message at the bottom of the screen. */
export function Toast({ toast }: { toast: ToastState | null }) {
  return (
    <div
      className={'toast' + (toast && toast.bad ? ' toast--bad' : '')}
      id="toast"
      role="status"
      aria-live="polite"
      hidden={!toast}
    >
      {toast ? toast.message : ''}
    </div>
  );
}
