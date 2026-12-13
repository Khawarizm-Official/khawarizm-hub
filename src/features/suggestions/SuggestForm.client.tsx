'use client';

import { Fragment, useRef, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { Icon } from '@/shared/ui/Icon';

const SUGGESTION_KINDS = [
  { id: 'k1', value: 'idea', label: 'فكرة' },
  { id: 'k2', value: 'problem', label: 'مشكلة' },
  { id: 'k3', value: 'opportunity', label: 'فرصة نعرضها' },
];

/** The improvement-suggestion form; posts to the API and then shows the "sent" page. */
export function SuggestForm() {
  const formRef = useRef<HTMLFormElement>(null);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const router = useRouter();

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    const form = formRef.current;
    if (!form) return;
    setMessage('');
    setBusy(true);
    const data = new FormData(form);
    try {
      const response = await fetch('/api/suggestions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: data.get('name') || '',
          kind: data.get('kind') || 'idea',
          text: data.get('text') || '',
          website: data.get('website') || '',
        }),
      });
      const json = await response.json().catch(() => ({}));
      if (response.ok) {
        router.push('/suggestion-sent');
        return;
      }
      setMessage(
        (json && ((json.fields && json.fields.text) || json.message)) || 'حصلت مشكلة، جرّب تاني.',
      );
    } catch {
      setMessage('مفيش اتصال، جرّب تاني.');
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
          {SUGGESTION_KINDS.map((kind, index) => (
            <Fragment key={kind.id}>
              <input
                type="radio"
                name="kind"
                id={kind.id}
                value={kind.value}
                defaultChecked={index === 0}
              />
              <label className="chip" htmlFor={kind.id}>
                {kind.label}
              </label>
            </Fragment>
          ))}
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
      {message ? (
        <p className="form-note" data-form-msg role="alert">
          <Icon name="warn" size={20} />
          <span>{message}</span>
        </p>
      ) : null}
      <button className="btn sketch" type="submit" disabled={busy}>
        {busy ? 'بيتبعت...' : 'ابعت الاقتراح ←'}
      </button>
    </form>
  );
}
