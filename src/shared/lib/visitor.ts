'use client';

/** Browser-only, anonymous visitor state. Storage failures never break the public site. */

import { useEffect, useSyncExternalStore } from 'react';

export interface VisitorState {
  /** Private sequential visitor id used by the pulse API. */
  vid: string;
  /** Public sharing id placed in shared links. */
  sid: string;
  /** Opportunity ids shared from this device. */
  shared: string[];
  /** Opportunity ids for which the after-apply nudge was already shown. */
  nudged: string[];
  /** Timestamp of the current visit. */
  activeAt: number;
  /** Timestamp of the previous visit, or zero on the first visit. */
  prevVisit: number;
}

const VISITOR_ID_LENGTH = 24;
const SHARE_ID_LENGTH = 12;
const VISITOR_ID_PATTERN = /^[a-z0-9]{24}$/;
const SHARE_ID_PATTERN = /^[a-z0-9]{12}$/;
const ACTIVE_WINDOW_MS = 30 * 60 * 1000;
const ID_ALPHABET = 'abcdefghijklmnopqrstuvwxyz0123456789';

interface MemoryState {
  vid: string;
  sid: string;
  shared: string[];
  nudged: string[];
  activeAt: number;
  prevVisit: number;
}

const memory: MemoryState = {
  vid: '',
  sid: '',
  shared: [],
  nudged: [],
  activeAt: 0,
  prevVisit: 0,
};
let state: VisitorState | null = null;
const EMPTY_STATE: VisitorState = {
  vid: '',
  sid: '',
  shared: [],
  nudged: [],
  activeAt: 0,
  prevVisit: 0,
};
const listeners = new Set<() => void>();
let storageListenerInstalled = false;

function notify(): void {
  listeners.forEach((listener) => listener());
}

function randomId(length: number): string {
  const limit = Math.floor(256 / ID_ALPHABET.length) * ID_ALPHABET.length;
  const bytes = new Uint8Array(length);
  let value = '';
  while (value.length < length) {
    crypto.getRandomValues(bytes);
    for (const byte of bytes) {
      if (byte >= limit) continue;
      value += ID_ALPHABET[byte % ID_ALPHABET.length];
      if (value.length === length) break;
    }
  }
  return value;
}

/** Whether a value is a valid private visitor id. */
export function isVisitorId(value: string | null | undefined): value is string {
  return VISITOR_ID_PATTERN.test(value || '');
}

/** Whether a value is a valid public sharing id. */
export function isShareId(value: string | null | undefined): value is string {
  return SHARE_ID_PATTERN.test(value || '');
}

function readRaw(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeRaw(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // The in-memory copy keeps the feature working when storage is blocked.
  }
}

function readList(key: string, fallback: string[]): string[] {
  try {
    const raw = readRaw(key);
    if (!raw) return fallback;
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return fallback;
    return parsed.map(String).filter(Boolean);
  } catch {
    return fallback;
  }
}

function writeList(key: string, values: string[]): void {
  try {
    writeRaw(key, JSON.stringify(values));
  } catch {
    // Ignore storage failures; the current tab still keeps the state in memory.
  }
}

function readNumber(key: string, fallback: number): number {
  try {
    const value = Number(readRaw(key));
    return Number.isFinite(value) ? value : fallback;
  } catch {
    return fallback;
  }
}

function writeNumber(key: string, value: number): void {
  try {
    writeRaw(key, String(value));
  } catch {
    // Ignore storage failures; the current tab still keeps the state in memory.
  }
}

function syncStoredLists(): void {
  if (!state) return;
  const shared = readList('kh.shared', memory.shared);
  const nudged = readList('kh.nudged', memory.nudged);
  memory.shared = shared;
  memory.nudged = nudged;
  state = { ...state, shared, nudged };
  notify();
}

function installStorageListener(): void {
  if (
    storageListenerInstalled ||
    typeof window === 'undefined' ||
    typeof window.addEventListener !== 'function'
  ) {
    return;
  }
  storageListenerInstalled = true;
  window.addEventListener('storage', (event) => {
    if (event.key === 'kh.shared' || event.key === 'kh.nudged') syncStoredLists();
  });
}

function loadState(): VisitorState {
  if (typeof window === 'undefined') {
    return {
      vid: '',
      sid: '',
      shared: [],
      nudged: [],
      activeAt: 0,
      prevVisit: 0,
    };
  }

  const storedVid = readRaw('kh.vid');
  const storedSid = readRaw('kh.sid');
  const vid = isVisitorId(storedVid)
    ? storedVid
    : isVisitorId(memory.vid)
      ? memory.vid
      : randomId(VISITOR_ID_LENGTH);
  const sid = isShareId(storedSid)
    ? storedSid
    : isShareId(memory.sid)
      ? memory.sid
      : randomId(SHARE_ID_LENGTH);
  const shared = readList('kh.shared', memory.shared);
  const nudged = readList('kh.nudged', memory.nudged);
  const storedActiveAt = readNumber('kh.activeAt', memory.activeAt);
  const prevVisit = readNumber('kh.prevVisit', memory.prevVisit);
  const now = Date.now();
  const startsNewVisit = storedActiveAt > 0 && now - storedActiveAt > ACTIVE_WINDOW_MS;
  const activeAt = now;
  const nextPrevVisit = startsNewVisit ? storedActiveAt : prevVisit;

  memory.vid = vid;
  memory.sid = sid;
  memory.shared = shared;
  memory.nudged = nudged;
  memory.activeAt = activeAt;
  memory.prevVisit = nextPrevVisit;

  writeRaw('kh.vid', vid);
  writeRaw('kh.sid', sid);
  writeList('kh.shared', shared);
  writeList('kh.nudged', nudged);
  writeNumber('kh.activeAt', activeAt);
  writeNumber('kh.prevVisit', nextPrevVisit);
  installStorageListener();

  return { vid, sid, shared, nudged, activeAt, prevVisit: nextPrevVisit };
}

/** Returns the stable visitor state, initializing it once per page load. */
export function getVisitorState(): VisitorState {
  if (!state) state = loadState();
  return state;
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function getSnapshot(): VisitorState {
  return state || EMPTY_STATE;
}

function getServerSnapshot(): VisitorState {
  return EMPTY_STATE;
}

/** React-safe browser state. Storage is read only after the client subscribes. */
export function useVisitorState(): VisitorState {
  const snapshot = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  useEffect(() => {
    const current = getVisitorState();
    state = current;
    notify();
  }, []);
  return snapshot;
}

/** Records that an opportunity was shared from this device. */
export function markVisitorShared(id: string): void {
  const current = getVisitorState();
  if (!id || current.shared.includes(id)) return;
  const shared = [...current.shared, id];
  state = { ...current, shared };
  memory.shared = shared;
  writeList('kh.shared', shared);
  notify();
}

/** Records that the once-per-opportunity after-apply nudge was shown. */
export function markVisitorNudged(id: string): void {
  const current = getVisitorState();
  if (!id || current.nudged.includes(id)) return;
  const nudged = [...current.nudged, id];
  state = { ...current, nudged };
  memory.nudged = nudged;
  writeList('kh.nudged', nudged);
  notify();
}
