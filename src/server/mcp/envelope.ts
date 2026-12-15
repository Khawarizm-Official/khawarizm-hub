import { ApiError } from '@/server/api/http';
import { ToolError } from '@/server/ai';

/* Every tool answers with the same JSON shape:
   { success, data, error, message }
   success=true : data holds the result (updates include the item/lesson and its `version`),
                  error is null, message is a short human sentence (and any notes).
   success=false: data is null, error = { code, message, fields? }, message repeats the text. */

export interface Envelope {
  success: boolean;
  data: unknown;
  error: { code: string; message: string; fields?: Record<string, string> } | null;
  message: string;
}

const SUMMARIES: Record<string, string> = {
  created: 'Created.',
  created_and_published: 'Created and published.',
  updated: 'Saved.',
  deleted: 'Deleted.',
  unchanged: 'Nothing to change.',
  dry_run: 'Dry run: nothing was saved.',
  pending_approval: 'Sent to the owner approval queue; it takes effect once approved.',
  rolled_back: 'Rolled back (saved as a new version).',
  nothing_applied: 'Nothing was applied.',
  partial: 'Some items were applied, some failed. See results.',
};

/** Wraps a successful tool result. */
export function success(result: unknown): Envelope {
  let message = 'OK';
  if (result && typeof result === 'object') {
    const record = result as { status?: unknown; notes?: unknown };
    const status = typeof record.status === 'string' ? record.status : '';
    message = SUMMARIES[status] || (status ? status.replace(/_/g, ' ') : 'OK');
    if (Array.isArray(record.notes) && record.notes.length) {
      message += ' ' + record.notes.map(String).join(' ');
    }
  }
  return { success: true, data: result ?? null, error: null, message };
}

export function failure(
  code: string,
  message: string,
  fields?: Record<string, string>,
): Envelope {
  return { success: false, data: null, error: { code, message, ...(fields ? { fields } : {}) }, message };
}

/** Maps the errors a tool may throw to an error envelope; `null` means "not ours, rethrow". */
export function fromError(error: unknown): Envelope | null {
  if (error instanceof ToolError) {
    return failure(error.denied ? 'forbidden' : 'tool_error', error.message);
  }
  if (error instanceof ApiError) {
    if (error.status === 422) {
      const fields = (error.fields || {}) as Record<string, string>;
      const detail = Object.entries(fields)
        .map(([key, text]) => `${key}: ${text}`)
        .join('; ');
      return failure('validation_failed', 'Validation failed: ' + (detail || error.message), fields);
    }
    if (error.status === 404) return failure('not_found', error.message);
    if (error.status === 409) return failure(error.code || 'conflict', error.message);
    if (error.status === 400 || error.status === 502 || error.status === 504) {
      return failure(error.code || 'bad_request', error.message);
    }
  }
  return null;
}
