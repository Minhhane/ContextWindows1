interface MetricRingProps {
  percent: number | null;
  valueText: string;
  label: string;
  sublabel: string;
  color: string;
  size?: number;
  title?: string;
}

export function MetricRing({
  percent,
  valueText,
  label,
  sublabel,
  color,
  size = 86,
  title,
}: MetricRingProps) {
  const stroke = 7;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const clamped = percent === null ? 0 : Math.max(0, Math.min(100, percent));
  const offset = circumference - (clamped / 100) * circumference;

  return (
    <div className="flex flex-col items-center min-w-0" title={title}>
      <div className="relative flex items-center justify-center" style={{ width: size, height: size }}>
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="var(--track-bg)"
            strokeWidth={stroke}
          />
          {percent !== null && (
            <circle
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="none"
              stroke={color}
              strokeWidth={stroke}
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={offset}
              className="transition-[stroke-dashoffset,stroke] duration-300 ease-out"
            />
          )}
        </svg>
        <span
          className="absolute text-[15px] font-semibold tabular-nums leading-none"
          style={{ color: percent === null ? 'var(--text-muted)' : 'var(--text-primary)' }}
        >
          {valueText}
        </span>
      </div>
      <span className="mt-1.5 text-[12px] font-semibold leading-tight" style={{ color: 'var(--text-primary)' }}>
        {label}
      </span>
      <span
        className="text-[12px] leading-tight truncate max-w-full tabular-nums"
        style={{ color: 'var(--text-muted)' }}
        title={sublabel}
      >
        {sublabel}
      </span>
    </div>
  );
}
