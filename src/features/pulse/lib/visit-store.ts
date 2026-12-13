'use client';

import { useSyncExternalStore } from 'react';
import type { PulseVisitResult } from './pulse-client';

const VISIT_KEY = 'kh.pulse.visit';
const ATTEMPT_KEY = 'kh.pulse.visit.attempted';
const listeners = new Set<() => void>();
let attempted = false;

function readVisit(): PulseVisitResult | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(VISIT_KEY);
    if (!raw) return null;
    const value: unknown = JSON.parse(raw);
    if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
    const record = value as Record<string, unknown>;
    if (
      typeof record.number !== 'number' ||
      !Number.isFinite(record.number) ||
      typeof record.today !== 'number' ||
      !Number.isFinite(record.today) ||
      typeof record.fresh !== 'boolean'
    ) {
      return null;
    }
    return { number: record.number, fresh: record.fresh, today: record.today };
  } catch {
    return null;
  }
}

let snapshot: PulseVisitResult | null = readVisit();

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function getSnapshot(): PulseVisitResult | null {
  return snapshot;
}

function getServerSnapshot(): PulseVisitResult | null {
  return null;
}

/** Whether this tab already attempted its one visit call. */
export function hasPulseVisitAttempt(): boolean {
  if (attempted) return true;
  if (typeof window === 'undefined') return false;
  try {
    attempted = window.sessionStorage.getItem(ATTEMPT_KEY) === '1';
  } catch {
    attempted = false;
  }
  return attempted;
}

/** Marks the tab's single visit attempt, including a failed or disabled response. */
export function markPulseVisitAttempt(): void {
  attempted = true;
  try {
    window.sessionStorage.setItem(ATTEMPT_KEY, '1');
  } catch {
    // The in-memory flag still prevents a second call in this page lifetime.
  }
}

/** Caches the tab's visit answer and shares it with the pulse strip. */
export function setPulseVisit(result: PulseVisitResult): void {
  markPulseVisitAttempt();
  try {
    window.sessionStorage.setItem(VISIT_KEY, JSON.stringify(result));
  } catch {
    // The in-memory answer still updates this tab when session storage is blocked.
  }
  snapshot = result;
  listeners.forEach((listener) => listener());
}

/** The current tab's real visitor number and daily count. */
export function usePulseVisit(): PulseVisitResult | null {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
