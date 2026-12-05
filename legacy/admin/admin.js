/* After any successful admin write, clear this browser's cached public data so the owner sees the change immediately. */
(function () {
  var f = window.fetch;
  if (!f) return;
  window.fetch = function (u, o) {
    var p = f.apply(this, arguments);
    try {
      if (o && o.method && o.method !== 'GET' && /\/api\/admin\//.test(String(u)))
        p.then(
          function (r) {
            if (r && r.ok)
              Object.keys(localStorage).forEach(function (k) {
                if (k.indexOf('hub:c1:') === 0) localStorage.removeItem(k);
              });
          },
          function () {},
        );
    } catch (_) {}
    return p;
  };
})();
/* Admin app (vanilla JS, no build). Forms are generated from shared/schema.js, so a new schema field shows up here automatically.
   Talks to /api/*. With no server reachable (e.g. file://) it offers an in-memory "preview mode" so the design can be reviewed. */
(function () {
  'use strict';
  var S = window.HUB_SCHEMA,
    H = window.HUB,
    app = document.getElementById('app'),
    toastEl = document.getElementById('toast');
  var st = { demo: false, view: 'overview', items: [], q: '', flt: 'all' };
  var NAV = [
    ['overview', 'نظرة عامة', 'globe'],
    ['opportunities', 'الفرص', 'trophy'],
    ['courses', 'الكورسات', 'book'],
    ['groups', 'الجروبات', 'users'],
    ['activities', 'الأنشطة', 'pencil'],
    ['suggestions', 'الاقتراحات', 'bulb'],
    ['youtube', 'اليوتيوب', 'yt'],
    ['ai', 'الذكاء الاصطناعي', 'bot'],
    ['settings', 'إعدادات الموقع', 'code'],
  ];
  var BASE = function () {
    var o = {};
    Object.keys(S.collections).forEach(function (c) {
      o[c] = {
        read: 'none',
        create: 'deny',
        update: 'deny',
        delete: 'deny',
        publish: 'deny',
        denyFields: [],
      };
    });
    return o;
  };
  var PRESETS = {
    readonly: function () {
      var c = BASE();
      c.opportunities.read = 'all';
      return { collections: c, settings: {}, youtubePreview: false };
    },
    drafts: function () {
      var c = BASE();
      Object.assign(c.opportunities, { read: 'all', create: 'allow', update: 'allow' });
      return { collections: c, settings: {}, youtubePreview: false };
    },
    approval: function () {
      var c = BASE();
      Object.assign(c.opportunities, {
        read: 'all',
        create: 'approval',
        update: 'approval',
        delete: 'approval',
        publish: 'approval',
      });
      return { collections: c, settings: {}, youtubePreview: false };
    },
    full: function () {
      var c = BASE();
      Object.assign(c.opportunities, {
        read: 'all',
        create: 'allow',
        update: 'allow',
        delete: 'allow',
        publish: 'allow',
      });
      return { collections: c, settings: {}, youtubePreview: false };
    },
  };
  var $ = function (s, r) {
    return (r || document).querySelector(s);
  };
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }
  function ic(n, s) {
    return H.icon(n, { size: s || 22 });
  }
  function fmt(d) {
    return /^\d{4}-\d{2}-\d{2}/.test(d || '')
      ? new Date(d).toLocaleDateString('ar-EG', { day: 'numeric', month: 'short', year: 'numeric' })
      : d || '';
  }
  function toast(m, bad) {
    toastEl.textContent = m;
    toastEl.className = 'toast' + (bad ? ' toast--bad' : '');
    toastEl.hidden = false;
    clearTimeout(toast.t);
    toast.t = setTimeout(function () {
      toastEl.hidden = true;
    }, 3400);
  }
  function hasPub(def) {
    return def.fields.some(function (f) {
      return f.k === 'published';
    });
  }

  /* ---------- API (+ preview-mode adapter) ---------- */
  function api(method, path, body) {
    if (st.demo) return demo(method, path, body);
    return fetch('/api' + path, {
      method: method,
      credentials: 'same-origin',
      headers: Object.assign(
        { 'X-Hub-Admin': '1' },
        body ? { 'Content-Type': 'application/json' } : {},
      ),
      body: body ? JSON.stringify(body) : undefined,
    }).then(function (r) {
      return r
        .json()
        .catch(function () {
          return {};
        })
        .then(function (j) {
          if (!r.ok) {
            var e = new Error(j.message || j.error || 'حصلت مشكلة');
            e.status = r.status;
            e.fields = j.fields;
            throw e;
          }
          return j;
        });
    });
  }
  var mem = null;
  function defs(fields) {
    var d = {};
    fields.forEach(function (f) {
      d[f.k] =
        f.def !== undefined ? f.def : f.type === 'bool' ? false : f.type === 'lines' ? [] : '';
    });
    return d;
  }
  function demo(m, p, b) {
    if (!mem) {
      var t = new Date().toISOString(),
        mk = function (c, o) {
          return Object.assign(defs(S.collections[c].fields), o);
        };
      mem = {
        opportunities: [
          mk('opportunities', {
            id: 'opp-1',
            title: '[اسم الفرصة]',
            org: '[الجهة]',
            deadline: '2026-12-31',
            published: true,
            featured: true,
            updatedAt: t,
          }),
          mk('opportunities', {
            id: 'opp-2',
            title: '[مسابقة تجريبية]',
            type: 'competition',
            published: false,
            updatedAt: t,
          }),
        ],
        courses: [
          mk('courses', { id: 'crs-1', title: '[اسم الكورس]', published: true, updatedAt: t }),
        ],
        groups: [
          mk('groups', {
            id: 'grp-1',
            title: 'جروب الورش',
            members: '[عدد]',
            published: true,
            updatedAt: t,
          }),
        ],
        activities: [
          mk('activities', { id: 'act-1', title: '[اسم النشاط]', published: true, updatedAt: t }),
        ],
        suggestions: [
          mk('suggestions', {
            id: 'sug-1',
            name: '[اسم]',
            text: '[نص الاقتراح هنا]',
            createdAt: t,
            updatedAt: t,
          }),
        ],
        settings: {},
        ai: {
          tokens: [
            {
              id: 'tok-1',
              name: 'مساعد الفرص',
              prefix: 'hubmcp_a1b2c3',
              active: true,
              createdAt: t,
              lastUsedAt: t,
              expiresAt: '',
              usage: { day: t.slice(0, 10), writes: 7 },
              limits: { perMinute: 30, writesPerDay: 50 },
              permissions: PRESETS.drafts(),
            },
          ],
          proposals: [
            {
              id: 'prp-1',
              status: 'pending',
              kind: 'create',
              collection: 'opportunities',
              tokenName: 'مساعد الفرص',
              createdAt: t,
              summary: 'إضافة: [اسم الفرصة المقترحة]',
              payload: {
                title: '[اسم الفرصة المقترحة]',
                type: 'grant',
                org: '[الجهة]',
                applyUrl: 'https://example.com',
                published: false,
              },
            },
          ],
          audit: [
            {
              t: t,
              token: 'مساعد الفرص',
              tool: 'create_opportunity',
              collection: 'opportunities',
              status: 'ok',
              detail: 'created',
            },
            {
              t: t,
              token: 'مساعد الفرص',
              tool: 'delete_opportunity',
              collection: 'opportunities',
              status: 'denied',
              detail: 'tool not available for this token',
            },
          ],
        },
      };
      Object.keys(S.settings).forEach(function (g) {
        mem.settings[g] = defs(S.settings[g].fields);
      });
    }
    var x = p.split('/').filter(Boolean),
      k = x[1],
      id = x[2];
    return new Promise(function (res, rej) {
      setTimeout(function () {
        try {
          res(run());
        } catch (e) {
          rej(e);
        }
      }, 120);
    });
    function run() {
      if (k === 'overview') {
        var o = {
          storage: 'demo',
          youtubeChannelInEnv: false,
          collections: {},
          ai: {
            enabled: !!mem.settings.ai.enabled,
            tokens: mem.ai.tokens.length,
            pending: mem.ai.proposals.filter(function (z) {
              return z.status === 'pending';
            }).length,
          },
        };
        Object.keys(S.collections).forEach(function (c) {
          var a = mem[c];
          o.collections[c] = {
            total: a.length,
            published: a.filter(function (i) {
              return i.published;
            }).length,
            fresh: a.filter(function (i) {
              return i.status === 'new';
            }).length,
          };
        });
        return o;
      }
      if (k === 'settings') {
        if (m === 'PUT')
          Object.keys(b).forEach(function (g) {
            Object.assign(mem.settings[g], b[g]);
          });
        return mem.settings;
      }
      if (k === 'youtube')
        return {
          id: 'dQw4w9WgXcQ',
          title: '(معاينة تجريبية) عنوان آخر فيديو نزل على القناة',
          publishedAt: new Date().toISOString(),
          channelTitle: 'Khawarizm Opportunity Family',
          isShort: false,
          mode: b.mode,
        };
      if (k === 'ai') {
        var r = x[2],
          tid = x[3],
          ac = x[4],
          A = mem.ai;
        if (r === 'tokens') {
          if (m === 'GET')
            return {
              items: A.tokens.slice(),
              mcpUrl: location.origin + '/api/mcp',
              enabled: !!mem.settings.ai.enabled,
            };
          if (m === 'POST') {
            var nt = {
              id: 'tok-' + Date.now().toString(36),
              prefix: 'hubmcp_demo01',
              active: true,
              createdAt: new Date().toISOString(),
              lastUsedAt: '',
              usage: { day: '', writes: 0 },
              name: b.name,
              expiresAt: b.expiresAt || '',
              limits: b.limits,
              permissions: b.permissions,
            };
            A.tokens.unshift(nt);
            return { token: 'hubmcp_DEMO_TOKEN_shown_once_0123456789abcdef', item: nt };
          }
          var ti = A.tokens.findIndex(function (z) {
            return z.id === tid;
          });
          if (m === 'DELETE') {
            A.tokens.splice(ti, 1);
            return { ok: true };
          }
          Object.assign(A.tokens[ti], b);
          return A.tokens[ti];
        }
        if (r === 'proposals') {
          if (m === 'GET') return A.proposals.slice().reverse();
          var pr = A.proposals.find(function (z) {
            return z.id === tid;
          });
          pr.status = ac === 'approve' ? 'approved' : 'rejected';
          return pr;
        }
        return A.audit.slice().reverse();
      }
      var a = mem[k];
      if (m === 'GET') return a.slice();
      if (m === 'POST') {
        var it = Object.assign(
          {
            id: S.collections[k].prefix + '-' + Date.now().toString(36),
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          },
          b,
        );
        a.unshift(it);
        return it;
      }
      var i = a.findIndex(function (z) {
        return z.id === id;
      });
      if (m === 'DELETE') {
        a.splice(i, 1);
        return { ok: true };
      }
      a[i] = Object.assign(a[i], b, { updatedAt: new Date().toISOString() });
      return a[i];
    }
  }

  /* ---------- login + shell ---------- */
  function loginView(msg) {
    app.innerHTML =
      '<main class="login"><form class="login__card sketch" id="lf"><img src="/assets/img/logo.jpg" alt=""><h1 class="t-h3">لوحة التحكم</h1><p class="muted">مجتمع خوارزم</p>' +
      (msg ? '<p class="note note--bad mt-2">' + esc(msg) + '</p>' : '') +
      (st.demo
        ? '<p class="note mt-2">مفيش سيرفر شغال هنا، فهتدخل في <b>وضع المعاينة</b> (البيانات تجريبية ومش بتتحفظ).</p><button type="button" class="btn btn--block sketch" id="demo">دخول وضع المعاينة</button>'
        : '<div class="field mt-2"><label for="u">اليوزرنيم</label><input id="u" name="username" class="input" autocomplete="username" required></div><div class="field"><label for="p">الباسورد</label><input id="p" name="password" type="password" class="input" autocomplete="current-password" required></div><span class="err" id="lerr" role="alert"></span><button class="btn btn--block sketch" type="submit">دخول</button>') +
      '</form></main>';
    var f = $('#lf');
    if (st.demo)
      $('#demo').onclick = function () {
        shell();
        go('overview');
      };
    else {
      f.onsubmit = function (e) {
        e.preventDefault();
        var b = f.querySelector('button');
        b.disabled = true;
        $('#lerr').textContent = '';
        fetch('/api/auth/login', {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username: f.username.value, password: f.password.value }),
        })
          .then(function (r) {
            return r.json().then(function (j) {
              if (!r.ok) throw new Error(j.message || 'حصلت مشكلة');
            });
          })
          .then(function () {
            shell();
            go('overview');
          })
          .catch(function (er) {
            $('#lerr').textContent = er.message;
            b.disabled = false;
          });
      };
      $('#u').focus();
    }
  }
  function shell() {
    app.innerHTML =
      '<div class="adm"><aside class="adm__side"><a class="brand" href="/"><img class="brand__logo" src="/assets/img/logo.jpg" alt=""><span class="brand__name">لوحة التحكم</span></a><nav class="adm__nav" aria-label="أقسام لوحة التحكم">' +
      NAV.map(function (n) {
        return (
          '<button type="button" class="adm__link" data-go="' +
          n[0] +
          '">' +
          ic(n[2], 20) +
          '<span>' +
          n[1] +
          '</span><b class="badge" data-badge="' +
          n[0] +
          '" hidden></b></button>'
        );
      }).join('') +
      '</nav><div class="adm__foot"><a class="lnk" href="/" target="_blank" rel="noopener">فتح الموقع ↗</a><button type="button" class="lnk" id="out">خروج</button></div></aside><main class="adm__main" id="view" tabindex="-1"></main></div><div id="dr"></div>' +
      (st.demo ? '<div class="demo-flag">وضع المعاينة: التغييرات مش بتتحفظ</div>' : '');
    app.onclick = function (e) {
      var g = e.target.closest('[data-go]');
      if (g) go(g.dataset.go);
    };
    $('#out').onclick = function () {
      (st.demo ? Promise.resolve() : api('POST', '/auth/logout')).then(function () {
        st.demo = st.demo;
        loginView();
      });
    };
  }
  function go(v) {
    st.view = v;
    st.q = '';
    st.flt = 'all';
    closeEditor();
    document.querySelectorAll('.adm__link').forEach(function (b) {
      if (b.dataset.go === v) b.setAttribute('aria-current', 'page');
      else b.removeAttribute('aria-current');
    });
    (
      ({
        overview: viewOverview,
        youtube: viewYouTube,
        settings: viewSettings,
        ai: function () {
          viewAI();
        },
      })[v] ||
      function () {
        viewCol(v);
      }
    )();
    badges();
    $('#view').focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }
  function badges() {
    api('GET', '/admin/overview')
      .then(function (o) {
        [
          ['suggestions', o.collections.suggestions.fresh],
          ['ai', o.ai ? o.ai.pending : 0],
        ].forEach(function (x) {
          var b = $('[data-badge="' + x[0] + '"]');
          if (b) {
            b.textContent = x[1];
            b.hidden = !x[1];
          }
        });
      })
      .catch(function () {});
  }
  function head(t, extra) {
    return (
      '<div class="cluster between adm__head"><h1 class="t-h3">' +
      t +
      '</h1>' +
      (extra || '') +
      '</div>'
    );
  }

  /* ---------- overview ---------- */
  function viewOverview() {
    var v = $('#view');
    v.innerHTML = head('أهلًا بيك') + '<p class="muted">جاري التحميل...</p>';
    api('GET', '/admin/overview')
      .then(function (o) {
        var warn =
          o.storage === 'ephemeral'
            ? '<p class="note note--bad"><b>التخزين مؤقت.</b> اربط Supabase (Vercel Marketplace) وضيف <code class="t-code">SUPABASE_URL</code> و<code class="t-code">SUPABASE_SERVICE_ROLE_KEY</code>، وإلا اللي بتضيفه هيضيع.</p>'
            : o.storage === 'local-file'
              ? '<p class="note">تشغيل محلي: البيانات متخزنة في <code class="t-code">.data/db.json</code>.</p>'
              : '';
        var cards = ['opportunities', 'courses', 'groups', 'activities', 'suggestions']
          .map(function (c) {
            var d = S.collections[c],
              n = o.collections[c];
            return (
              '<button type="button" class="stat sketch lift" data-go="' +
              c +
              '"><span class="icon-tile sketch">' +
              ic(d.icon, 26) +
              '</span><b class="stat__n">' +
              n.total +
              '</b><span class="t-h4" style="margin:0">' +
              d.label +
              '</span><small class="muted">' +
              (c === 'suggestions'
                ? n.fresh + ' جديد'
                : n.published + ' منشور · ' + (n.total - n.published) + ' مسودة') +
              '</small></button>'
            );
          })
          .join('');
        v.innerHTML =
          head('أهلًا بيك') +
          warn +
          '<div class="grid grid--3">' +
          cards +
          '<button type="button" class="stat sketch lift" data-go="youtube"><span class="icon-tile sketch">' +
          ic('yt', 26) +
          '</span><span class="t-h4" style="margin:0">فيديو الرئيسية</span><small class="muted">آخر فيديو أو فيديو مثبّت</small></button><button type="button" class="stat sketch lift" data-go="ai"><span class="icon-tile sketch">' +
          ic('bot', 26) +
          '</span><span class="t-h4" style="margin:0">الذكاء الاصطناعي</span><small class="muted">' +
          (o.ai
            ? (o.ai.enabled ? 'شغّال' : 'مقفول') +
              ' · ' +
              o.ai.tokens +
              ' توكن · ' +
              o.ai.pending +
              ' منتظر موافقتك'
            : '') +
          '</small></button></div>' +
          '<div class="cluster mt-4"><button type="button" class="btn sketch" id="qa-o">+ إضافة فرصة</button><button type="button" class="btn btn--light sketch" data-go="settings">إعدادات الموقع</button></div>';
        $('#qa-o').onclick = function () {
          go('opportunities');
          setTimeout(function () {
            openEditor('opportunities');
          }, 150);
        };
      })
      .catch(fail);
  }
  function fail(e) {
    if (e.status === 401) {
      toast('الجلسة خلصت، ادخل تاني', true);
      return loginView();
    }
    toast(e.message || 'حصلت مشكلة', true);
  }

  /* ---------- collection list ---------- */
  function filtersFor(def) {
    if (hasPub(def))
      return [
        ['all', 'الكل'],
        ['yes', 'منشور'],
        ['no', 'مسودة'],
      ];
    var f = def.fields.filter(function (x) {
      return x.k === 'status';
    })[0];
    return [['all', 'الكل']].concat(
      Object.keys(f.options).map(function (k) {
        return [k, f.options[k]];
      }),
    );
  }
  function viewCol(name) {
    var def = S.collections[name],
      v = $('#view');
    v.innerHTML =
      head(
        def.label,
        def.noCreate
          ? ''
          : '<button type="button" class="btn sketch" id="add">+ إضافة ' +
              def.singular +
              '</button>',
      ) +
      '<div class="toolbar"><label class="search sketch">' +
      ic('search', 20) +
      '<span class="visually-hidden">بحث</span><input type="search" id="q" placeholder="ابحث..."></label><div class="choice" id="flt">' +
      filtersFor(def)
        .map(function (x, i) {
          return (
            '<input type="radio" name="flt" id="fl-' +
            x[0] +
            '" value="' +
            x[0] +
            '"' +
            (i ? '' : ' checked') +
            '><label class="chip" for="fl-' +
            x[0] +
            '">' +
            x[1] +
            '</label>'
          );
        })
        .join('') +
      '</div></div><div id="list" class="stack-list"><div class="card sketch"><div class="skeleton" style="height:28px;width:50%"></div></div></div>';
    if (!def.noCreate)
      $('#add').onclick = function () {
        openEditor(name);
      };
    $('#q').oninput = function (e) {
      st.q = e.target.value.toLowerCase();
      draw(name);
    };
    $('#flt').onchange = function (e) {
      st.flt = e.target.value;
      draw(name);
    };
    $('#list').onclick = function (e) {
      var b = e.target.closest('[data-act]');
      if (!b) return;
      var it = st.items.filter(function (x) {
        return x.id === b.closest('.row').dataset.id;
      })[0];
      act(name, b.dataset.act, it);
    };
    api('GET', '/admin/' + name)
      .then(function (items) {
        st.items = items;
        draw(name);
      })
      .catch(fail);
  }
  function badge(def, it, k) {
    if (k === 'published')
      return (
        '<span class="chip ' +
        (it.published ? 'bg-green' : '') +
        '">' +
        (it.published ? 'منشور' : 'مسودة') +
        '</span>'
      );
    var f = def.fields.filter(function (x) {
        return x.k === k;
      })[0],
      l = f && f.options && f.options[it[k]];
    return l ? '<span class="chip chip--sm">' + esc(l) + '</span>' : '';
  }
  function draw(name) {
    var def = S.collections[name],
      pub = hasPub(def);
    var items = st.items.filter(function (it) {
      if (st.q && JSON.stringify(it).toLowerCase().indexOf(st.q) < 0) return false;
      if (st.flt === 'all') return true;
      return pub ? (st.flt === 'yes') === !!it.published : it.status === st.flt;
    });
    $('#list').innerHTML = items.length
      ? items
          .map(function (it) {
            var t = String(it[def.titleField] || '(بدون عنوان)');
            if (t.length > 90) t = t.slice(0, 90) + '…';
            return (
              '<article class="row sketch" data-id="' +
              esc(it.id) +
              '"><div class="row__main"><h3 class="t-h4">' +
              esc(t) +
              '</h3><div class="cluster">' +
              def.badges
                .map(function (k) {
                  return badge(def, it, k);
                })
                .join('') +
              def.meta
                .map(function (k) {
                  return it[k] ? '<span class="muted t-small">' + esc(fmt(it[k])) + '</span>' : '';
                })
                .join('') +
              '</div></div><div class="row__act"><button type="button" class="lnk" data-act="edit">' +
              (def.noCreate ? 'فتح' : 'تعديل') +
              '</button>' +
              (pub
                ? '<button type="button" class="lnk" data-act="toggle">' +
                  (it.published ? 'إخفاء' : 'نشر') +
                  '</button>'
                : '') +
              (def.noCreate
                ? ''
                : '<button type="button" class="lnk" data-act="dup">نسخ</button>') +
              '<button type="button" class="lnk lnk--bad" data-act="del">حذف</button></div></article>'
            );
          })
          .join('')
      : '<div class="empty card sketch">' +
        ic('search', 48, 1.8) +
        '<h3 class="t-h3">مفيش حاجة هنا</h3><p class="muted">جرّب تغيّر البحث أو الفلتر' +
        (def.noCreate ? '.' : '، أو ضيف ' + def.singular + ' جديد.') +
        '</p></div>';
  }
  function act(name, a, it) {
    var def = S.collections[name],
      p = '/admin/' + name + '/' + it.id,
      again = function () {
        return api('GET', '/admin/' + name).then(function (x) {
          st.items = x;
          draw(name);
          badges();
        });
      };
    if (a === 'edit') return openEditor(name, it);
    if (a === 'toggle')
      return api('PUT', p, { published: !it.published })
        .then(function () {
          toast(it.published ? 'اتخبّت من الموقع' : 'اتنشرت على الموقع');
          return again();
        })
        .catch(fail);
    if (a === 'dup') {
      var b = {};
      def.fields.forEach(function (f) {
        if (!f.readonly) b[f.k] = it[f.k];
      });
      b[def.titleField] = (b[def.titleField] || '') + ' (نسخة)';
      b.published = false;
      return api('POST', '/admin/' + name, b)
        .then(function () {
          toast('اتعمل نسخة كمسودة');
          return again();
        })
        .catch(fail);
    }
    if (a === 'del' && window.confirm('متأكد إنك عايز تحذف؟ مفيش رجوع.'))
      return api('DELETE', p)
        .then(function () {
          toast('اتحذف');
          return again();
        })
        .catch(fail);
  }

  /* ---------- form builder (from schema) ---------- */
  function fieldHTML(f, v) {
    var id = 'f-' + f.k,
      ro = f.readonly ? ' disabled' : '',
      hint = f.hint ? '<small class="hint">' + esc(f.hint) + '</small>' : '',
      err = '<small class="err" data-err></small>',
      ctl;
    if (f.type === 'bool') {
      var on = v === undefined ? !!f.def : !!v;
      return (
        '<div class="field" data-f="' +
        f.k +
        '"><label class="switch"><input type="checkbox" id="' +
        id +
        '" name="' +
        f.k +
        '"' +
        (on ? ' checked' : '') +
        ro +
        '>' +
        esc(f.label) +
        '</label>' +
        hint +
        '</div>'
      );
    }
    if (f.type === 'select')
      ctl =
        '<select class="input" id="' +
        id +
        '" name="' +
        f.k +
        '"' +
        ro +
        '>' +
        Object.keys(f.options)
          .map(function (k) {
            return (
              '<option value="' +
              k +
              '"' +
              ((v === undefined ? f.def : v) === k ? ' selected' : '') +
              '>' +
              esc(f.options[k]) +
              '</option>'
            );
          })
          .join('') +
        '</select>';
    else if (f.type === 'textarea' || f.type === 'lines')
      ctl =
        '<textarea class="input" id="' +
        id +
        '" name="' +
        f.k +
        '" rows="' +
        (f.type === 'lines' ? 4 : 5) +
        '"' +
        ro +
        '>' +
        esc(Array.isArray(v) ? v.join('\n') : v || '') +
        '</textarea>';
    else {
      var type = f.type === 'date' ? 'date' : f.type === 'number' ? 'number' : 'text';
      ctl =
        '<input class="input" id="' +
        id +
        '" name="' +
        f.k +
        '" type="' +
        type +
        '"' +
        (f.type === 'url' ? ' dir="ltr" inputmode="url" placeholder="https://"' : '') +
        ' value="' +
        esc(v === undefined ? (f.def === undefined ? '' : f.def) : v) +
        '"' +
        ro +
        '>';
    }
    return (
      '<div class="field" data-f="' +
      f.k +
      '"><label for="' +
      id +
      '">' +
      esc(f.label) +
      (f.required ? ' <i>*</i>' : '') +
      '</label>' +
      ctl +
      hint +
      err +
      '</div>'
    );
  }
  function collect(form, fields) {
    var o = {};
    fields.forEach(function (f) {
      if (f.readonly) return;
      var el = form.elements[f.k];
      if (el) o[f.k] = f.type === 'bool' ? el.checked : el.value;
    });
    return o;
  }
  function showErrors(form, e) {
    form.querySelectorAll('[data-err]').forEach(function (n) {
      n.textContent = '';
    });
    var fs = e.fields || {};
    Object.keys(fs).forEach(function (k) {
      var n = form.querySelector('[data-f="' + k + '"] [data-err]');
      if (n) n.textContent = fs[k];
    });
    var first = Object.keys(fs)[0];
    if (first && form.elements[first]) form.elements[first].focus();
  }

  /* ---------- editor drawer ---------- */
  function closeEditor() {
    var d = $('#dr');
    if (d) d.innerHTML = '';
    document.onkeydown = null;
  }
  function openEditor(name, it) {
    var def = S.collections[name],
      isNew = !it,
      vals = it || {},
      dr = $('#dr');
    var link =
      name === 'opportunities' && it
        ? '<a class="lnk" href="/opportunities/' +
          encodeURIComponent(it.id) +
          '" target="_blank" rel="noopener">معاينة ↗</a>'
        : '';
    dr.innerHTML =
      '<div class="scrim" data-close></div><form class="drawer" id="ef" novalidate aria-label="' +
      (isNew ? 'إضافة ' : 'تعديل ') +
      def.singular +
      '"><div class="drawer__head"><h2 class="t-h4">' +
      (isNew ? 'إضافة ' : 'تعديل ') +
      def.singular +
      '</h2><span>' +
      link +
      ' <button type="button" class="lnk" data-close>إغلاق</button></span></div>' +
      def.fields
        .map(function (f) {
          return fieldHTML(f, vals[f.k]);
        })
        .join('') +
      '<div class="drawer__foot"><button class="btn sketch" type="submit">حفظ</button><button type="button" class="btn btn--light sketch" data-close>إلغاء</button></div></form>';
    dr.onclick = function (e) {
      if (e.target.closest('[data-close]')) closeEditor();
    };
    document.onkeydown = function (e) {
      if (e.key === 'Escape') closeEditor();
    };
    var form = $('#ef'),
      first = form.querySelector(
        'input:not([disabled]),select:not([disabled]),textarea:not([disabled])',
      );
    if (first) first.focus();
    form.onsubmit = function (e) {
      e.preventDefault();
      var btn = form.querySelector('[type=submit]');
      btn.disabled = true;
      api(
        isNew ? 'POST' : 'PUT',
        '/admin/' + name + (isNew ? '' : '/' + it.id),
        collect(form, def.fields),
      )
        .then(function () {
          closeEditor();
          toast('اتحفظ');
          return api('GET', '/admin/' + name).then(function (x) {
            st.items = x;
            if (st.view === name) draw(name);
            badges();
          });
        })
        .catch(function (er) {
          btn.disabled = false;
          if (er.status === 422) {
            showErrors(form, er);
            toast('راجع الحقول الحمرا', true);
          } else fail(er);
        });
    };
  }

  /* ---------- YouTube ---------- */
  function viewYouTube() {
    var v = $('#view'),
      fields = S.settings.youtube.fields;
    v.innerHTML = head('فيديو الصفحة الرئيسية') + '<p class="muted">جاري التحميل...</p>';
    api('GET', '/admin/settings')
      .then(function (s) {
        v.innerHTML =
          head('فيديو الصفحة الرئيسية') +
          '<p class="muted" style="margin-bottom:20px">اختار إن الكارت في الرئيسية يعرض دايمًا آخر فيديو نزل على القناة، أو فيديو معين إنت بتحدده. التغيير بيظهر للزوار خلال دقايق.</p><form class="panel sketch" id="yf" novalidate>' +
          fields
            .map(function (f) {
              return fieldHTML(f, s.youtube[f.k]);
            })
            .join('') +
          '<div class="cluster"><button class="btn sketch" type="submit">حفظ</button><button type="button" class="btn btn--light sketch" id="yp">معاينة النتيجة</button></div></form><div id="ypv" class="panel sketch" hidden></div>';
        var f = $('#yf'),
          sync = function () {
            var p = f.elements.mode.value === 'pinned';
            f.querySelector('[data-f="pinned"]').hidden = !p;
            f.querySelector('[data-f="channel"]').hidden = p;
            f.querySelector('[data-f="hideShorts"]').hidden = p;
          };
        f.elements.mode.onchange = sync;
        sync();
        f.onsubmit = function (e) {
          e.preventDefault();
          api('PUT', '/admin/settings', { youtube: collect(f, fields) })
            .then(function () {
              toast('اتحفظ');
            })
            .catch(function (er) {
              if (er.status === 422) showErrors(f, er);
              fail(er);
            });
        };
        $('#yp').onclick = function () {
          var box = $('#ypv');
          box.hidden = false;
          box.innerHTML = '<p class="muted">بنجيب الفيديو من يوتيوب...</p>';
          api('POST', '/admin/youtube/preview', collect(f, fields))
            .then(function (r) {
              box.innerHTML =
                '<h2 class="t-h4">هيظهر كده:</h2><div class="preview">' +
                (r.id
                  ? '<img alt="" src="https://i.ytimg.com/vi/' + esc(r.id) + '/hqdefault.jpg">'
                  : '') +
                '<div><p class="t-h4" style="margin:0 0 6px">' +
                esc(r.title) +
                '</p><p class="muted">' +
                esc(r.channelTitle || '') +
                (r.publishedAt ? ' · ' + esc(fmt(r.publishedAt)) : '') +
                '</p><p class="mt-1"><span class="chip">' +
                (r.mode === 'pinned' ? 'فيديو مثبّت' : 'آخر فيديو') +
                '</span> ' +
                (r.isShort ? '<span class="chip bg-yellow">شورت</span>' : '') +
                '</p></div></div>';
            })
            .catch(function (er) {
              box.innerHTML = '<p class="note note--bad">' + esc(er.message) + '</p>';
            });
        };
      })
      .catch(fail);
  }

  /* ---------- site settings ---------- */
  function viewSettings() {
    var v = $('#view');
    v.innerHTML = head('إعدادات الموقع') + '<p class="muted">جاري التحميل...</p>';
    api('GET', '/admin/settings')
      .then(function (s) {
        v.innerHTML =
          head('إعدادات الموقع') +
          ['links', 'announcement']
            .map(function (g) {
              var d = S.settings[g];
              return (
                '<form class="panel sketch" data-g="' +
                g +
                '" novalidate><h2 class="t-h4">' +
                d.label +
                '</h2><div class="' +
                (g === 'links' ? 'grid grid--2' : '') +
                '">' +
                d.fields
                  .map(function (f) {
                    return fieldHTML(f, s[g][f.k]);
                  })
                  .join('') +
                '</div><button class="btn sketch" type="submit">حفظ ' +
                d.label.split(' (')[0] +
                '</button></form>'
              );
            })
            .join('');
        v.querySelectorAll('form').forEach(function (f) {
          var g = f.dataset.g;
          f.onsubmit = function (e) {
            e.preventDefault();
            var body = {};
            body[g] = collect(f, S.settings[g].fields);
            api('PUT', '/admin/settings', body)
              .then(function () {
                toast('اتحفظ');
              })
              .catch(function (er) {
                if (er.status === 422) showErrors(f, er);
                fail(er);
              });
          };
        });
      })
      .catch(fail);
  }

  /* ---------- AI access (MCP): tokens + permission matrix, approval queue, audit log ---------- */
  var RD = { none: 'لا', published: 'المنشور فقط', all: 'الكل' },
    MD = { deny: 'ممنوع', approval: 'بموافقتي', allow: 'مسموح' },
    SM = { none: 'ممنوع', read: 'قراءة فقط', approval: 'بموافقتي', write: 'تعديل مباشر' };
  var KIND = { create: 'إضافة', update: 'تعديل', delete: 'حذف', settings: 'إعدادات' },
    SGR = ['links', 'announcement', 'youtube'];
  function dt(t) {
    return t
      ? new Date(t).toLocaleString('ar-EG', { dateStyle: 'short', timeStyle: 'short' })
      : '—';
  }
  function sel(name, opts, val, off) {
    return (
      '<select class="input" name="' +
      name +
      '" aria-label="' +
      esc(name) +
      '"' +
      (off ? ' disabled' : '') +
      '>' +
      Object.keys(opts)
        .map(function (k) {
          return (
            '<option value="' +
            k +
            '"' +
            (k === val ? ' selected' : '') +
            '>' +
            opts[k] +
            '</option>'
          );
        })
        .join('') +
      '</select>'
    );
  }
  function permSummary(p) {
    var L = { read: 'قراءة', create: 'إضافة', update: 'تعديل', delete: 'حذف', publish: 'نشر' },
      out = [];
    Object.keys(S.collections).forEach(function (c) {
      var q = (p.collections || {})[c];
      if (!q) return;
      var a = [];
      if (q.read && q.read !== 'none') a.push(L.read + (q.read === 'published' ? ' (منشور)' : ''));
      ['create', 'update', 'delete', 'publish'].forEach(function (k) {
        if (q[k] === 'allow') a.push(L[k]);
        else if (q[k] === 'approval') a.push(L[k] + '*');
      });
      if (a.length)
        out.push(
          '<span class="chip chip--sm">' + S.collections[c].label + ': ' + a.join('، ') + '</span>',
        );
    });
    SGR.forEach(function (g) {
      var m = (p.settings || {})[g];
      if (m && m !== 'none')
        out.push(
          '<span class="chip chip--sm">' +
            S.settings[g].label.split(' (')[0] +
            ': ' +
            SM[m] +
            '</span>',
        );
    });
    return out.join('') || '<span class="muted t-small">من غير أي صلاحية</span>';
  }
  function matrix(p) {
    var rows = Object.keys(S.collections)
      .map(function (c) {
        var d = S.collections[c],
          q = (p.collections || {})[c] || {};
        return (
          '<tr><th scope="row">' +
          d.label +
          '</th><td>' +
          sel('r:' + c, RD, q.read || 'none') +
          '</td><td>' +
          (d.noCreate ? '—' : sel('create:' + c, MD, q.create || 'deny')) +
          '</td><td>' +
          sel('update:' + c, MD, q.update || 'deny') +
          '</td><td>' +
          sel('delete:' + c, MD, q.delete || 'deny') +
          '</td><td>' +
          (hasPub(d) ? sel('publish:' + c, MD, q.publish || 'deny') : '—') +
          '</td></tr>'
        );
      })
      .join('');
    var deny = Object.keys(S.collections)
      .filter(function (c) {
        return !S.collections[c].noCreate;
      })
      .map(function (c) {
        var q = (p.collections || {})[c] || {};
        return (
          '<details class="deny"><summary>حقول ممنوعة على الـ AI في «' +
          S.collections[c].label +
          '»</summary><div class="cluster">' +
          S.collections[c].fields
            .filter(function (f) {
              return !f.readonly && f.k !== 'published';
            })
            .map(function (f) {
              return (
                '<label class="switch"><input type="checkbox" data-deny="' +
                c +
                '" value="' +
                f.k +
                '"' +
                ((q.denyFields || []).indexOf(f.k) > -1 ? ' checked' : '') +
                '>' +
                esc(f.label) +
                '</label>'
              );
            })
            .join('') +
          '</div></details>'
        );
      })
      .join('');
    var sets = SGR.map(function (g) {
      return (
        '<tr><th scope="row">' +
        S.settings[g].label.split(' (')[0] +
        '</th><td colspan="5">' +
        sel('s:' + g, SM, (p.settings || {})[g] || 'none') +
        '</td></tr>'
      );
    }).join('');
    return (
      '<div class="mx"><table class="mx__t"><thead><tr><th>المحتوى</th><th>قراءة</th><th>إضافة</th><th>تعديل</th><th>حذف</th><th>نشر</th></tr></thead><tbody>' +
      rows +
      '</tbody></table></div>' +
      deny +
      '<div class="mx"><table class="mx__t"><thead><tr><th colspan="6">إعدادات الموقع</th></tr></thead><tbody>' +
      sets +
      '</tbody></table></div><label class="switch"><input type="checkbox" name="ypv"' +
      (p.youtubePreview ? ' checked' : '') +
      '>يقدر يعاين فيديو يوتيوب (من غير حفظ)</label>'
    );
  }
  function readPerms(f) {
    var o = { collections: {}, settings: {}, youtubePreview: f.elements.ypv.checked };
    Object.keys(S.collections).forEach(function (c) {
      var g = function (n) {
        var e = f.elements[n + ':' + c];
        return e ? e.value : undefined;
      };
      o.collections[c] = {
        read: g('r'),
        create: g('create'),
        update: g('update'),
        delete: g('delete'),
        publish: g('publish'),
        denyFields: [].slice
          .call(f.querySelectorAll('input[data-deny="' + c + '"]:checked'))
          .map(function (i) {
            return i.value;
          }),
      };
    });
    SGR.forEach(function (g) {
      o.settings[g] = f.elements['s:' + g].value;
    });
    return o;
  }
  function viewAI(tab) {
    tab = tab || st.aiTab || 'tokens';
    st.aiTab = tab;
    var v = $('#view');
    v.innerHTML = head('الذكاء الاصطناعي (MCP)') + '<p class="muted">جاري التحميل...</p>';
    Promise.all([
      api('GET', '/admin/ai/tokens'),
      api('GET', '/admin/ai/proposals'),
      api('GET', '/admin/ai/audit'),
    ])
      .then(function (r) {
        var tk = r[0],
          pr = r[1],
          au = r[2],
          pend = pr.filter(function (p) {
            return p.status === 'pending';
          });
        var tabs = [
          ['tokens', 'التوكنات (' + tk.items.length + ')'],
          ['queue', 'قايمة المراجعة (' + pend.length + ')'],
          ['audit', 'السجل'],
        ];
        v.innerHTML =
          head(
            'الذكاء الاصطناعي (MCP)',
            tab === 'tokens'
              ? '<button type="button" class="btn sketch" id="nt">+ توكن جديد</button>'
              : '',
          ) +
          '<div class="panel sketch"><label class="switch"><input type="checkbox" id="ai-on"' +
          (tk.enabled ? ' checked' : '') +
          '>تشغيل وصول الـ AI (مفتاح الطوارئ)</label><small class="hint">لو مقفول، أي AI بيتقفل في وشه حتى لو معاه توكن صالح.</small>' +
          '<p class="mt-1"><span class="muted">رابط MCP:</span> <code class="t-code" dir="ltr" id="murl">' +
          esc(tk.mcpUrl) +
          '</code> <button type="button" class="lnk" id="cp-url">نسخ</button></p></div>' +
          '<div class="choice" role="tablist" style="margin-bottom:22px">' +
          tabs
            .map(function (t) {
              return (
                '<input type="radio" name="aitab" id="at-' +
                t[0] +
                '" value="' +
                t[0] +
                '"' +
                (t[0] === tab ? ' checked' : '') +
                '><label class="chip" for="at-' +
                t[0] +
                '">' +
                t[1] +
                '</label>'
              );
            })
            .join('') +
          '</div><div id="aib" class="stack-list"></div>';
        $('#ai-on').onchange = function (e) {
          api('PUT', '/admin/settings', { ai: { enabled: e.target.checked } })
            .then(function () {
              toast(e.target.checked ? 'وصول الـ AI اتفتح' : 'وصول الـ AI اتقفل');
            })
            .catch(fail);
        };
        $('#cp-url').onclick = function () {
          copy(tk.mcpUrl);
        };
        v.querySelectorAll('input[name=aitab]').forEach(function (i) {
          i.onchange = function () {
            viewAI(i.value);
          };
        });
        var b = $('#aib');
        if (tab === 'tokens') {
          if ($('#nt'))
            $('#nt').onclick = function () {
              openToken(null, tk.mcpUrl);
            };
          b.innerHTML = tk.items.length
            ? tk.items
                .map(function (t) {
                  var exp = t.expiresAt && t.expiresAt < new Date().toISOString().slice(0, 10),
                    on = t.active && !exp,
                    w =
                      t.usage && t.usage.day === new Date().toISOString().slice(0, 10)
                        ? t.usage.writes
                        : 0;
                  return (
                    '<article class="row sketch" data-id="' +
                    esc(t.id) +
                    '"><div class="row__main"><h3 class="t-h4">' +
                    esc(t.name) +
                    '</h3><div class="cluster"><span class="chip ' +
                    (on ? 'bg-green' : 'bg-pink') +
                    '">' +
                    (exp ? 'منتهي' : t.active ? 'فعّال' : 'موقوف') +
                    '</span><span class="muted t-small" dir="ltr">' +
                    esc(t.prefix) +
                    '…</span><span class="muted t-small">آخر استخدام: ' +
                    dt(t.lastUsedAt) +
                    '</span><span class="muted t-small">كتابة النهارده: ' +
                    w +
                    (t.limits.writesPerDay ? '/' + t.limits.writesPerDay : '') +
                    '</span></div><div class="cluster mt-1" style="--cluster:6px">' +
                    permSummary(t.permissions) +
                    '</div></div>' +
                    '<div class="row__act"><button type="button" class="lnk" data-t="edit">تعديل</button><button type="button" class="lnk" data-t="toggle">' +
                    (t.active ? 'إيقاف' : 'تشغيل') +
                    '</button><button type="button" class="lnk lnk--bad" data-t="del">حذف</button></div></article>'
                  );
                })
                .join('') + '<p class="hint">* = بعد موافقتك.</p>'
            : '<div class="empty card sketch">' +
              ic('bot', 48, 1.8) +
              '<h3 class="t-h3">مفيش توكنات</h3><p class="muted">اعمل توكن لكل AI أو أداة، وحدد له الصلاحيات بالظبط.</p></div>';
          b.onclick = function (e) {
            var x = e.target.closest('[data-t]');
            if (!x) return;
            var t = tk.items.filter(function (z) {
              return z.id === x.closest('.row').dataset.id;
            })[0];
            if (x.dataset.t === 'edit') openToken(t, tk.mcpUrl);
            if (x.dataset.t === 'toggle')
              api('PUT', '/admin/ai/tokens/' + t.id, { name: t.name, active: !t.active })
                .then(function () {
                  toast(t.active ? 'اتوقف' : 'اشتغل');
                  viewAI('tokens');
                })
                .catch(fail);
            if (x.dataset.t === 'del' && window.confirm('حذف التوكن؟ أي AI بيستخدمه هيتقفل فورًا.'))
              api('DELETE', '/admin/ai/tokens/' + t.id)
                .then(function () {
                  toast('اتحذف');
                  viewAI('tokens');
                })
                .catch(fail);
          };
        } else if (tab === 'queue') {
          b.innerHTML = pr.length
            ? pr
                .map(function (p) {
                  var open = p.status === 'pending',
                    pay = p.payload
                      ? Object.keys(p.payload)
                          .map(function (k) {
                            return k + ': ' + JSON.stringify(p.payload[k]);
                          })
                          .join('\n')
                      : '';
                  return (
                    '<article class="row sketch" data-id="' +
                    esc(p.id) +
                    '" style="' +
                    (open ? '' : 'opacity:.65') +
                    '"><div class="row__main"><h3 class="t-h4">' +
                    esc(p.summary || KIND[p.kind]) +
                    '</h3><div class="cluster"><span class="chip bg-yellow">' +
                    (KIND[p.kind] || p.kind) +
                    '</span><span class="muted t-small">من: ' +
                    esc(p.tokenName) +
                    '</span><span class="muted t-small">' +
                    dt(p.createdAt) +
                    '</span>' +
                    (open
                      ? ''
                      : '<span class="chip">' +
                        ({ approved: 'اتوافق', rejected: 'اترفض', failed: 'فشل' }[p.status] ||
                          p.status) +
                        '</span>') +
                    '</div>' +
                    (pay
                      ? '<details class="deny"><summary>التفاصيل</summary><pre class="code" dir="auto">' +
                        esc(pay) +
                        '</pre></details>'
                      : '') +
                    '</div>' +
                    (open
                      ? '<div class="row__act"><button type="button" class="btn sketch btn--sm" data-p="approve">موافقة</button><button type="button" class="btn btn--light sketch btn--sm" data-p="reject">رفض</button></div>'
                      : '') +
                    '</article>'
                  );
                })
                .join('')
            : '<div class="empty card sketch">' +
              ic('check', 48, 1.8) +
              '<h3 class="t-h3">مفيش حاجة مستنية</h3><p class="muted">أي تعديل محتاج موافقتك هيظهر هنا.</p></div>';
          b.onclick = function (e) {
            var x = e.target.closest('[data-p]');
            if (!x) return;
            x.disabled = true;
            api('POST', '/admin/ai/proposals/' + x.closest('.row').dataset.id + '/' + x.dataset.p)
              .then(function (r2) {
                toast(
                  r2.status === 'approved'
                    ? 'اتنفذ'
                    : r2.status === 'failed'
                      ? 'فشل: ' + r2.error
                      : 'اترفض',
                  r2.status === 'failed',
                );
                viewAI('queue');
                badges();
              })
              .catch(fail);
          };
        } else {
          b.innerHTML = au.length
            ? au
                .map(function (a) {
                  return (
                    '<article class="row sketch"><div class="row__main"><div class="cluster"><span class="chip ' +
                    ({ ok: 'bg-green', pending: 'bg-yellow', denied: 'bg-pink', error: 'bg-pink' }[
                      a.status
                    ] || '') +
                    '">' +
                    ({ ok: 'اتنفذ', pending: 'منتظر', denied: 'ممنوع', error: 'خطأ' }[a.status] ||
                      a.status) +
                    '</span><b class="t-code" dir="ltr">' +
                    esc(a.tool) +
                    '</b><span class="muted t-small">' +
                    esc(a.token) +
                    '</span><span class="muted t-small">' +
                    dt(a.t) +
                    '</span></div>' +
                    (a.detail
                      ? '<p class="muted t-small" dir="auto">' + esc(a.detail) + '</p>'
                      : '') +
                    '</div></article>'
                  );
                })
                .join('')
            : '<div class="empty card sketch"><h3 class="t-h3">السجل فاضي</h3></div>';
        }
      })
      .catch(fail);
  }
  function copy(t) {
    (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(
      function () {
        toast('اتنسخ');
      },
      function () {
        toast('انسخه يدويًا', true);
      },
    );
  }
  function openToken(t, url) {
    var isNew = !t,
      p = t ? t.permissions : PRESETS.drafts(),
      dr = $('#dr'),
      lim = t ? t.limits : { perMinute: 30, writesPerDay: 50 };
    dr.innerHTML =
      '<div class="scrim" data-close></div><form class="drawer" id="tf" novalidate aria-label="توكن"><div class="drawer__head"><h2 class="t-h4">' +
      (isNew ? 'توكن جديد' : 'تعديل التوكن') +
      '</h2><button type="button" class="lnk" data-close>إغلاق</button></div>' +
      '<div class="field" data-f="name"><label for="tn">الاسم (عشان تعرفه) <i>*</i></label><input class="input" id="tn" name="name" maxlength="60" value="' +
      esc(t ? t.name : '') +
      '" placeholder="مثلًا: مساعد الفرص"><small class="err" data-err></small></div>' +
      '<div class="grid grid--3" style="--gap:12px"><div class="field" data-f="expiresAt"><label for="te">ينتهي في</label><input class="input" id="te" type="date" name="expiresAt" value="' +
      esc(t ? t.expiresAt : '') +
      '"><small class="err" data-err></small></div><div class="field"><label for="tm">طلب/دقيقة</label><input class="input" id="tm" type="number" min="1" max="600" name="pm" value="' +
      lim.perMinute +
      '"></div><div class="field"><label for="tw">كتابة/يوم</label><input class="input" id="tw" type="number" min="0" max="5000" name="wd" value="' +
      lim.writesPerDay +
      '"></div></div>' +
      '<div class="field"><span class="label">قوالب جاهزة</span><div class="cluster" id="pre">' +
      [
        ['drafts', 'مسودات بس (مُوصى بيه)'],
        ['approval', 'كل حاجة بعد موافقتي'],
        ['readonly', 'قراءة بس'],
        ['full', 'تحكم كامل في الفرص'],
      ]
        .map(function (x) {
          return '<button type="button" class="chip" data-pre="' + x[0] + '">' + x[1] + '</button>';
        })
        .join('') +
      '</div><small class="hint">«بعد موافقتي» = التعديل بيستنى في قايمة المراجعة لحد ما توافق. «نشر: ممنوع» = أي حاجة بيضيفها بتفضل مسودة.</small></div>' +
      '<div id="mxw">' +
      matrix(p) +
      '</div><div class="drawer__foot"><button class="btn sketch" type="submit">' +
      (isNew ? 'إنشاء التوكن' : 'حفظ') +
      '</button><button type="button" class="btn btn--light sketch" data-close>إلغاء</button></div></form>';
    dr.onclick = function (e) {
      if (e.target.closest('[data-close]')) closeEditor();
      var b = e.target.closest('[data-pre]');
      if (b) {
        $('#mxw').innerHTML = matrix(PRESETS[b.dataset.pre]());
      }
    };
    document.onkeydown = function (e) {
      if (e.key === 'Escape') closeEditor();
    };
    var f = $('#tf');
    $('#tn').focus();
    f.onsubmit = function (e) {
      e.preventDefault();
      var btn = f.querySelector('[type=submit]');
      btn.disabled = true;
      var body = {
        name: f.elements.name.value,
        expiresAt: f.elements.expiresAt.value,
        limits: { perMinute: f.elements.pm.value, writesPerDay: f.elements.wd.value },
        permissions: readPerms(f),
      };
      api(isNew ? 'POST' : 'PUT', '/admin/ai/tokens' + (isNew ? '' : '/' + t.id), body)
        .then(function (r) {
          if (isNew) showToken(r, url);
          else {
            closeEditor();
            toast('اتحفظ');
            viewAI('tokens');
          }
        })
        .catch(function (er) {
          btn.disabled = false;
          if (er.status === 422) showErrors(f, er);
          else fail(er);
        });
    };
  }
  function showToken(r, url) {
    var dr = $('#dr'),
      cc =
        'claude mcp add --transport http khawarizm-hub ' +
        url +
        ' --header "Authorization: Bearer ' +
        r.token +
        '"';
    var js =
      '{\n  "mcpServers": {\n    "khawarizm-hub": {\n      "command": "npx",\n      "args": ["-y", "mcp-remote", "' +
      url +
      '", "--header", "Authorization: Bearer ' +
      r.token +
      '"]\n    }\n  }\n}';
    dr.innerHTML =
      '<div class="scrim"></div><div class="drawer" role="dialog" aria-label="التوكن"><div class="drawer__head"><h2 class="t-h4">التوكن اتعمل</h2></div><p class="note note--bad"><b>ده المرة الوحيدة اللي هتشوف فيها التوكن.</b> انسخه وخزنه في مكان آمن. لو ضاع، اعمل واحد جديد.</p>' +
      '<div class="field"><span class="label">التوكن</span><code class="t-code code" dir="ltr" id="tokv">' +
      esc(r.token) +
      '</code><button type="button" class="btn sketch btn--sm mt-1" id="ctk">نسخ التوكن</button></div>' +
      '<details class="deny" open><summary>إزاي أوصله؟</summary><p class="hint">الرابط: <code dir="ltr">' +
      esc(url) +
      '</code> — الهيدر: <code dir="ltr">Authorization: Bearer &lt;التوكن&gt;</code>. راجع توثيق الأداة بتاعتك.</p><span class="label t-small">Claude Code</span><pre class="code" dir="ltr">' +
      esc(cc) +
      '</pre><span class="label t-small">أدوات بتقرا ملف إعدادات (Claude Desktop عن طريق mcp-remote، Cursor...)</span><pre class="code" dir="ltr">' +
      esc(js) +
      '</pre></details>' +
      '<div class="drawer__foot"><button type="button" class="btn sketch" id="dn">تمام، خزنته</button></div></div>';
    $('#ctk').onclick = function () {
      copy(r.token);
    };
    $('#dn').onclick = function () {
      closeEditor();
      viewAI('tokens');
    };
  }

  /* ---------- boot ---------- */
  fetch('/api/auth/session', { credentials: 'same-origin' })
    .then(function (r) {
      if (!r.ok || (r.headers.get('content-type') || '').indexOf('json') < 0) throw 0;
      return r.json();
    })
    .then(function (s) {
      if (!s.configured)
        return loginView(
          'الأدمن مش متظبط: ضيف ADMIN_USERNAME و ADMIN_PASSWORD و SESSION_SECRET في إعدادات البيئة (.env).',
        );
      if (s.authenticated) {
        shell();
        go('overview');
      } else loginView();
    })
    .catch(function () {
      st.demo = true;
      loginView();
    });
})();
