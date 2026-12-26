import type { ReactNode } from 'react';
import type { Status } from '@pd/shared';
import { AlertTriangle, RefreshCw, Settings2, WifiOff } from 'lucide-react';
import { formatUpdatedTime } from '../../lib/formatters';

interface WidgetStateShellProps {
  status: Status;
  message?: string;
  updatedAt?: string | null;
  onRetry?: () => void;
  onConfigure?: () => void;
  skeletonRows?: number;
  children: ReactNode;
}

export function WidgetStateBanner({
  status,
  message,
  updatedAt,
  onRetry,
  onConfigure,
}: Omit<WidgetStateShellProps, 'children' | 'skeletonRows'>) {
  if (status === 'ok' || status === 'demo') return null;

  if (status === 'stale') {
    return (
      <div
        className="mt-2 flex items-center justify-between gap-2 rounded-lg px-2.5 py-1 text-[12px]"
        style={{
          background: 'rgba(245, 196, 81, 0.12)',
          border: '1px solid rgba(245, 196, 81, 0.25)',
          color: 'var(--accent-amber)',
        }}
      >
        <span className="inline-flex items-center gap-1.5 truncate">
          <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
          Stale · last {formatUpdatedTime(updatedAt)}
        </span>
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="focus-ring rounded p-0.5 hover:opacity-80"
            aria-label="Retry"
          >
            <RefreshCw className="h-3 w-3" />
          </button>
        )}
      </div>
    );
  }

  const isOffline = status === 'offline' || status === 'error';
  return (
    <div
      className="flex flex-col gap-2 rounded-xl px-3 py-2.5 text-[12px]"
      style={{
        background: 'var(--glass-fill-soft)',
        border: '1px solid var(--glass-border)',
        color: 'var(--text-secondary)',
      }}
    >
      <div className="flex items-start gap-2">
        {isOffline ? (
          <WifiOff className="h-4 w-4 shrink-0 mt-0.5" style={{ color: 'var(--accent-red)' }} />
        ) : (
          <Settings2 className="h-4 w-4 shrink-0 mt-0.5" style={{ color: 'var(--accent-blue)' }} />
        )}
        <div className="min-w-0 flex-1">
          <div className="font-medium" style={{ color: 'var(--text-primary)' }}>
            {status === 'not_configured'
              ? 'Not configured'
              : status === 'unsupported'
                ? 'Unsupported on this host'
                : status === 'auth_required'
                  ? 'Authentication required'
                  : status === 'rate_limited'
                    ? 'Rate limited'
                    : status === 'offline'
                      ? 'Offline'
                      : 'Error'}
          </div>
          {message && (
            <p className="mt-0.5 leading-snug" style={{ color: 'var(--text-muted)' }}>
              {message}
            </p>
          )}
          {isOffline && updatedAt && (
            <p className="mt-0.5 tabular-nums" style={{ color: 'var(--text-muted)' }}>
              Last ok: {formatUpdatedTime(updatedAt)}
            </p>
          )}
        </div>
      </div>
      {(onRetry || onConfigure) && (
        <div className="flex items-center gap-2">
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="focus-ring inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[12px] font-medium cursor-pointer transition hover:opacity-90"
              style={{
                background: 'var(--glass-fill-soft)',
                border: '1px solid var(--glass-border)',
                color: 'var(--text-primary)',
              }}
            >
              <RefreshCw className="h-3 w-3" /> Retry
            </button>
          )}
          {onConfigure && (
            <button
              type="button"
              onClick={onConfigure}
              className="focus-ring inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[12px] font-medium cursor-pointer transition hover:opacity-90"
              style={{
                background: 'rgba(103, 183, 255, 0.14)',
                border: '1px solid rgba(103, 183, 255, 0.28)',
                color: 'var(--accent-blue)',
              }}
            >
              <Settings2 className="h-3 w-3" /> Configure
            </button>
          )}
        </div>
      )}
    </div>
  );
}

export function WidgetSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div className="flex flex-col gap-2.5 py-1" aria-busy="true" aria-label="Loading">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="pd-skeleton h-4 w-full" style={{ width: `${92 - i * 12}%` }} />
      ))}
    </div>
  );
}

export function CollapsedModuleNotice({
  name,
  onConfigure,
}: {
  name: string;
  onConfigure: () => void;
}) {
  return (
    <div className="flex items-center justify-between gap-2 text-[12px]" style={{ color: 'var(--text-muted)' }}>
      <span className="truncate">{name} — all metrics hidden</span>
      <button
        type="button"
        onClick={onConfigure}
        className="focus-ring rounded px-2 py-0.5 text-[12px] font-medium cursor-pointer"
        style={{ color: 'var(--accent-blue)', border: '1px solid var(--glass-border)' }}
      >
        Customize
      </button>
    </div>
  );
}
