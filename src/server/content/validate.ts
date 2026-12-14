import { fail } from '@/server/api/http';
import type { FieldDefinition } from '@/shared/schema';
import { isSquareKey, isThumbnailKey } from '@/shared/lib/thumbnails';

/* Server-side validation and sanitizing driven by the schema. Unknown keys are dropped. */

const URL_PATTERN = /^(https?:\/\/\S+|mailto:\S+|\/\S*|#\S*)?$/;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const MAX_URL_LENGTH = 600;
const DEFAULT_TEXT_MAX = 200;
const DEFAULT_NUMBER_MAX = 9999;
const DEFAULT_LINES_MAX_ITEMS = 12;
const DEFAULT_IMAGES_MAX_ITEMS = 6;
const DEFAULT_LINE_MAX = 240;

/** A problem with one field's value; the message is shown next to that field. */
class FieldError extends Error {}

const asText = (value: unknown) => String(value ?? '').trim();

function cleanValue(field: FieldDefinition, value: unknown): unknown {
  switch (field.type) {
    case 'bool':
      return value === true || value === 'true' || value === 'on' || value === 1;
    case 'number': {
      const parsed = parseInt(String(value), 10);
      if (value === '' || value == null || Number.isNaN(parsed)) {
        return Number(field.defaultValue) || 0;
      }
      return Math.max(field.min || 0, Math.min(field.max || DEFAULT_NUMBER_MAX, parsed));
    }
    case 'select':
      if (!Object.prototype.hasOwnProperty.call(field.options || {}, String(value))) {
        throw new FieldError('قيمة غير صالحة');
      }
      return value;
    case 'lines': {
      const raw = Array.isArray(value) ? value : String(value ?? '').split(/\r?\n/);
      const lines = raw
        .map((line) => String(line).trim())
        .filter(Boolean)
        .slice(0, field.maxItems || DEFAULT_LINES_MAX_ITEMS);
      if (lines.some((line) => line.length > (field.max || DEFAULT_LINE_MAX))) {
        throw new FieldError('سطر طويل جدًا');
      }
      return lines;
    }
    case 'url': {
      const url = asText(value);
      if (url.length > MAX_URL_LENGTH || !URL_PATTERN.test(url)) {
        throw new FieldError('رابط غير صالح (لازم يبدأ بـ https://)');
      }
      return url;
    }
    case 'image': {
      const key = asText(value);
      if (!key) return '';
      if (key.startsWith('pending:')) {
        throw new FieldError('الصورة لسه متحفظتش. دوس حفظ بعد القص.');
      }
      if (!isThumbnailKey(key)) throw new FieldError('مفتاح صورة غير صالح');
      if (isSquareKey(key)) throw new FieldError('صورة الكارت لازم تكون 16:9');
      return key;
    }
    case 'images': {
      if (!Array.isArray(value)) throw new FieldError('قائمة الصور غير صالحة');
      const keys = value.map((entry) => String(entry).trim()).filter(Boolean);
      if (keys.some((key) => key.startsWith('pending:'))) {
        throw new FieldError('في صور لسه متحفظتش. دوس حفظ بعد القص.');
      }
      if (keys.some((key) => key.startsWith('unprepared:'))) {
        throw new FieldError('في صور لسه متحضّرة. دوس «قص وتحسين» قبل الحفظ.');
      }
      if (keys.some((key) => !isThumbnailKey(key))) {
        throw new FieldError('في مفتاح صورة غير صالح');
      }
      const unique = [...new Set(keys)];
      const maxItems = field.maxItems || DEFAULT_IMAGES_MAX_ITEMS;
      if (unique.length > maxItems) {
        throw new FieldError(`عدد الصور أكبر من الحد المسموح (${maxItems})`);
      }
      return unique;
    }
    case 'lessons': {
      if (!Array.isArray(value)) throw new FieldError('قائمة الفيديوهات غير صالحة');
      const maxItems = field.maxItems || 200;
      if (value.length > maxItems) throw new FieldError(`الحد ${maxItems} فيديو`);
      const seen = new Set<string>();
      return value.flatMap((entry) => {
        const lesson = entry && typeof entry === 'object' ? (entry as Record<string, unknown>) : {};
        const videoId = asText(lesson.videoId);
        const title = asText(lesson.title);
        const note = asText(lesson.note);
        if (!/^[\w-]{11}$/.test(videoId)) throw new FieldError('في فيديو رابطه غير صالح');
        if (!title || title.length > 200) throw new FieldError('كل فيديو محتاج عنوان (لحد ٢٠٠ حرف)');
        if (note.length > 500) throw new FieldError('شرح الفيديو طويل (الحد ٥٠٠ حرف)');
        if (seen.has(videoId)) return [];
        seen.add(videoId);
        return [{ videoId, title, note }];
      });
    }
    case 'date': {
      const date = asText(value);
      if (date && !DATE_PATTERN.test(date)) throw new FieldError('تاريخ غير صالح');
      return date;
    }
    default: {
      const text = asText(value);
      const max = field.max || DEFAULT_TEXT_MAX;
      if (text.length > max) throw new FieldError('النص طويل (الحد ' + max + ')');
      return text;
    }
  }
}

function emptyValueOf(field: FieldDefinition): unknown {
  if (field.defaultValue !== undefined) return field.defaultValue;
  if (field.type === 'bool') return false;
  return ['lines', 'images', 'lessons'].includes(field.type) ? [] : '';
}

const isEmpty = (value: unknown) =>
  value === '' || value == null || (Array.isArray(value) && !value.length);

/** Validates `input` against `fields`. With `partial`, missing keys are skipped instead of defaulted. */
export function cleanFields(
  fields: readonly FieldDefinition[],
  input: unknown,
  options: { partial?: boolean } = {},
): Record<string, unknown> {
  const source = input && typeof input === 'object' ? (input as Record<string, unknown>) : {};
  const cleaned: Record<string, unknown> = {};
  const errors: Record<string, string> = {};
  for (const field of fields) {
    if (field.readonly) continue;
    let value = source[field.key];
    if (value === undefined) {
      if (options.partial) continue;
      value = emptyValueOf(field);
    }
    if (field.required && isEmpty(value)) {
      errors[field.key] = 'مطلوب';
      continue;
    }
    try {
      cleaned[field.key] = cleanValue(field, value);
    } catch (error) {
      if (!(error instanceof FieldError)) throw error;
      errors[field.key] = error.message;
    }
  }
  if (Object.keys(errors).length) throw fail(422, 'validation', 'بيانات غير صالحة', errors);
  return cleaned;
}
