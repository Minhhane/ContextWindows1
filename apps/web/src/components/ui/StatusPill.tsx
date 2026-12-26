import type { ReactNode } from 'react';

type PillTone = 'neutral' | 'green' | 'amber' | 'red' | 'blue' | 'violet';

interface StatusPillProps {
  children: ReactNode;
  tone?: PillTone;
  dot?: boolean;
  className?: string;
  title?: string;
}

const toneColor: Record<PillTone, string> = {
  neutral: 'var(--text-secondary)',
  green: 'var(--accent-green)',
  amber: 'var(--accent-amber)',
  red: 'var(--accent-red)',
  blue: 'var(--accent-blue)',
  violet: 'var(--accent-violet)',
};

export function StatusPill({
  children,
  tone = 'neutral',
  dot = false,
  className = '',
  title,
}: StatusPillProps) {
  const color = toneColor[tone];
  return (
    <span
      title={title}
      className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[12px] font-medium leading-tight whitespace-nowrap ${className}`}
      style={{
        background: 'var(--glass-fill-soft)',
        border: '1px solid var(--glass-border)',
        color: tone === 'neutral' ? 'var(--text-secondary)' : color,
      }}
    >
      {dot && (
        <span
          className="h-1.5 w-1.5 rounded-full shrink-0"
          style={{ backgroundColor: color }}
          aria-hidden="true"
        />
      )}
      {children}
    </span>
  );
}
