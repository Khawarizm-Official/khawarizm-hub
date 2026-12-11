'use client';

interface PendingThumbnail {
  blob: Blob;
  /** The key currently stored on the record, used only for editor state. */
  previousKey: string;
  /** Set after a successful upload, so a retry never uploads the same image twice. */
  uploadedKey?: string;
}

const pending = new Map<string, PendingThumbnail>();

export class ThumbnailUploadError extends Error {
  readonly field: string;

  constructor(field: string, message: string) {
    super(message);
    this.field = field;
  }
}

/** Keeps a cropped image in the browser until the opportunity form is saved. */
export function registerPendingThumbnail(
  token: string,
  blob: Blob,
  previousKey = '',
): void {
  pending.set(token, { blob, previousKey });
}

export function discardPendingThumbnail(token: string): void {
  pending.delete(token);
}

export function pendingThumbnailPreviousKey(token: string): string {
  return pending.get(token)?.previousKey || '';
}

async function upload(field: string, item: PendingThumbnail): Promise<string> {
  if (item.uploadedKey) return item.uploadedKey;
  const form = new FormData();
  form.append('file', item.blob, 'opportunity-thumbnail.webp');
  const response = await fetch('/api/admin/media/opportunity-thumbnails', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'X-Hub-Admin': '1' },
    body: form,
  });
  const result = (await response.json().catch(() => ({}))) as {
    key?: string;
    message?: string;
  };
  if (!response.ok || !result.key) {
    throw new ThumbnailUploadError(
      field,
      result.message || 'تعذر رفع الصورة. اتأكد إن الاتصال شغال وحاول تاني.',
    );
  }
  return result.key;
}

/** Uploads every locally prepared thumbnail and replaces its temporary form value with the key. */
export async function resolvePendingThumbnailValues(
  values: Record<string, unknown>,
): Promise<Record<string, unknown>> {
  const resolved = { ...values };
  for (const [field, raw] of Object.entries(resolved)) {
    if (typeof raw !== 'string' || !raw.startsWith('pending:')) continue;
    const token = raw.slice('pending:'.length);
    const item = pending.get(token);
    if (!item) {
      throw new ThumbnailUploadError(field, 'الصورة المختارة اتفقدت. اخترها تاني.');
    }
    const key = await upload(field, item);
    item.uploadedKey = key;
    resolved[field] = key;
  }
  return resolved;
}

/** Removes temporary browser state after the opportunity itself was saved successfully. */
export function clearPendingThumbnailValues(values: Record<string, unknown>): void {
  for (const raw of Object.values(values)) {
    if (typeof raw === 'string' && raw.startsWith('pending:')) {
      pending.delete(raw.slice('pending:'.length));
    }
  }
}
