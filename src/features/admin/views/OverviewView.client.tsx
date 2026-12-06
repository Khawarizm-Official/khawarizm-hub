'use client';

import { useEffect, useState } from 'react';
import { collectionNames, collections } from '@/shared/schema';
import { Icon } from '@/shared/ui/Icon';
import type { AdminOverview } from '../api/api-types';
import { AdminHead } from '../components/AdminHead.client';
import { useAdmin } from '../use-admin';

function StorageNote({ storage }: { storage: string }) {
  if (storage === 'ephemeral') {
    return (
      <p className="note note--bad">
        <b>التخزين مؤقت.</b> اربط Supabase (Vercel Marketplace) وضيف{' '}
        <code className="t-code">SUPABASE_URL</code> و
        <code className="t-code">SUPABASE_SERVICE_ROLE_KEY</code>، وإلا اللي بتضيفه هيضيع.
      </p>
    );
  }
  if (storage === 'local-file') {
    return (
      <p className="note">
        تشغيل محلي: البيانات متخزنة في <code className="t-code">.data/db.json</code>.
      </p>
    );
  }
  return null;
}

export function OverviewView() {
  const { api, go, handleError } = useAdmin();
  const [overview, setOverview] = useState<AdminOverview | null>(null);

  useEffect(() => {
    api.overview().then(setOverview).catch(handleError);
  }, [api, handleError]);

  if (!overview) {
    return (
      <>
        <AdminHead title="أهلًا بيك" />
        <p className="muted">جاري التحميل...</p>
      </>
    );
  }

  const ai = overview.ai;
  return (
    <>
      <AdminHead title="أهلًا بيك" />
      <StorageNote storage={overview.storage} />
      <div className="grid grid--3">
        {collectionNames.map((name) => {
          const definition = collections[name];
          const counts = overview.collections[name];
          return (
            <button type="button" className="stat sketch lift" key={name} onClick={() => go(name)}>
              <span className="icon-tile sketch">
                <Icon name={definition.icon} size={26} />
              </span>
              <b className="stat__n">{counts.total}</b>
              <span className="t-h4" style={{ margin: 0 }}>
                {definition.label}
              </span>
              <small className="muted">
                {name === 'suggestions'
                  ? counts.fresh + ' جديد'
                  : counts.published + ' منشور · ' + (counts.total - counts.published) + ' مسودة'}
              </small>
            </button>
          );
        })}
        <button type="button" className="stat sketch lift" onClick={() => go('youtube')}>
          <span className="icon-tile sketch">
            <Icon name="yt" size={26} />
          </span>
          <span className="t-h4" style={{ margin: 0 }}>
            فيديو الرئيسية
          </span>
          <small className="muted">آخر فيديو أو فيديو مثبّت</small>
        </button>
        <button type="button" className="stat sketch lift" onClick={() => go('ai')}>
          <span className="icon-tile sketch">
            <Icon name="bot" size={26} />
          </span>
          <span className="t-h4" style={{ margin: 0 }}>
            الذكاء الاصطناعي
          </span>
          <small className="muted">
            {ai
              ? (ai.enabled ? 'شغّال' : 'مقفول') +
                ' · ' +
                ai.tokens +
                ' توكن · ' +
                ai.pending +
                ' منتظر موافقتك'
              : ''}
          </small>
        </button>
      </div>
      <div className="cluster mt-4">
        <button
          type="button"
          className="btn sketch"
          onClick={() => go('opportunities', { openNew: true })}
        >
          + إضافة فرصة
        </button>
        <button type="button" className="btn btn--light sketch" onClick={() => go('settings')}>
          إعدادات الموقع
        </button>
      </div>
    </>
  );
}
