import { siteConfig } from '@/shared/config/site';
import { deadlineText } from '@/shared/lib/dates';
import { isPlaceholder } from '@/shared/lib/format';
import type { Opportunity } from '@/shared/types/domain';

export interface NativeShareTarget {
  share?: unknown;
}

/** Whether the current browser exposes the native share action. */
export function supportsNativeShare(target?: NativeShareTarget | null): boolean {
  return typeof target?.share === 'function';
}

/** Whether a native share was cancelled by the visitor. */
export function isAbortError(error: unknown): boolean {
  return (
    typeof error === 'object' && error !== null && 'name' in error && error.name === 'AbortError'
  );
}

/** The outcome of a native share attempt. Only `shared` may count as a successful share. */
export type NativeShareResult = 'shared' | 'cancelled' | 'failed';

/** Runs a native share action and classifies cancellation separately from other failures. */
export async function runNativeShare(action: () => Promise<void>): Promise<NativeShareResult> {
  try {
    await action();
    return 'shared';
  } catch (error) {
    return isAbortError(error) ? 'cancelled' : 'failed';
  }
}

/** Public opportunity link, optionally carrying this device's public sharing id. */
export function shareUrl(id: string, sid?: string): string {
  const base = `${siteConfig.url}/opportunities/${encodeURIComponent(id)}`;
  return sid ? `${base}?s=${encodeURIComponent(sid)}` : base;
}

/** The Arabic message shared with a friend. The URL is appended by the share channel. */
export function shareText(opportunity: Opportunity): string {
  const lines = ['لقيت الفرصة دي وافتكرتك:', `*${opportunity.title}*`];
  if (opportunity.org && !isPlaceholder(opportunity.org)) {
    lines.push('الجهة: ' + opportunity.org);
  }
  lines.push(deadlineText(opportunity), 'التفاصيل وطريقة التقديم:');
  return lines.join('\n');
}

/** WhatsApp share link with the message and URL encoded together. */
export function whatsappShareUrl(text: string, url: string): string {
  return 'https://wa.me/?text=' + encodeURIComponent(text + '\n' + url);
}

/** Telegram share link with separate URL and message parameters. */
export function telegramShareUrl(text: string, url: string): string {
  return (
    'https://t.me/share/url?url=' + encodeURIComponent(url) + '&text=' + encodeURIComponent(text)
  );
}
