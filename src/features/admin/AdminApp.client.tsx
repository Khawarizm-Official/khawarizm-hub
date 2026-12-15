'use client';

import dynamic from 'next/dynamic';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { isCollectionName } from '@/shared/schema';
import { Icon } from '@/shared/ui/Icon';
import { AdminApiError, createAdminApi } from './api/admin-api';
import type { SessionInfo } from './api/api-types';
import { ConfirmDialog, type ConfirmOptions } from './components/ConfirmDialog.client';
import { AdminShellSkeleton, PanelSkeleton } from './components/Skeleton.client';
import { Toast, type ToastState } from './components/Toast.client';
import { ADMIN_NAV, type AdminView } from './lib/admin-text';
import { AdminContext, type AdminContextValue } from './use-admin';
import { CollectionView } from './views/CollectionView.client';
import { LoginView } from './views/LoginView.client';
import { OverviewView } from './views/OverviewView.client';
import type { AiTab } from './views/ai/AiView.client';

/* The rarely used views load on demand, so the first screen of the admin is smaller and faster. */
const loadingPanel = () => <PanelSkeleton />;
const SettingsView = dynamic(
  () => import('./views/SettingsView.client').then((module) => module.SettingsView),
  { loading: loadingPanel },
);
const YouTubeView = dynamic(
  () => import('./views/YouTubeView.client').then((module) => module.YouTubeView),
  { loading: loadingPanel },
);
const AiView = dynamic(() => import('./views/ai/AiView.client').then((module) => module.AiView), {
  loading: loadingPanel,
});

const TOAST_DURATION_MS = 4000;
const NOT_CONFIGURED_MESSAGE =
  'الأدمن مش متظبط: ضيف ADMIN_USERNAME و ADMIN_PASSWORD و SESSION_SECRET في إعدادات البيئة (.env).';

type Screen = 'loading' | 'login' | 'app';

