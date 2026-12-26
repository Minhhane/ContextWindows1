interface QuotaProgressBarProps {
  percent: number; // 0..100 filled width
  color: string;
  height?: number;
  label?: string;
  className?: string;
}

export function QuotaProgressBar({
  percent,
  color,
  height = 6,
  label,
  className = '',
}: QuotaProgressBarProps) {
  const clamped = Math.max(0, Math.min(100, percent));
  return (
    <div
      className={`w-full overflow-hidden rounded-full ${className}`}
      style={{ height, backgroundColor: 'var(--track-bg)' }}
      role="progressbar"
      aria-valuenow={Math.round(clamped)}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={label}
    >
      <div
        className="h-full rounded-full transition-[width,background-color] duration-300 ease-out"
        style={{ width: `${clamped}%`, backgroundColor: color }}
      />
    </div>
  );
}
