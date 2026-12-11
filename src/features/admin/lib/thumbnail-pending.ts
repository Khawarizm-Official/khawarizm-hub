'use client';

interface PendingThumbnail {
  blob: Blob;
  /** The key currently stored on the record, used only for editor state. */
  previousKey: string;
  /** Set after a successful upload, so a retry never uploads the same image twice. */
  uploadedKey?: string;
}

export type ThumbnailUploadPhase = 'uploading' | 'processing' | 'complete' | 'error';

export interface ThumbnailUploadProgress {
  percent: number;
  sessionId: string;
  phase: ThumbnailUploadPhase;
  storage?: string;
}

export type ThumbnailUploadProgressHandler = (progress: ThumbnailUploadProgress) => void;

const pending = new Map<string, PendingThumbnail>();

export class ThumbnailUploadError extends Error {
  readonly field: string;

  constructor(field: string, message: string) {
    super(message);
    this.field = field;
  }
}

/** Keeps a cropped image in the browser until the opportunity form is saved. */
export function registerPendingThumbnail(token: string, blob: Blob, previousKey = ''): void {
  pending.set(token, { blob, previousKey });
}

export function discardPendingThumbnail(token: string): void {
  pending.delete(token);
}

export function pendingThumbnailPreviousKey(token: string): string {
  return pending.get(token)?.previousKey || '';
}

async function upload(
  field: string,
  item: PendingThumbnail,
  sessionId: string,
  onProgress?: ThumbnailUploadProgressHandler,
): Promise<string> {
  if (item.uploadedKey) return item.uploadedKey;
  const form = new FormData();
  form.append('file', item.blob, 'opportunity-thumbnail.webp');

  return new Promise<string>((resolve, reject) => {
    const request = new XMLHttpRequest();
    request.open('POST', '/api/admin/media/opportunity-thumbnails');
    request.withCredentials = true;
    request.setRequestHeader('X-Hub-Admin', '1');
    request.setRequestHeader('X-Thumbnail-Upload-Session', sessionId);
    request.timeout = 60_000;

    request.upload.onprogress = (event) => {
      if (!event.lengthComputable) return;
      const percent = Math.min(99, Math.round((event.loaded / event.total) * 100));
      onProgress?.({ percent, sessionId, phase: 'uploading' });
    };
    request.upload.onload = () => {
      onProgress?.({ percent: 100, sessionId, phase: 'processing' });
    };
    request.onload = () => {
      let result: {
        key?: string;
        message?: string;
        storage?: string;
        uploadSession?: string;
      } = {};
      try {
        result = JSON.parse(request.responseText) as typeof result;
      } catch {
        // The generic error below is more useful than a JSON parse exception.
      }
      if (request.status >= 200 && request.status < 300 && result.key) {
        onProgress?.({
          percent: 100,
          sessionId: result.uploadSession || sessionId,
          phase: 'complete',
          storage: result.storage,
        });
        resolve(result.key);
        return;
      }
      onProgress?.({ percent: 100, sessionId, phase: 'error' });
      reject(
        new ThumbnailUploadError(
          field,
          result.message || 'تعذر رفع الصورة. اتأكد إن الاتصال شغال وحاول تاني.',
        ),
      );
    };
    request.onerror = () => {
      onProgress?.({ percent: 100, sessionId, phase: 'error' });
      reject(
        new ThumbnailUploadError(field, 'انقطع الاتصال أثناء رفع الصورة. اتأكد إن الشبكة شغالة.'),
      );
    };
    request.ontimeout = () => {
      onProgress?.({ percent: 100, sessionId, phase: 'error' });
      reject(new ThumbnailUploadError(field, 'انتهت مهلة رفع الصورة. حاول تاني.'));
    };
    request.onabort = () => {
      onProgress?.({ percent: 100, sessionId, phase: 'error' });
      reject(new ThumbnailUploadError(field, 'تم إلغاء رفع الصورة.'));
    };
    request.send(form);
  });
}

/** Uploads every locally prepared thumbnail and replaces its temporary form value with the key. */
export async function resolvePendingThumbnailValues(
  values: Record<string, unknown>,
  onProgress?: ThumbnailUploadProgressHandler,
): Promise<Record<string, unknown>> {
  const resolved = { ...values };
  for (const [field, raw] of Object.entries(resolved)) {
    if (typeof raw !== 'string') continue;
    if (raw.startsWith('unprepared:')) {
      const thumbnailField = raw.slice('unprepared:'.length).split(':')[0] || field;
      throw new ThumbnailUploadError(
        thumbnailField,
        'اضغط «قص وتحسين» على الصورة الجديدة قبل الحفظ.',
      );
    }
    if (!raw.startsWith('pending:')) continue;
    const token = raw.slice('pending:'.length);
    const item = pending.get(token);
    if (!item) {
      throw new ThumbnailUploadError(field, 'الصورة المختارة اتفقدت. اخترها تاني.');
    }
    const key = await upload(field, item, token, onProgress);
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
