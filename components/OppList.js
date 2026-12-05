'use client';

import { useEffect, useMemo, useState } from 'react';
import Icon from './Icon';
import OpportunityCard from './OpportunityCard';
import schema from '@/lib/schema';

const T = schema.taxonomy;
const EMPTY = { type: 'all', status: 'all', country: 'all', q: '' };

export default function OppList({ opportunities = [], limit = 0, filters = false }) {
  const [state, setState] = useState(EMPTY);

  /* Keep the old ?type= deep-link behavior (plus the brief's status/country/q) without making the page dynamic. */
  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    setState((s) => {
      const next = { ...s };
      const type = p.get('type');
      const status = p.get('status');
      const country = p.get('country');
      const q = p.get('q');
      if (type && T.types[type]) next.type = type;
      if (status && T.statuses[status]) next.status = status;
      if (country && T.countries[country]) next.country = country;
      if (q) next.q = q.trim();
      return next;
    });
  }, []);

  const list = useMemo(() => {
    const s = state;
    let out = opportunities.filter(
      (o) =>
        (s.type === 'all' || o.type === s.type) &&
        (s.status === 'all' || o.status === s.status) &&
        (s.country === 'all' || o.country === s.country) &&
        (!s.q || ((o.title || '') + (o.org || '')).indexOf(s.q) > -1),
    );
    if (limit) out = out.slice(0, limit);
    return out;
  }, [opportunities, state, limit]);

  const groups = [
    ['type', 'النوع', T.types],
    ['status', 'الحالة', T.statuses],
    ['country', 'الدولة', T.countries],
  ];

  function reset() {
    setState(EMPTY);
  }

  return (
    <>
      {filters ? (
        <>
          <div className="filters__search">
            <label className="search sketch">
              <span className="visually-hidden">بحث</span>
              <Icon name="search" size={22} />
              <input
                type="search"
                placeholder="ابحث عن منحة أو مسابقة..."
                value={state.q}
                onChange={(e) => setState((s) => ({ ...s, q: e.target.value.trim() }))}
              />
            </label>
          </div>
          <div className="filters">
            {groups.map(([key, label, options]) => {
              const opts = [['all', 'الكل']].concat(
                Object.keys(options).map((k) => {
                  const v = options[k];
                  return [k, v.label || v];
                }),
              );
              return (
                <div className="filters__row" key={key}>
                  <span className="filters__label">{label}</span>
                  <div className="choice">
                    {opts.map(([value, text]) => {
                      const id = `f-${key}-${value}`;
                      return (
                        <span key={value} style={{ display: 'contents' }}>
                          <input
                            type="radio"
                            name={key}
                            id={id}
                            value={value}
                            checked={state[key] === value}
                            onChange={() => setState((s) => ({ ...s, [key]: value }))}
                          />
                          <label className="chip" htmlFor={id}>
                            {text}
                          </label>
                        </span>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </>
      ) : null}

      <div className="grid grid--3" aria-live="polite">
        {list.map((o) => (
          <OpportunityCard key={o.id} o={o} />
        ))}
      </div>

      {list.length === 0 ? (
        <div className="empty card sketch">
          <Icon name="search" size={54} stroke={1.8} />
          <h3 className="t-h3">مفيش فرص بالشكل ده دلوقتي</h3>
          <p className="muted">جرّب تغيّر الفلتر، أو ارجع لكل الفرص.</p>
          <button type="button" className="btn sketch mt-2" onClick={reset}>
            كل الفرص
          </button>
        </div>
      ) : null}
    </>
  );
}
