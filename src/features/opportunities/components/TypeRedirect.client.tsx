'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useRef } from 'react';
import { opportunityCategoryPath } from '@/shared/config/categories';
import { isOpportunityType } from '@/shared/schema';

/** Redirects `/opportunities?type=x` to the canonical category page, preserving other params. */
export function TypeRedirect() {
  const router = useRouter();
  const redirected = useRef(false);

  useEffect(() => {
    if (redirected.current) return;
    const params = new URLSearchParams(window.location.search);
    const type = params.get('type');
    if (!type || !isOpportunityType(type)) return;

    redirected.current = true;
    params.delete('type');
    const query = params.toString();
    router.replace(`${opportunityCategoryPath(type)}${query ? `?${query}` : ''}`);
  }, [router]);

  return null;
}
