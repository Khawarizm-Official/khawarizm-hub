import type { Metadata } from 'next';
import Link from 'next/link';
import { cookies } from 'next/headers';
import {
  AUTHORIZE_FIELDS,
  OAuthError,
  parseAuthorizeRequest,
  type AuthorizeRequest,
} from '@/server/oauth';
import { COOKIE_NAME, getAuthConfig, getSessionFromToken } from '@/server/auth/session';
import { OAUTH_PRESETS } from '@/shared/ai/permission-presets';
import { Icon } from '@/shared/ui/Icon';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'ربط تطبيق بالـ MCP',
  robots: { index: false, follow: false },
};

type SearchParams = Record<string, string | string[] | undefined>;

const AUTH_ERRORS: Record<string, string> = {
  invalid_credentials: 'اليوزرنيم أو الباسورد غلط.',
  not_configured: 'الأدمن مش متظبط على السيرفر.',
};

function ErrorCard({ title, message }: { title: string; message: string }) {
  return (
    <main className="login oauth">
      <div className="login__card sketch oauth__card">
        <span className="icon-tile sketch fill-pink oauth__icon">
          <Icon name="warn" size={28} />
        </span>
        <h1 className="t-h4">{title}</h1>
        <p className="muted mt-1">{message}</p>
        <Link className="btn sketch btn--block mt-2" href="/admin">
          رجوع للوحة التحكم
        </Link>
      </div>
    </main>
  );
}

function HiddenOAuthFields({ params }: { params: URLSearchParams }) {
  return (
    <>
      {AUTHORIZE_FIELDS.map((field) => (
        <input key={field} type="hidden" name={field} value={params.get(field) || ''} />
      ))}
    </>
  );
}

function ClientSummary({ auth }: { auth: AuthorizeRequest }) {
  const target = (() => {
    try {
      const url = new URL(auth.redirectUri);
      return url.host || url.protocol.replace(':', '');
    } catch {
      return auth.redirectUri;
    }
  })();
  return (
    <dl className="oauth__meta">
      <div>
        <dt>التطبيق</dt>
        <dd>{auth.client.name}</dd>
      </div>
      <div>
        <dt>هيرجع لـ</dt>
        <dd dir="ltr">{target}</dd>
      </div>
      <div>
        <dt>الصلاحية المطلوبة</dt>
        <dd>
          <span className="chip chip--sm bg-blue" dir="ltr">
            {auth.scope}
          </span>
        </dd>
      </div>
    </dl>
  );
}

export default async function OAuthAuthorizePage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const query = await searchParams;
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (typeof value === 'string') params.set(key, value);
  }

  let auth: AuthorizeRequest;
  try {
    auth = parseAuthorizeRequest(params);
  } catch (error) {
    const message =
      error instanceof OAuthError
        ? error.message
        : 'الطلب ناقص أو مش صالح. جرّب تعيد الربط من التطبيق تاني.';
    return <ErrorCard title="طلب ربط غير صالح" message={message} />;
  }

  let configured = true;
  try {
    getAuthConfig();
  } catch {
    configured = false;
  }

  const cookieStore = await cookies();
  const session = getSessionFromToken(cookieStore.get(COOKIE_NAME)?.value);
  const authError = AUTH_ERRORS[params.get('auth_error') || ''];

  return (
    <main className="login oauth">
      <div className="login__card sketch oauth__card">
        <span className="icon-tile sketch fill-yellow oauth__icon">
          <Icon name="bot" size={30} />
        </span>
        <p className="t-label oauth__eyebrow">ربط تطبيق ذكاء اصطناعي</p>
        <h1 className="t-h3 oauth__title">{auth.client.name}</h1>
        <p className="muted">
          التطبيق عايز يوصل لخادم <b>MCP</b> بتاع مجتمع خوارزم. الوصول محتاج حساب الأدمن، والتوكن
          اللي هيتعمل تقدر توقفه أو تحذفه من لوحة التحكم في أي وقت.
        </p>

        <ClientSummary auth={auth} />

        {!configured ? (
          <p className="note note--bad">
            الأدمن مش متظبط على السيرفر: ضيف <code className="t-code">ADMIN_USERNAME</code> و{' '}
            <code className="t-code">ADMIN_PASSWORD</code> و{' '}
            <code className="t-code">SESSION_SECRET</code> الأول.
          </p>
        ) : session ? (
          <>
            <p className="oauth__who">
              <span className="dot" aria-hidden="true" /> داخل كأدمن: <b>{session.u}</b>
            </p>
            <form method="post" action="/api/oauth/authorize" className="oauth__form">
              <HiddenOAuthFields params={params} />
              <div className="field">
                <label htmlFor="oauth-preset">صلاحيات التوكن</label>
                <select id="oauth-preset" name="preset" className="input" defaultValue="drafts">
                  {OAUTH_PRESETS.map(([value, label]) => (
                    <option value={value} key={value}>
                      {label}
                    </option>
                  ))}
                </select>
                <small className="hint">
                  «مسودات بس» آمن ومُوصى بيه: الـ AI يضيف ويعدّل، وكل حاجة تفضل مسودة لحد ما تنشرها
                  بنفسك.
                </small>
              </div>
              <div className="field">
                <label htmlFor="oauth-days">التوكن شغال لمدة</label>
                <select id="oauth-days" name="expires_days" className="input" defaultValue="30">
                  <option value="7">7 أيام</option>
                  <option value="30">30 يوم</option>
                  <option value="90">90 يوم</option>
                </select>
              </div>
              <div className="oauth__actions">
                <button className="btn sketch" type="submit" name="consent" value="allow">
                  السماح والربط
                </button>
                <button className="btn btn--light sketch" type="submit" name="consent" value="deny">
                  إلغاء
                </button>
              </div>
            </form>
          </>
        ) : (
          <>
            {authError ? (
              <p className="note note--bad" role="alert">
                {authError}
              </p>
            ) : null}
            <p className="oauth__who">
              <Icon name="warn" size={18} /> لازم تدخل بحساب الأدمن اللي بتستخدمه في{' '}
              <code className="t-code">/admin</code>.
            </p>
            <form method="post" action="/api/oauth/authorize" className="oauth__form">
              <HiddenOAuthFields params={params} />
              <div className="field">
                <label htmlFor="oauth-user">اليوزرنيم</label>
                <input
                  id="oauth-user"
                  name="username"
                  className="input"
                  autoComplete="username"
                  required
                  autoFocus
                />
              </div>
              <div className="field">
                <label htmlFor="oauth-pass">الباسورد</label>
                <input
                  id="oauth-pass"
                  name="password"
                  className="input"
                  type="password"
                  autoComplete="current-password"
                  required
                />
              </div>
              <div className="oauth__actions">
                <button className="btn sketch" type="submit">
                  دخول ومراجعة الطلب
                </button>
                <Link className="btn btn--light sketch" href="/admin">
                  إلغاء
                </Link>
              </div>
            </form>
          </>
        )}
      </div>
    </main>
  );
}
