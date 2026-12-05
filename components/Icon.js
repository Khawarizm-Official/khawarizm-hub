import iconsApi from '@/lib/icons';

const icons = iconsApi.icons || {};

export default function Icon({
  name,
  size = 24,
  stroke = 2,
  color = '#0B1F44',
  fill = 'none',
  className,
}) {
  const i = icons[name];
  if (!i) return null;
  const vb = typeof i === 'object' ? i.vb : '0 0 24 24';
  const d = typeof i === 'object' ? i.d : i;
  return (
    <svg
      width={size}
      height={size}
      viewBox={vb}
      fill={fill}
      stroke={color}
      strokeWidth={stroke}
      strokeLinecap="round"
      strokeLinejoin="round"
      filter="url(#hub-rough-sm)"
      aria-hidden="true"
      focusable="false"
      className={className}
      dangerouslySetInnerHTML={{ __html: d }}
    />
  );
}
