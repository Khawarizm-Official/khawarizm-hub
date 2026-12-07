'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';

interface LoginViewProps {
  /** A message shown above the form (e.g. "admin is not configured"). */
  message?: string;
  /** No server is reachable: offer the in-memory demo instead of a login form. */
  preview: boolean;
  onLoggedIn: () => void;
}

/** The login screen (or the preview-mode entry button). */
export function LoginView({ message, preview, onLoggedIn }: LoginViewProps) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const usernameRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!preview) usernameRef.current?.focus();
  }, [preview]);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setBusy(true);
    setError('');
    const data = new FormData(form);
    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: data.get('username'), password: data.get('password') }),
      });
      const json = await response.json();
      if (!response.ok) throw new Error(json.message || 'حصلت مشكلة');
      onLoggedIn();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : String(failure));
      setBusy(false);
    }
  }

  return (
    <main className="login">
      <form className="login__card sketch" id="lf" onSubmit={onSubmit}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/assets/img/logo.jpg" alt="" />
        <h1 className="t-h3">لوحة التحكم</h1>
        <p className="muted">مجتمع خوارزم</p>
        {message ? <p className="note note--bad mt-2">{message}</p> : null}
        {preview ? (
          <>
            <p className="note mt-2">
              مفيش سيرفر شغال هنا، فهتدخل في <b>وضع المعاينة</b> (البيانات تجريبية ومش بتتحفظ).
            </p>
            <button type="button" className="btn btn--block sketch" id="demo" onClick={onLoggedIn}>
              دخول وضع المعاينة
            </button>
          </>
        ) : (
          <>
            <div className="field mt-2">
              <label htmlFor="u">اليوزرنيم</label>
              <input
                id="u"
                name="username"
                className="input"
                autoComplete="username"
                required
                ref={usernameRef}
              />
            </div>
            <div className="field">
              <label htmlFor="p">الباسورد</label>
              <input
                id="p"
                name="password"
                type="password"
                className="input"
                autoComplete="current-password"
                required
              />
            </div>
            <span className="err" id="lerr" role="alert">
              {error}
            </span>
            <button className="btn btn--block sketch" type="submit" disabled={busy}>
              دخول
            </button>
          </>
        )}
      </form>
    </main>
  );
}
