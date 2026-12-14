'use client';

import { usePathname } from 'next/navigation';
import { useEffect, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { Icon } from '@/shared/ui/Icon';

export interface ToastAction {
  label: string;
  onClick: () => void;
}

export interface ToastOptions {
  message: string;
  action?: ToastAction;
  actions?: ToastAction[];
}

interface ActiveToast extends ToastOptions {
  id: number;
}

let activeToast: ActiveToast | null = null;
let nextToastId = 0;
const listeners = new Set<() => void>();

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function getSnapshot(): ActiveToast | null {
  return activeToast;
}

function getServerSnapshot(): ActiveToast | null {
  return null;
}

/** Shows one toast at a time. Calling it again replaces the current message. */
export function showToast(options: ToastOptions): void {
  activeToast = { ...options, id: ++nextToastId };
  listeners.forEach((listener) => listener());
}

/** Closes the current toast without moving focus. */
export function dismissToast(): void {
  if (!activeToast) return;
  activeToast = null;
  listeners.forEach((listener) => listener());
}

/** Portal-based shared toast host. Mount one copy in the public site layout. */
export function Toast() {
  const toast = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const pathname = usePathname();

  useEffect(() => {
    if (!toast) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') dismissToast();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [toast]);

  if (!toast || typeof document === 'undefined') return null;
  const detailPage = /^\/opportunities\/[^/]+\/?$/.test(pathname || '');

  return createPortal(
    <div
      className={'card sketch fill-yellow site-toast' + (detailPage ? ' site-toast--detail' : '')}
      role="status"
      aria-live="polite"
    >
      <p className="site-toast__message">{toast.message}</p>
      {toast.actions?.length || toast.action ? (
        <div className="site-toast__actions">
          {(toast.actions?.length ? toast.actions : toast.action ? [toast.action] : []).map(
            (action, index) => (
              <button
                key={`${action.label}-${index}`}
                type="button"
                className="btn btn--sm site-toast__action"
                onClick={() => {
                  dismissToast();
                  action.onClick();
                }}
              >
                {action.label}
              </button>
            ),
          )}
        </div>
      ) : null}
      <button type="button" className="site-toast__close" aria-label="إغلاق" onClick={dismissToast}>
        <Icon name="close" size={19} />
      </button>
    </div>,
    document.body,
  );
}
