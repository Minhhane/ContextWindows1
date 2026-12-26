import { useId } from 'react';

interface SparklineProps {
  values: number[];
  color?: string;
  height?: number;
}

export function Sparkline({
  values,
  color = 'var(--accent-blue)',
  height = 46,
}: SparklineProps) {
  const gradId = useId();
  const safe = values.length >= 2 ? values.slice(-60) : [0, 0];
  const max = Math.max(25, ...safe);
  const w = 180;
  const h = height;
  const pad = 3;

  const pts = safe.map((v, i) => {
    const x = (i / (safe.length - 1)) * w;
    const y = h - pad - (Math.max(0, Math.min(max, v)) / max) * (h - pad * 2);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });

  const linePath = `M ${pts.join(' L ')}`;
  const areaPath = `${linePath} L ${w},${h} L 0,${h} Z`;

  return (
    <svg
      viewBox={`0 0 ${w} ${h}`}
      preserveAspectRatio="none"
      className="w-full overflow-visible"
      style={{ height }}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.28" />
          <stop offset="100%" stopColor={color} stopOpacity="0.02" />
        </linearGradient>
      </defs>
      <path d={areaPath} fill={`url(#${gradId})`} />
      <path
        d={linePath}
        fill="none"
        stroke={color}
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
