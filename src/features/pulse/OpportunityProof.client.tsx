'use client';

import { useEffect, useState } from 'react';
import { arabicNumber } from '@/shared/lib/format';
import { pulseConfig } from '@/shared/config/pulse';
import { fetchPulseProof } from './lib/pulse-client';

/** Shows real view/share totals only after the public thresholds are reached. */
export function OpportunityProof({ opportunityId }: { opportunityId: string }) {
  const [proof, setProof] = useState<{ views: number; sharers: number } | null>(null);

  useEffect(() => {
    let active = true;
    void fetchPulseProof(opportunityId).then((value) => {
      if (active) setProof(value);
    });
    return () => {
      active = false;
    };
  }, [opportunityId]);

  if (!proof) return null;
  const parts: string[] = [];
  if (proof.views >= pulseConfig.minViews) parts.push(`${arabicNumber(proof.views)} شافوها`);
  if (proof.sharers >= pulseConfig.minSharers) {
    parts.push(`${arabicNumber(proof.sharers)} بعتوها لأصحابهم`);
  }
  if (!parts.length) return null;

  return <p className="t-small pulse-proof">{parts.join(' · ')}</p>;
}
