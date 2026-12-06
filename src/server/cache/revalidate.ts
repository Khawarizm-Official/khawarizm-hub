import { revalidatePath } from 'next/cache';

/** Refreshes the statically generated pages after a successful write. */
export function revalidatePublicPages(): void {
  try {
    revalidatePath('/', 'layout');
  } catch {
    // Not inside a Next.js request context (for example in a script).
  }
}
