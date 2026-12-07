/* The OAuth endpoint normally redirects; this is the fallback for a request that cannot be
   redirected safely (for example an unknown client with an unverified redirect URI). */

const escapeHtml = (value: string): string =>
  value.replace(
    /[&<>"']/g,
    (character) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character] ||
      character,
  );

export function oauthHtmlError(status: number, title: string, message: string): Response {
  const body = `<!doctype html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<meta name="robots" content="noindex, nofollow" />
<title>${escapeHtml(title)}</title>
<style>
  :root { color-scheme: light; }
  body { margin: 0; min-height: 100vh; display: grid; place-items: center; padding: 24px;
    background: #fbf6ea; color: #0b1f44;
    background-image: radial-gradient(#e3d9bf 1.2px, transparent 1.2px); background-size: 22px 22px;
    font: 400 16px/30px Almarai, system-ui, sans-serif; }
  main { width: min(460px, 100%); padding: 30px; background: #fff; border: 2.5px solid #0b1f44;
    border-radius: 18px 14px 20px 12px/14px 20px 12px 18px; box-shadow: -5px 5px 0 #0b1f44; }
  h1 { margin: 0 0 10px; font: 800 28px/40px Cairo, system-ui, sans-serif; }
  p { margin: 0 0 16px; color: #4a5878; }
  a { color: #1971c2; font-weight: 700; }
</style>
</head>
<body>
<main>
  <h1>${escapeHtml(title)}</h1>
  <p>${escapeHtml(message)}</p>
  <a href="/admin">افتح لوحة التحكم</a>
</main>
</body>
</html>`;
  return new Response(body, {
    status,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Robots-Tag': 'noindex, nofollow',
    },
  });
}
