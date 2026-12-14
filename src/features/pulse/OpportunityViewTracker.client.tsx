'use client';

import { useEffect } from 'react';
import { getVisitorState } from '@/shared/lib/visitor';
import { sendPulseView } from './lib/pulse-client';

const VIEWED_KEY = 'kh.pulse.viewed';
const viewedInMemory = new Set<string>();

function viewedIds(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const parsed: unknown = JSON.parse(window.sessionStorage.getItem(VIEWED_KEY) || '[]');
    return Array.isArray(parsed) ? parsed.map(String).filter(Boolean) : [];
  } catch {
    return [];
  }
}

function markViewed(id: string): void {
  viewedInMemory.add(id);
  if (typeof window === 'undefined') return;
  try {
    const ids = Array.from(new Set([...viewedIds(), id]));
    window.sessionStorage.setItem(VIEWED_KEY, JSON.stringify(ids));
  } catch {
    // The in-memory set still prevents a duplicate view in this tab.
  }
}

/** Sends one anonymous view per opportunity and tab session. */
export function OpportunityViewTracker({ opportunityId }: { opportunityId: string }) {
  useEffect(() => {
    if (!opportunityId || viewedInMemory.has(opportunityId)) return;
    if (viewedIds().includes(opportunityId)) {
      viewedInMemory.add(opportunityId);
      return;
    }
    markViewed(opportunityId);
    const visitor = getVisitorState();
    void sendPulseView(visitor.vid, opportunityId);
  }, [opportunityId]);

  return null;
}
