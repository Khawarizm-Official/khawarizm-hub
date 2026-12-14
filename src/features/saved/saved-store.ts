import { useSyncExternalStore } from 'react';
import type { Opportunity } from '@/shared/types/domain';

/** Enough of a saved opportunity to list it and count its days without asking the server. */
export type SavedItem = Pick<
  Opportunity,
  'id' | 'title' | 'type' | 'deadline' | 'deadlineStatus'
>;

const KEY = 'hub.saved';
const OPEN_EVENT = 'hub:saved-open';
const EMPTY: SavedItem[] = [];
const listeners = new Set<() => void>();
let cache: SavedItem[] | null = null;

export function parseSaved(raw: string | null): SavedItem[] {
  try {
    const value: unknown = JSON.parse(raw || '[]');
    if (!Array.isArray(value)) return [];
    return value.filter(
      (item): item is SavedItem =>
        !!item && typeof item.id === 'string' && typeof item.title === 'string',
    );
  } catch {
    return [];
  }
}

function read(): SavedItem[] {
  if (cache) return cache;
  try {
    cache = parseSaved(window.localStorage.getItem(KEY));
  } catch {
    cache = [];
  }
  return cache;
}

function write(next: SavedItem[]) {
  cache = next;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // Blocked storage: the list still works until the tab closes.
  }
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key !== KEY) return;
    cache = null;
    listener();
  };
  window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', onStorage);
  };
}

export const useSaved = () => useSyncExternalStore(subscribe, read, () => EMPTY);

/** Returns `true` when the opportunity is saved after the call. */
export function toggleSaved(item: SavedItem): boolean {
  const current = read();
  const exists = current.some((entry) => entry.id === item.id);
  const { id, title, type, deadline, deadlineStatus } = item;
  write(
    exists
      ? current.filter((entry) => entry.id !== id)
      : [{ id, title, type, deadline, deadlineStatus }, ...current],
  );
  return !exists;
}

export const openSavedTray = () => window.dispatchEvent(new Event(OPEN_EVENT));

export function onOpenSavedTray(listener: () => void) {
  window.addEventListener(OPEN_EVENT, listener);
  return () => window.removeEventListener(OPEN_EVENT, listener);
}
