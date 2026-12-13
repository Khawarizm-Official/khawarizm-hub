'use client';

import { useEffect, useRef, useState } from 'react';
import { shareUrl } from '@/shared/lib/share';
import { useVisitorState } from '@/shared/lib/visitor';
import { Icon } from '@/shared/ui/Icon';
import { completeShare } from '../lib/complete-share';

interface CopyLinkButtonProps {
  opportunityId: string;
  onCopied?: () => void;
  /** A square icon button for the mobile action bar. */
  iconOnly?: boolean;
}

function copyWithTextarea(value: string): boolean {
  const textarea = document.createElement('textarea');
  textarea.value = value;
  textarea.setAttribute('readonly', '');
  textarea.style.position = 'fixed';
  textarea.style.insetInlineStart = '-9999px';
  textarea.style.insetInlineEnd = 'auto';
  textarea.style.insetBlockStart = '0';
  textarea.style.opacity = '0';
  document.body.appendChild(textarea);
  textarea.select();
  let copied = false;
  try {
    copied = document.execCommand('copy');
  } catch {
    copied = false;
  }
  textarea.remove();
  return copied;
}

/** Copies an opportunity link, with a visible manual-copy fallback. */
export function CopyLinkButton({ opportunityId, onCopied, iconOnly = false }: CopyLinkButtonProps) {
  const visitor = useVisitorState();
  const [copied, setCopied] = useState(false);
  const [manual, setManual] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const url = shareUrl(opportunityId, visitor.sid || undefined);

  useEffect(() => {
    if (!manual) return;
    inputRef.current?.focus();
    inputRef.current?.select();
  }, [manual]);

  useEffect(
    () => () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    },
    [],
  );

  async function copy() {
    if (!url) return;
    let didCopy = false;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url);
        didCopy = true;
      }
    } catch {
      didCopy = false;
    }
    if (!didCopy) didCopy = copyWithTextarea(url);
    if (!didCopy) {
      setManual(true);
      return;
    }
    setManual(false);
    setCopied(true);
    void completeShare(opportunityId);
    onCopied?.();
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => setCopied(false), 2500);
  }

  return (
    <span className="copy-link-wrap">
      <button
        type="button"
        className={'btn btn--light btn--sm sketch copy-link' + (iconOnly ? ' copy-link--icon' : '')}
        aria-label={iconOnly ? 'نسخ الرابط' : undefined}
        disabled={!url}
        onClick={() => void copy()}
      >
        <Icon name={copied ? 'check' : 'link'} size={iconOnly ? 21 : 17} />
        {iconOnly ? (
          <span className="visually-hidden">{copied ? 'اتنسخ' : 'نسخ الرابط'}</span>
        ) : copied ? (
          'اتنسخ'
        ) : (
          'نسخ الرابط'
        )}
      </button>
      <span className="visually-hidden" aria-live="polite">
        {copied ? 'الرابط اتنسخ' : ''}
      </span>
      {manual ? (
        <input
          ref={inputRef}
          className="copy-link__fallback"
          type="text"
          value={url}
          readOnly
          aria-label="انسخ الرابط من هنا"
          onFocus={(event) => event.currentTarget.select()}
        />
      ) : null}
    </span>
  );
}
