/** Copies text and reports the result through the toast function. */
export async function copyToClipboard(
  text: string,
  toast: (message: string, bad?: boolean) => void,
): Promise<void> {
  try {
    if (!navigator.clipboard) throw new Error('no clipboard');
    await navigator.clipboard.writeText(text);
    toast('اتنسخ');
  } catch {
    toast('انسخه يدويًا', true);
  }
}
