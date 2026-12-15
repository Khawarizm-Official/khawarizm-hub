'use client';

import { usePathname } from 'next/navigation';
import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { createPortal } from 'react-dom';
import { cssVars } from '@/shared/lib/css-vars';
import { Icon } from '@/shared/ui/Icon';
import type { IconName } from '@/shared/icons';

export interface ToastAction {
  label: string;
  onClick: () => void;
}

export type ToastTone = 'success' | 'info' | 'saved' | 'share' | 'reminder';

export interface ToastOptions {
  message: string;
  title?: string;
  /** Picks the colour and icon. */
  tone?: ToastTone;
  /** `sheet` is for questions: a bottom sheet on phones that waits for an answer. */
  variant?: 'toast' | 'sheet';
  /** Milliseconds before it leaves by itself; `0` waits. Defaults by whether it asks something. */
  duration?: number;
  action?: ToastAction;
  actions?: ToastAction[];
}

interface ActiveToast extends ToastOptions {
  id: number;
}

const DEFAULT_DURATION_MS = 5000;
const EXIT_MS = 180;
const SWIPE_PX = 56;

const TONE_ICONS: Record<ToastTone, IconName> = {
  success: 'check',
  info: 'bell',
  saved: 'heart',
  share: 'share',
  reminder: 'clock',
};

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

/** One notification card: timer (paused while you read it), swipe away, and its actions. */
export function ToastCard({ toast, onClose }: { toast: ToastOptions; onClose: () => void }) {
  const actions = toast.actions?.length ? toast.actions : toast.action ? [toast.action] : [];
  const tone = toast.tone || 'success';
  const sheet = toast.variant === 'sheet';
  const duration = toast.duration ?? (sheet ? 0 : DEFAULT_DURATION_MS);
  const [paused, setPaused] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [drag, setDrag] = useState({ x: 0, y: 0 });
  const from = useRef<{ x: number; y: number } | null>(null);
  const left = useRef(duration);

  useEffect(() => {
    if (!duration || paused || leaving) return;
    const started = Date.now();
    const timer = setTimeout(() => setLeaving(true), left.current);
    return () => {
      clearTimeout(timer);
      left.current -= Date.now() - started;
    };
  }, [duration, paused, leaving]);

  useEffect(() => {
    if (!leaving) return;
    const timer = setTimeout(onClose, EXIT_MS);
    return () => clearTimeout(timer);
  }, [leaving, onClose]);

  function grab(event: ReactPointerEvent<HTMLDivElement>) {
    if (event.pointerType === 'mouse' || (event.target as Element).closest('button')) return;
    from.current = { x: event.clientX, y: event.clientY };
    event.currentTarget.setPointerCapture(event.pointerId);
    setPaused(true);
  }

  function move(event: ReactPointerEvent<HTMLDivElement>) {
    if (!from.current) return;
    // Down or sideways; pulling up does nothing.
    setDrag({ x: event.clientX - from.current.x, y: Math.max(0, event.clientY - from.current.y) });
  }

  function release() {
    if (!from.current) return;
    from.current = null;
    setPaused(false);
    if (Math.abs(drag.x) > SWIPE_PX * 1.5 || drag.y > SWIPE_PX) setLeaving(true);
    else setDrag({ x: 0, y: 0 });
  }

  return (
    <div
      className={`site-toast site-toast--${tone}` + (sheet ? ' site-toast--sheet' : '')}
      data-leaving={leaving}
      data-dragging={!!(drag.x || drag.y)}
      style={drag.x || drag.y ? { transform: `translate(${drag.x}px, ${drag.y}px)` } : undefined}
      onPointerDown={grab}
      onPointerMove={move}
      onPointerUp={release}
      onPointerCancel={release}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <span className="site-toast__grip" aria-hidden="true" />
      <span className="site-toast__icon" aria-hidden="true">
        <Icon name={TONE_ICONS[tone]} size={22} stroke={2.4} color="currentColor" />
      </span>
      <div className="site-toast__text">
        {toast.title ? <strong>{toast.title}</strong> : null}
        <p>{toast.message}</p>
      </div>
      <button
        type="button"
        className="site-toast__close"
        aria-label="إغلاق"
        onClick={() => setLeaving(true)}
      >
        <Icon name="close" size={18} />
      </button>
      {actions.length ? (
        <div className="site-toast__actions">
          {actions.map((action, index) => (
            <button
              key={`${action.label}-${index}`}
              type="button"
              className={'site-toast__action' + (index ? ' site-toast__action--quiet' : '')}
              onClick={() => {
                onClose();
                action.onClick();
              }}
            >
              {action.label}
            </button>
          ))}
        </div>
      ) : null}
      {duration ? (
        <span
          className="site-toast__timer"
          aria-hidden="true"
          data-paused={paused}
          style={cssVars({ '--life': `${duration}ms` })}
        />
      ) : null}
    </div>
  );
}

/** Portal-based shared toast host. Mount one copy in the public site layout. */
export function Toast() {
  const toast = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const pathname = usePathname();
  const [mounted, setMounted] = useState(false);

  useEffect(() => setMounted(true), []);

  useEffect(() => {
    if (!toast) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') dismissToast();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [toast]);

  if (!mounted) return null;
  const detailPage = /^\/opportunities\/[^/]+\/?$/.test(pathname || '');

  // The live region stays in the page, so screen readers hear what appears inside it.
  return createPortal(
    <div
      className={'site-toast-host' + (detailPage ? ' site-toast-host--detail' : '')}
      role="status"
      aria-live="polite"
    >
      {toast ? <ToastCard key={toast.id} toast={toast} onClose={dismissToast} /> : null}
    </div>,
    document.body,
  );
}
