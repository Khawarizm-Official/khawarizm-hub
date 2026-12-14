'use client';

import { Fragment, useRef, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import type { IconName } from '@/shared/icons';
import { arabicNumber } from '@/shared/lib/format';
import { Icon } from '@/shared/ui/Icon';

const SUGGESTION_KINDS: {
  id: string;
  value: 'idea' | 'problem' | 'opportunity';
  label: string;
  note: string;
  icon: IconName;
  ask: string;
  example: string;
}[] = [
  {
    id: 'k1',
    value: 'idea',
    label: 'فكرة',
    note: 'حاجة تتمنى تلاقيها',
    icon: 'bulb',
    ask: 'إيه الفكرة؟',
    example: 'مثال: ياريت تعملوا قسم للمنح الممولة بالكامل…',
  },
  {
    id: 'k2',
    value: 'problem',
    label: 'مشكلة',
    note: 'حاجة مش شغالة',
    icon: 'warn',
    ask: 'إيه اللي حصل؟',
    example: 'مثال: زرار التقديم في صفحة كذا مش بيفتح…',
  },
  {
    id: 'k3',
    value: 'opportunity',
    label: 'فرصة',
    note: 'عايزنا نعرضها',
    icon: 'trophy',
    ask: 'احكيلنا عن الفرصة',
    example: 'اسم الفرصة، الجهة، وآخر موعد لو عارفه…',
  },
];

const TEXT_MAX = 1500;
const LINK_MAX = 300;

/** The improvement-suggestion form; posts to the API and then shows the "sent" page. */
export function SuggestForm() {
  const formRef = useRef<HTMLFormElement>(null);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  const [kind, setKind] = useState(SUGGESTION_KINDS[0].value);
  const [text, setText] = useState('');
  const [link, setLink] = useState('');
  const current = SUGGESTION_KINDS.find((item) => item.value === kind) || SUGGESTION_KINDS[0];
  const withLink = kind === 'opportunity' && link.trim() ? '\nالرابط: ' + link.trim() : '';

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
          kind,
          text: text.trim() + withLink,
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
      <fieldset className="field">
        <legend>عايز تبعت إيه؟</legend>
        <div className="kinds">
          {SUGGESTION_KINDS.map((item) => (
            <Fragment key={item.id}>
              <input
                type="radio"
                name="kind"
                id={item.id}
                value={item.value}
                checked={kind === item.value}
                onChange={() => setKind(item.value)}
              />
              <label htmlFor={item.id}>
                <Icon name={item.icon} size={26} />
                <b>{item.label}</b>
                <small>{item.note}</small>
              </label>
            </Fragment>
          ))}
        </div>
      </fieldset>
      <div className="field">
        <label htmlFor="s-text">{current.ask}</label>
        <textarea
          id="s-text"
          name="text"
          className="input"
          rows={4}
          maxLength={TEXT_MAX - LINK_MAX - 20}
          placeholder={current.example}
          value={text}
          onChange={(event) => setText(event.target.value)}
          required
        />
        <small className="field__count" aria-hidden="true">
          {arabicNumber(text.length)}/{arabicNumber(TEXT_MAX - LINK_MAX - 20)}
        </small>
      </div>
      {kind === 'opportunity' ? (
        <div className="field">
          <label htmlFor="s-link">رابط الفرصة (لو معاك)</label>
          <input
            id="s-link"
            className="input"
            type="url"
            inputMode="url"
            dir="ltr"
            maxLength={LINK_MAX}
            placeholder="https://"
            value={link}
            onChange={(event) => setLink(event.target.value)}
          />
        </div>
      ) : null}
      <div className="field">
        <label htmlFor="s-name">اسمك (اختياري)</label>
        <input
          id="s-name"
          name="name"
          className="input"
          autoComplete="given-name"
          maxLength={80}
          placeholder="عشان نعرف نشكرك"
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
