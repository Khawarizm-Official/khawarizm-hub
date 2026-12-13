'use client';

import { useEffect, useState } from 'react';
import { collectionNames, collections } from '@/shared/schema';
import { Icon } from '@/shared/ui/Icon';
import type { AdminOverview } from '../api/api-types';
import { AdminHead } from '../components/AdminHead.client';
import { StatsSkeleton } from '../components/Skeleton.client';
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

function ThumbnailStorageNote({ mode }: { mode: AdminOverview['thumbnailStorage'] }) {
  if (mode === 'unconfigured') {
    return (
      <p className="note note--bad">
        <b>صور الفرص غير مربوطة بـ Supabase.</b> أضف <code className="t-code">SUPABASE_URL</code> و
        <code className="t-code">SUPABASE_SERVICE_ROLE_KEY</code> (أو{' '}
        <code className="t-code">SUPABASE_SECRET_KEY</code>) ثم أعد النشر.
      </p>
    );
  }
  if (mode === 'local') {
    return (
      <p className="note">
        صور الفرص محفوظة محليًا في وضع التطوير. على Vercel تُستخدم Supabase تلقائيًا.
      </p>
    );
  }
  return null;
}

const greeting = () => {
  const hour = new Date().getHours();
  return hour < 12 ? 'صباح الخير' : hour < 18 ? 'مساء الخير' : 'مساء النور';
};

export function OverviewView() {
  const { api, go, handleError } = useAdmin();
  const [overview, setOverview] = useState<AdminOverview | null>(() => api.peekOverview());

  useEffect(() => {
    api.overview().then(setOverview).catch(handleError);
  }, [api, handleError]);

  const title = greeting() + '، أهلًا بيك';
  if (!overview) {
    return (
      <>
        <AdminHead title={title} />
        <StatsSkeleton />
      </>
    );
  }

  const ai = overview.ai;
  const drafts = collectionNames.reduce((sum, name) => {
    const counts = overview.collections[name];
    return name === 'suggestions' ? sum : sum + (counts.total - counts.published);
  }, 0);
  const fresh = overview.collections.suggestions.fresh;
  const pending = ai ? ai.pending : 0;

  const attention: { text: string; run: () => void }[] = [];
  if (pending)
    attention.push({
      text: `${pending} تعديل من الذكاء الاصطناعي منتظر موافقتك`,
      run: () => go('ai', { aiTab: 'queue' }),
    });
  if (fresh)
    attention.push({ text: `${fresh} اقتراح جديد لسه متقراش`, run: () => go('suggestions') });
  if (drafts)
    attention.push({ text: `${drafts} مسودة لسه متنشرتش`, run: () => go('opportunities') });

  return (
    <>
      <AdminHead title={title} />
      <StorageNote storage={overview.storage} />
      <ThumbnailStorageNote mode={overview.thumbnailStorage} />

      <section className="panel sketch fill-yellow attention" aria-label="محتاج انتباهك">
        <h2 className="t-h4">محتاج انتباهك</h2>
        {attention.length ? (
          <ul>
            {attention.map((entry) => (
              <li key={entry.text}>
                <button type="button" className="lnk" onClick={entry.run}>
                  {entry.text} ←
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="muted">
            <Icon name="check" size={18} /> كله تمام، مفيش حاجة مستنياك.
          </p>
        )}
      </section>

      {overview.pulse ? (
        <section className="panel sketch pulse-summary" aria-labelledby="pulse-summary-title">
          <h2 className="t-h4" id="pulse-summary-title">
            النبض
          </h2>
          <div className="pulse-summary__stats">
            <div>
              <b>{overview.pulse.visitors}</b>
              <span>إجمالي الزوار</span>
            </div>
            <div>
              <b>{overview.pulse.today}</b>
              <span>زوار النهارده</span>
            </div>
          </div>
        </section>
      ) : null}

      <div className="grid grid--3">
        {collectionNames.map((name) => {
          const definition = collections[name];
          const counts = overview.collections[name];
          const ratio = counts.total ? Math.round((counts.published / counts.total) * 100) : 0;
          return (
            <button type="button" className="stat sketch lift" key={name} onClick={() => go(name)}>
              <span className="icon-tile sketch">
                <Icon name={definition.icon} size={26} />
              </span>
              <b className="stat__n">{counts.total}</b>
              <span className="t-h4" style={{ margin: 0 }}>
                {definition.label}
              </span>
              {name === 'suggestions' ? (
                <small className="muted">{counts.fresh} جديد</small>
              ) : (
                <>
                  <span className="meter" aria-hidden="true">
                    <i style={{ width: ratio + '%' }} />
                  </span>
                  <small className="muted">
                    {counts.published} منشور · {counts.total - counts.published} مسودة
                  </small>
                </>
              )}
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
              ? `${ai.enabled ? 'شغّال' : 'مقفول'} · ${ai.tokens} توكن · ${ai.pending} منتظر موافقتك`
              : ''}
          </small>
        </button>
      </div>

      <h2 className="t-h4 mt-4">إضافة سريعة</h2>
      <div className="cluster mt-1">
        {(['opportunities', 'courses', 'groups', 'activities'] as const).map((name) => (
          <button
            type="button"
            className="btn btn--light sketch"
            key={name}
            onClick={() => go(name, { openNew: true })}
          >
            + {collections[name].singular}
          </button>
        ))}
        <button type="button" className="btn btn--light sketch" onClick={() => go('settings')}>
          إعدادات الموقع
        </button>
      </div>
    </>
  );
}
