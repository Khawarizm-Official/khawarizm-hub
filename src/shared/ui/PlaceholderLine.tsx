import { isPlaceholder } from '@/shared/lib/format';

interface PlaceholderLineProps {
  text: string | number | null | undefined;
  className?: string;
}

/** A line of text; bracketed placeholder values get the dashed style automatically. */
export function PlaceholderLine({ text, className = 'muted' }: PlaceholderLineProps) {
  if (text == null || text === '') return null;
  return isPlaceholder(text) ? (
    <p className="placeholder">{String(text)}</p>
  ) : (
    <p className={className}>{String(text)}</p>
  );
}
