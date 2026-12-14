'use client';

import type { ImageAspect } from '@/shared/lib/thumbnails';

interface PendingThumbnail {
  blob: Blob;
  /** The key currently stored on the record, used only for editor state. */
  previousKey: string;
  /** The output aspect carried to the upload route. */
  aspect: ImageAspect;
  /** Set after a successful upload, so a retry never uploads the same image twice. */
  uploadedKey?: string;
}

export type ThumbnailUploadPhase = 'uploading' | 'processing' | 'complete' | 'error';

export interface ThumbnailUploadProgress {
  percent: number;
  sessionId: string;
  phase: ThumbnailUploadPhase;
  storage?: string;
  /** Position in a multi-image save, when more than one image is pending. */
  imageIndex?: number;
  imageCount?: number;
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
export function registerPendingThumbnail(
  token: string,
  blob: Blob,
  previousKey = '',
  aspect: ImageAspect = '16:9',
): void {
  pending.set(token, { blob, previousKey, aspect });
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
  form.append('aspect', item.aspect);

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

function countPendingImages(raw: unknown): number {
  if (typeof raw === 'string') return raw.startsWith('pending:') ? 1 : 0;
  if (Array.isArray(raw)) return raw.reduce((total, entry) => total + countPendingImages(entry), 0);
  return 0;
}

/** Checks every local image before the first upload, so one missing crop cannot leave a partial upload. */
function assertResolvableImageValue(field: string, raw: unknown): void {
  if (typeof raw === 'string') {
    if (raw.startsWith('unprepared:')) {
      const imageField = raw.slice('unprepared:'.length).split(':')[0] || field;
      throw new ThumbnailUploadError(imageField, 'اضغط «قص وتحسين» على الصورة الجديدة قبل الحفظ.');
    }
    if (raw.startsWith('pending:') && !pending.has(raw.slice('pending:'.length))) {
      throw new ThumbnailUploadError(field, 'الصورة المختارة اتفقدت. اخترها تاني.');
    }
    return;
  }
  if (Array.isArray(raw)) raw.forEach((entry) => assertResolvableImageValue(field, entry));
}

interface ResolveContext {
  imageCount: number;
  completed: number;
  onProgress?: ThumbnailUploadProgressHandler;
}

async function resolveImageValue(
  field: string,
  raw: unknown,
  context: ResolveContext,
): Promise<unknown> {
  if (typeof raw === 'string') {
    if (!raw.startsWith('pending:')) return raw;
    const token = raw.slice('pending:'.length);
    const item = pending.get(token);
    if (!item) throw new ThumbnailUploadError(field, 'الصورة المختارة اتفقدت. اخترها تاني.');

    const imageIndex = context.completed + 1;
    const key = await upload(field, item, token, (progress) => {
      const overallPercent = Math.min(
        100,
        Math.round(((imageIndex - 1 + progress.percent / 100) / context.imageCount) * 100),
      );
      const isLast = imageIndex === context.imageCount;
      context.onProgress?.({
        ...progress,
        percent: overallPercent,
        phase: progress.phase === 'complete' && !isLast ? 'processing' : progress.phase,
        imageIndex,
        imageCount: context.imageCount,
      });
    });
    item.uploadedKey = key;
    context.completed += 1;
    return key;
  }
  if (Array.isArray(raw)) {
    const resolved: unknown[] = [];
    for (const entry of raw) resolved.push(await resolveImageValue(field, entry, context));
    return resolved;
  }
  return raw;
}

/** Uploads locally prepared images one by one and replaces their temporary values with storage keys. */
export async function resolvePendingThumbnailValues(
  values: Record<string, unknown>,
  onProgress?: ThumbnailUploadProgressHandler,
): Promise<Record<string, unknown>> {
  Object.entries(values).forEach(([field, raw]) => assertResolvableImageValue(field, raw));

  const context: ResolveContext = {
    imageCount: Object.values(values).reduce<number>(
      (total, raw) => total + countPendingImages(raw),
      0,
    ),
    completed: 0,
    onProgress,
  };
  const resolved: Record<string, unknown> = {};
  for (const [field, raw] of Object.entries(values)) {
    resolved[field] = await resolveImageValue(field, raw, context);
  }
  return resolved;
}

function clearPendingValue(raw: unknown): void {
  if (typeof raw === 'string' && raw.startsWith('pending:')) {
    pending.delete(raw.slice('pending:'.length));
    return;
  }
  if (Array.isArray(raw)) raw.forEach(clearPendingValue);
}

/** Removes temporary browser state after the opportunity itself was saved successfully. */
export function clearPendingThumbnailValues(values: Record<string, unknown>): void {
  Object.values(values).forEach(clearPendingValue);
}
