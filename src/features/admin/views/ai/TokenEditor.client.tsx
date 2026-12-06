'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import type { PublicAiToken, TokenPermissions } from '@/shared/types/ai';
import { AdminApiError } from '../../api/admin-api';
import { focusFirstField } from '../../lib/collect-form';
import { PRESETS, PRESET_BUTTONS } from '../../lib/permission-presets';
import { useEscapeKey } from '../../lib/use-escape-key';
import { useAdmin } from '../../use-admin';
import { PermissionMatrix } from './PermissionMatrix.client';
import { TokenSecretDialog } from './TokenSecretDialog.client';

const DEFAULT_LIMITS = { perMinute: 30, writesPerDay: 50 };

interface TokenEditorProps {
  /** The token being edited; `null` creates a new one. */
  token: PublicAiToken | null;
  mcpUrl: string;
  onSaved: () => void;
}

/** Side drawer to create or edit a token: name, expiry, limits and the permission matrix. */
export function TokenEditor({ token, mcpUrl, onSaved }: TokenEditorProps) {
  const { api, toast, handleError, closeDrawer, openDrawer } = useAdmin();
  const isNew = !token;
  const limits = token ? token.limits : DEFAULT_LIMITS;
  const formRef = useRef<HTMLFormElement>(null);
  const [name, setName] = useState(token ? token.name : '');
  const [expiresAt, setExpiresAt] = useState(token ? token.expiresAt : '');
  const [perMinute, setPerMinute] = useState(String(limits.perMinute));
  const [writesPerDay, setWritesPerDay] = useState(String(limits.writesPerDay));
  const [permissions, setPermissions] = useState<TokenPermissions>(
    token ? token.permissions : PRESETS.drafts(),
  );
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  useEscapeKey(closeDrawer);
  useEffect(() => {
    formRef.current?.querySelector<HTMLElement>('#tn')?.focus();
  }, []);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setSaving(true);
    const body = { name, expiresAt, limits: { perMinute, writesPerDay }, permissions };
    try {
      if (!token) {
        const created = await api.createToken(body);
        openDrawer(
          <TokenSecretDialog
            created={created}
            mcpUrl={mcpUrl}
            onDone={() => {
              closeDrawer();
              onSaved();
            }}
          />,
        );
      } else {
        await api.updateToken(token.id, body);
        closeDrawer();
        toast('اتحفظ');
        onSaved();
      }
    } catch (error) {
      setSaving(false);
      if (error instanceof AdminApiError && error.status === 422) {
        setErrors(error.fields || {});
        focusFirstField(form, error.fields || {});
      } else handleError(error);
    }
  }

  return (
    <>
      <div className="scrim" onClick={closeDrawer} />
      <form
        className="drawer"
        id="tf"
        noValidate
        aria-label="توكن"
        ref={formRef}
        onSubmit={onSubmit}
      >
        <div className="drawer__head">
          <h2 className="t-h4">{isNew ? 'توكن جديد' : 'تعديل التوكن'}</h2>
          <button type="button" className="lnk" onClick={closeDrawer}>
            إغلاق
          </button>
        </div>
        <div className="field" data-f="name">
          <label htmlFor="tn">
            الاسم (عشان تعرفه) <i>*</i>
          </label>
          <input
            className="input"
            id="tn"
            name="name"
            maxLength={60}
            value={name}
            placeholder="مثلًا: مساعد الفرص"
            onChange={(event) => setName(event.target.value)}
          />
          <small className="err" data-err>
            {errors.name || ''}
          </small>
        </div>
        <div className="grid grid--3" style={{ ['--gap' as string]: '12px' }}>
          <div className="field" data-f="expiresAt">
            <label htmlFor="te">ينتهي في</label>
            <input
              className="input"
              id="te"
              type="date"
              name="expiresAt"
              value={expiresAt}
              onChange={(event) => setExpiresAt(event.target.value)}
            />
            <small className="err" data-err>
              {errors.expiresAt || ''}
            </small>
          </div>
          <div className="field">
            <label htmlFor="tm">طلب/دقيقة</label>
            <input
              className="input"
              id="tm"
              type="number"
              min={1}
              max={600}
              name="pm"
              value={perMinute}
              onChange={(event) => setPerMinute(event.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="tw">كتابة/يوم</label>
            <input
              className="input"
              id="tw"
              type="number"
              min={0}
              max={5000}
              name="wd"
              value={writesPerDay}
              onChange={(event) => setWritesPerDay(event.target.value)}
            />
          </div>
        </div>
        <div className="field">
          <span className="label">قوالب جاهزة</span>
          <div className="cluster" id="pre">
            {PRESET_BUTTONS.map(([preset, label]) => (
              <button
                type="button"
                className="chip"
                key={preset}
                onClick={() => setPermissions(PRESETS[preset]())}
              >
                {label}
              </button>
            ))}
          </div>
          <small className="hint">
            «بعد موافقتي» = التعديل بيستنى في قايمة المراجعة لحد ما توافق. «نشر: ممنوع» = أي حاجة
            بيضيفها بتفضل مسودة.
          </small>
        </div>
        <div id="mxw">
          <PermissionMatrix permissions={permissions} onChange={setPermissions} />
        </div>
        <div className="drawer__foot">
          <button className="btn sketch" type="submit" disabled={saving}>
            {isNew ? 'إنشاء التوكن' : 'حفظ'}
          </button>
          <button type="button" className="btn btn--light sketch" onClick={closeDrawer}>
            إلغاء
          </button>
        </div>
      </form>
    </>
  );
}
