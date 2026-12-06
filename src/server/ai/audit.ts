import { now } from '@/server/content/content-service';
import { db } from '@/server/db';
import type { AuditEntry } from './types';

export async function audit(entry: Omit<AuditEntry, 't'>): Promise<void> {
  await db.audit.add({ t: now(), ...entry });
}

export function auditLog(): Promise<AuditEntry[]> {
  return db.audit.list();
}
