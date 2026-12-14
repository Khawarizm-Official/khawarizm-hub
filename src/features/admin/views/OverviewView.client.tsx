'use client';

import { useEffect, useState } from 'react';
import { collectionNames, collections, isCollectionName } from '@/shared/schema';
import { Icon } from '@/shared/ui/Icon';
import type { AdminOverview } from '../api/api-types';
import { AdminHead } from '../components/AdminHead.client';
import { StatsSkeleton } from '../components/Skeleton.client';
import { ADMIN_NAV, type AdminNavItem } from '../lib/admin-text';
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
  for (const name of collectionNames) {
    if (name === 'suggestions') continue;
    const drafts = overview.collections[name].total - overview.collections[name].published;
    if (drafts)
      attention.push({
        text: `${drafts} مسودة في ${collections[name].label} لسه متنشرتش`,
        run: () => go(name),
      });
  }

  const visitors = overview.pulse
    ? [
        { label: 'النهارده', value: overview.pulse.today },
        { label: 'الشهر ده', value: overview.pulse.month },
        { label: 'السنة دي', value: overview.pulse.year },
        { label: 'من البداية', value: overview.pulse.visitors },
      ]
    : null;

  const card = (item: AdminNavItem) => {
    const name = isCollectionName(item.view) ? item.view : null;
    const counts = name ? overview.collections[name] : null;
    let detail = '';
    if (counts) {
      detail =
        name === 'suggestions'
          ? `${counts.total} رسالة · ${counts.fresh} جديد`
          : `${counts.published} منشور · ${counts.total - counts.published} مسودة`;
    } else if (item.view === 'ai' && ai) {
      detail = `${ai.enabled ? 'شغّال' : 'مقفول'} · ${ai.tokens} توكن`;
    }
    return (
      <button type="button" className="stat sketch lift" key={item.view} onClick={() => go(item.view)}>
        <span className="stat__top">
          <span className="icon-tile sketch">
            <Icon name={item.icon} size={24} />
          </span>
          {counts ? <b className="stat__n">{counts.total}</b> : null}
        </span>
        <span className="t-h4 stat__title">{item.label}</span>
        {detail ? <small>{detail}</small> : null}
        <small className="muted">{item.where}</small>
      </button>
    );
  };

  return (
    <>
      <AdminHead title={title} />
      <StorageNote storage={overview.storage} />
      <ThumbnailStorageNote mode={overview.thumbnailStorage} />

      <div className="cluster quick-add" role="group" aria-label="إضافة سريعة">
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
      </div>

      <div className={'ovw' + (visitors ? ' ovw--split' : '')}>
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

        {visitors ? (
          <section className="panel sketch pulse-summary" aria-labelledby="pulse-summary-title">
            <h2 className="t-h4" id="pulse-summary-title">
              الزوار
            </h2>
            <div className="pulse-summary__stats">
              {visitors.map((stat) => (
                <div key={stat.label}>
                  <b>{stat.value ?? '—'}</b>
                  <span>{stat.label}</span>
                </div>
              ))}
            </div>
          </section>
        ) : null}
      </div>

      {ADMIN_NAV.filter((group) => group.label).map((group) => (
        <section className="ovw__group" key={group.id} aria-labelledby={'ovw-' + group.id}>
          <h2 className="t-h4" id={'ovw-' + group.id}>
            {group.label}
          </h2>
          <div className="ovw__cards">{group.items.map(card)}</div>
        </section>
      ))}
    </>
  );
}
