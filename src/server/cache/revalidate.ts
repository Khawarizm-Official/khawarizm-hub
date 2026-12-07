/** Refreshes the statically generated pages after a public content change. */
export async function revalidatePublicPages(): Promise<void> {
  try {
    const { revalidatePath } = await import('next/cache');
    revalidatePath('/', 'layout');
  } catch {
    // Not inside a Next.js request context (for example in a script or the test server).
  }
}
