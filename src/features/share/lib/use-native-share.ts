'use client';

import { useSyncExternalStore } from 'react';
import { supportsNativeShare } from '@/shared/lib/share';

function subscribe(): () => void {
  return () => undefined;
}

function getSnapshot(): boolean {
  return supportsNativeShare(typeof navigator === 'undefined' ? null : navigator);
}

function getServerSnapshot(): boolean {
  return false;
}

/** Native sharing support without relying on the window load event. */
export function useNativeShare(): boolean {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
