'use client';

import type { CreatedToken } from '../../api/api-types';
import { useAdmin } from '../../use-admin';
import { copyToClipboard } from '../../lib/copy-to-clipboard';

/** Shown once after a token is created: the only time its secret is visible. */
export function TokenSecretDialog({
  created,
  mcpUrl,
  onDone,
}: {
  created: CreatedToken;
  mcpUrl: string;
  onDone: () => void;
}) {
  const { toast } = useAdmin();
  const claudeCode = `claude mcp add --transport http khawarizm-hub ${mcpUrl} --header "Authorization: Bearer ${created.token}"`;
  const configFile = `{\n  "mcpServers": {\n    "khawarizm-hub": {\n      "command": "npx",\n      "args": ["-y", "mcp-remote", "${mcpUrl}", "--header", "Authorization: Bearer ${created.token}"]\n    }\n  }\n}`;

  return (
    <>
      <div className="scrim" />
      <div className="drawer" role="dialog" aria-label="التوكن">
        <div className="drawer__head">
          <h2 className="t-h4">التوكن اتعمل</h2>
        </div>
        <p className="note note--bad">
          <b>ده المرة الوحيدة اللي هتشوف فيها التوكن.</b> انسخه وخزنه في مكان آمن. لو ضاع، اعمل واحد
          جديد.
        </p>
        <div className="field">
          <span className="label">التوكن</span>
          <code className="t-code code" dir="ltr" id="tokv">
            {created.token}
          </code>
          <button
            type="button"
            className="btn sketch btn--sm mt-1"
            id="ctk"
            onClick={() => copyToClipboard(created.token, toast)}
          >
            نسخ التوكن
          </button>
        </div>
        <details className="deny" open>
          <summary>إزاي أوصله؟</summary>
          <p className="hint">
            الرابط: <code dir="ltr">{mcpUrl}</code> — الهيدر:{' '}
            <code dir="ltr">Authorization: Bearer &lt;التوكن&gt;</code>. راجع توثيق الأداة بتاعتك.
          </p>
          <span className="label t-small">Claude Code</span>
          <pre className="code" dir="ltr">
            {claudeCode}
          </pre>
          <span className="label t-small">
            أدوات بتقرا ملف إعدادات (Claude Desktop عن طريق mcp-remote، Cursor...)
          </span>
          <pre className="code" dir="ltr">
            {configFile}
          </pre>
        </details>
        <div className="drawer__foot">
          <button type="button" className="btn sketch" id="dn" onClick={onDone}>
            تمام، خزنته
          </button>
        </div>
      </div>
    </>
  );
}
