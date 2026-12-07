import { getIconGraphic, type IconName } from '@/shared/icons';

interface IconProps {
  name: IconName;
  size?: number;
  stroke?: number;
  color?: string;
  fill?: string;
  className?: string;
  /** Hand-drawn wobble. Costs a CPU filter pass per icon, so it is off unless asked for. */
  rough?: boolean;
}

/** A hand-drawn stroke icon from the registry in `shared/icons`. */
export function Icon({
  name,
  size = 24,
  stroke = 2,
  color = '#0B1F44',
  fill = 'none',
  className,
  rough = false,
}: IconProps) {
  const { viewBox, markup } = getIconGraphic(name);
  return (
    <svg
      width={size}
      height={size}
      viewBox={viewBox}
      fill={fill}
      stroke={color}
      strokeWidth={stroke}
      strokeLinecap="round"
      strokeLinejoin="round"
      filter={rough ? 'url(#hub-rough-sm)' : undefined}
      aria-hidden="true"
      focusable="false"
      className={className}
      dangerouslySetInnerHTML={{ __html: markup }}
    />
  );
}
