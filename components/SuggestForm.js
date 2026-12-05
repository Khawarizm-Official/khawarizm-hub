'use client';

import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import Icon from './Icon';

export default function SuggestForm() {
  const formRef = useRef(null);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const router = useRouter();

  async function onSubmit(e) {
    e.preventDefault();
    const form = formRef.current;
    if (!form) return;
    setMsg('');
    setBusy(true);
    const fd = new FormData(form);
    try {
      const r = await fetch('/api/suggestions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: fd.get('name') || '',
          kind: fd.get('kind') || 'idea',
          text: fd.get('text') || '',
          website: fd.get('website') || '',
        }),
      });
      const j = await r.json().catch(() => ({}));
      if (r.ok) {
        router.push('/suggestion-sent');
        return;
      }
      setMsg((j && ((j.fields && j.fields.text) || j.message)) || 'حصلت مشكلة، جرّب تاني.');
    } catch (_) {
      setMsg('مفيش اتصال، جرّب تاني.');
    }
    setBusy(false);
  }

  return (
    <form
      id="suggest-form"
      ref={formRef}
      action="/suggestion-sent"
      method="get"
      style={{ flex: 1.2 }}
      onSubmit={onSubmit}
    >
      <input
        className="visually-hidden"
        type="text"
        name="website"
        tabIndex={-1}
        autoComplete="off"
        aria-hidden="true"
      />
      <div className="field">
        <label htmlFor="s-name">الاسم (اختياري)</label>
        <input id="s-name" name="name" className="input" placeholder="[اسمك]" />
      </div>
      <div className="field">
        <span className="label" id="s-kind">
          نوع الاقتراح
        </span>
        <div className="choice" role="radiogroup" aria-labelledby="s-kind">
          <input type="radio" name="kind" id="k1" value="idea" defaultChecked />
          <label className="chip" htmlFor="k1">
            فكرة
          </label>
          <input type="radio" name="kind" id="k2" value="problem" />
          <label className="chip" htmlFor="k2">
            مشكلة
          </label>
          <input type="radio" name="kind" id="k3" value="opportunity" />
          <label className="chip" htmlFor="k3">
            فرصة نعرضها
          </label>
        </div>
      </div>
      <div className="field">
        <label htmlFor="s-text">اقتراحك</label>
        <textarea
          id="s-text"
          name="text"
          className="input"
          rows={4}
          placeholder="اكتب هنا..."
          required
        />
      </div>
      <p className="hand-note" data-form-msg role="alert" style={{ marginBottom: 12 }}>
        {msg}
      </p>
      <button className="btn sketch" type="submit" disabled={busy}>
        ابعت الاقتراح ←
      </button>
    </form>
  );
}