/** The admin panel: session check, login, sidebar shell and the active view. */
export function AdminApp() {
  const [screen, setScreen] = useState<Screen>('loading');
  const [loginMessage, setLoginMessage] = useState<string | undefined>();
  const [preview, setPreview] = useState(false);
  const [view, setView] = useState<AdminView>('overview');
  const [visit, setVisit] = useState(0);
  const [openNew, setOpenNew] = useState(false);
  const [aiTab, setAiTab] = useState<AiTab>('tokens');
  const [badges, setBadges] = useState({ suggestions: 0, ai: 0 });
  const [drawer, setDrawer] = useState<ReactNode>(null);
  const [toastState, setToastState] = useState<ToastState | null>(null);
  const [confirmState, setConfirmState] = useState<{
    options: ConfirmOptions;
    resolve: (answer: boolean) => void;
  } | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const toastCount = useRef(0);
  const mainRef = useRef<HTMLElement>(null);
  const api = useMemo(() => createAdminApi(preview), [preview]);

  const toast = useCallback((message: string, bad = false) => {
    setToastState({ message, bad, key: ++toastCount.current });
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToastState(null), TOAST_DURATION_MS);
  }, []);

  const confirm = useCallback(
    (options: ConfirmOptions) =>
      new Promise<boolean>((resolve) => setConfirmState({ options, resolve })),
    [],
  );
  const answerConfirm = useCallback((answer: boolean) => {
    setConfirmState((current) => {
      current?.resolve(answer);
      return null;
    });
  }, []);

  const handleError = useCallback(
    (error: unknown) => {
      if (error instanceof AdminApiError && error.status === 401) {
        toast('الجلسة خلصت، ادخل تاني', true);
        setLoginMessage(undefined);
        setScreen('login');
        return;
      }
      toast((error instanceof Error && error.message) || 'حصلت مشكلة', true);
    },
    [toast],
  );

  const refreshBadges = useCallback(() => {
    api
      .overview()
      .then((overview) =>
        setBadges({
          suggestions: overview.collections.suggestions.fresh,
          ai: overview.ai ? overview.ai.pending : 0,
        }),
      )
      .catch(() => {});
  }, [api]);

  const closeDrawer = useCallback(() => setDrawer(null), []);

  const go = useCallback((next: AdminView, options?: { openNew?: boolean; aiTab?: AiTab }) => {
    setDrawer(null);
    setView(next);
    setOpenNew(!!options?.openNew);
    if (options?.aiTab) setAiTab(options.aiTab);
    setVisit((count) => count + 1);
  }, []);

  /* Boot: ask the server who we are; no JSON answer means no server, so offer the preview mode. */
  useEffect(() => {
    fetch('/api/auth/session', { credentials: 'same-origin' })
      .then((response) => {
        if (!response.ok || (response.headers.get('content-type') || '').indexOf('json') < 0)
          throw 0;
        return response.json() as Promise<SessionInfo>;
      })
      .then((session) => {
        if (!session.configured) {
          setLoginMessage(NOT_CONFIGURED_MESSAGE);
          setScreen('login');
        } else if (session.authenticated) setScreen('app');
        else setScreen('login');
      })
      .catch(() => {
        setPreview(true);
        setScreen('login');
      });
  }, []);

  /* Badges load once when the admin opens (the api client reuses that answer for 20 s, so moving
     between views costs no request) and again when the tab regains focus. */
  useEffect(() => {
    if (screen !== 'app') return;
    refreshBadges();
    const onVisible = () => document.visibilityState === 'visible' && refreshBadges();
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [screen, refreshBadges]);

  /* Each navigation moves focus to the content and scrolls to the top. */
  useEffect(() => {
    if (screen !== 'app') return;
    mainRef.current?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }, [screen, view, visit]);

  const context = useMemo<AdminContextValue>(
    () => ({
      api,
      preview,
      toast,
      handleError,
      refreshBadges,
      go,
      confirm,
      openDrawer: setDrawer,
      closeDrawer,
    }),
    [api, preview, toast, handleError, refreshBadges, go, confirm, closeDrawer],
  );

  function enterApp() {
    setScreen('app');
    go('overview');
  }

  function logout() {
    (preview ? Promise.resolve() : api.logout()).then(() => {
      api.clearCache();
      setLoginMessage(undefined);
      setScreen('login');
    });
  }

  function renderView() {
    const key = view + ':' + visit;
    if (view === 'overview') return <OverviewView key={key} />;
    if (view === 'youtube') return <YouTubeView key={key} />;
    if (view === 'settings') return <SettingsView key={key} />;
    if (view === 'ai') return <AiView key={key} tab={aiTab} onTabChange={setAiTab} />;
    return isCollectionName(view) ? (
      <CollectionView key={key} name={view} startWithNew={openNew} />
    ) : null;
  }

  return (
    <AdminContext.Provider value={context}>
      <div id="app" className="admin">
        {screen === 'loading' ? <AdminShellSkeleton /> : null}
        {screen === 'login' ? (
          <LoginView message={loginMessage} preview={preview} onLoggedIn={enterApp} />
        ) : null}
        {screen === 'app' ? (
          <>
            <div className="adm">
              <aside className="adm__side">
                {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- a full page load on purpose: the admin and the site use separate stylesheets */}
                <a className="brand" href="/">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img className="brand__logo" src="/assets/img/logo.jpg" alt="" />
                  <span className="brand__name">لوحة التحكم</span>
                </a>
                <nav className="adm__nav" aria-label="أقسام لوحة التحكم">
                  {ADMIN_NAV.map((group) => (
                    <div
                      className="adm__group"
                      key={group.id}
                      role="group"
                      aria-label={group.label || undefined}
                    >
                      {group.label ? (
                        <span className="adm__label" aria-hidden="true">
                          {group.label}
                        </span>
                      ) : null}
                      {group.items.map((item) => {
                        const count =
                          item.view === 'suggestions'
                            ? badges.suggestions
                            : item.view === 'ai'
                              ? badges.ai
                              : 0;
                        return (
                          <button
                            type="button"
                            className="adm__link"
                            key={item.view}
                            aria-current={view === item.view ? 'page' : undefined}
                            onClick={() => go(item.view)}
                          >
                            <Icon name={item.icon} size={20} />
                            <span>{item.label}</span>
                            <b className="badge" hidden={!count}>
                              {count}
                            </b>
                          </button>
                        );
                      })}
                    </div>
                  ))}
                </nav>
                <div className="adm__foot">
                  <a className="lnk" href="/" target="_blank" rel="noopener">
                    فتح الموقع ↗
                  </a>
                  <button type="button" className="lnk" id="out" onClick={logout}>
                    خروج
                  </button>
                </div>
              </aside>
              <main className="adm__main" id="view" tabIndex={-1} ref={mainRef}>
                {renderView()}
              </main>
            </div>
            <div id="dr">{drawer}</div>
            {preview ? <div className="demo-flag">وضع المعاينة: التغييرات مش بتتحفظ</div> : null}
          </>
        ) : null}
      </div>
      {confirmState ? <ConfirmDialog {...confirmState.options} onAnswer={answerConfirm} /> : null}
      <Toast
        toast={toastState}
        duration={TOAST_DURATION_MS}
        onDismiss={() => setToastState(null)}
      />
    </AdminContext.Provider>
  );
}
