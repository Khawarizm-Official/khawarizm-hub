import { now } from '@/server/content/content-service';
import { db } from '@/server/db';
import type { AuditEntry } from './types';

/** Best effort: a failed log line must never fail (or cause a retry of) the call it describes. */
export async function audit(entry: Omit<AuditEntry, 't'>): Promise<void> {
  try {
    await db.audit.add({ t: now(), ...entry });
  } catch (error) {
    console.error('audit log not written:', error instanceof Error ? error.message : error);
  }
}

export function auditLog(): Promise<AuditEntry[]> {
  return db.audit.list();
}
