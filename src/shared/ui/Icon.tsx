import { getIconGraphic, type IconName } from '@/shared/icons';

interface IconProps {
  name: IconName;
  size?: number;
  stroke?: number;
  color?: string;
  fill?: string;
  className?: string;
}

/** A hand-drawn stroke icon from the registry in `shared/icons`. */
export function Icon({
  name,
  size = 24,
  stroke = 2,
  color = '#0B1F44',
  fill = 'none',
  className,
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
      filter="url(#hub-rough-sm)"
      aria-hidden="true"
      focusable="false"
      className={className}
      dangerouslySetInnerHTML={{ __html: markup }}
    />
  );
}
