import { Fragment } from 'react';
import { RefreshCw } from 'lucide-react';
import type { AiProviderId, AiProviderSnapshot, LimitWindow } from '@pd/shared';
import { remainingPercentFromUsed } from '@pd/shared';
import { GlassCard } from '../../components/ui/GlassCard';
import { StatusPill } from '../../components/ui/StatusPill';
import { QuotaProgressBar } from '../../components/ui/QuotaProgressBar';
import { CollapsedModuleNotice } from '../../components/ui/WidgetStateShell';
import {
  formatCompactNumber,
  formatResetEta,
  formatUpdatedTime,
  getQuotaBarColor,
} from '../../lib/formatters';
import { useDashboardStore } from '../../dashboard/store';

const PROVIDER_COLORS: Record<AiProviderId, string> = {
  claude: 'var(--claude)',
  codex: 'var(--codex)',
  antigravity: 'var(--antigravity)',
};

const PROVIDER_ORDER: AiProviderId[] = ['claude', 'codex', 'antigravity'];

function statusBadgeLabel(status: AiProviderSnapshot['status']): string | null {
  switch (status) {
    case 'ok':
    case 'demo':
      return null;
    case 'stale':
      return 'Stale';
    case 'rate_limited':
      return 'Rate limit';
    case 'auth_required':
      return 'Auth req.';
    case 'unsupported':
      return 'Unsupported';
    case 'offline':
      return 'Offline';
    case 'not_configured':
      return 'Not configured';
    case 'error':
      return 'Error';
  }
}

function QuotaRow({
  label,
  windowData,
  providerColor,
  showProgress,
  showReset,
}: {
  label: string;
  windowData: LimitWindow | null;
  providerColor: string;
  showProgress: boolean;
  showReset: boolean;
}) {
  const remaining = windowData ? remainingPercentFromUsed(windowData.usedPercent) : null;
  const barColor = remaining !== null ? getQuotaBarColor(remaining, providerColor) : 'var(--track-bg)';
  const resetText =
    showReset && windowData?.resetsAt
      ? formatResetEta(windowData.resetsAt, windowData.windowMinutes)
      : '';

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between gap-2 text-[12px] leading-tight">
        <span style={{ color: 'var(--text-secondary)' }}>{label}</span>
        <span className="truncate tabular-nums" style={{ color: 'var(--text-muted)' }}>
          {remaining !== null ? (
            <>
              Left{' '}
              <strong className="font-semibold" style={{ color: barColor }}>
                {Math.round(remaining)}%
              </strong>
              {resetText ? ` · ${resetText}` : ''}
            </>
          ) : (
            '–'
          )}
        </span>
      </div>
      {showProgress && (
        <QuotaProgressBar
          percent={remaining ?? 0}
          color={barColor}
          height={6}
          label={`${label} remaining`}
        />
      )}
    </div>
  );
}

export function AiUsageWidget() {
  const activeConfig = useDashboardStore((s) => s.draftConfig ?? s.config);
  const updateDraft = useDashboardStore((s) => s.updateDraft);
  const drawerOpen = useDashboardStore((s) => s.drawerOpen);
  const openDrawer = useDashboardStore((s) => s.openDrawer);
  const refreshWidget = useDashboardStore((s) => s.refreshWidget);
  const snapshot = useDashboardStore((s) => s.getEffectiveSnapshots()['ai-usage']);

  const vis = activeConfig.widgets['ai-usage'].metrics;
  const providersData = snapshot.data?.providers;
  const visibleProviders = PROVIDER_ORDER.filter((id) => vis[id]);

  return (
    <GlassCard testId="widget-ai-usage" className="flex flex-col h-full">
      <div className="mb-3 flex items-center justify-between gap-2">
        <span className="text-[14px] font-semibold" style={{ color: 'var(--text-primary)' }}>
          AI usage
        </span>
        <div className="flex items-center gap-1.5">
          <span className="text-[12px] tabular-nums" style={{ color: 'var(--text-muted)' }}>
            Updated {formatUpdatedTime(snapshot.updatedAt)}
          </span>
          <button
            type="button"
            onClick={() => void refreshWidget('ai-usage')}
            aria-label="Refresh AI usage"
            title="Refresh AI usage"
            className="focus-ring rounded-md p-1 cursor-pointer transition hover:opacity-90"
            style={{ color: 'var(--text-muted)' }}
          >
            <RefreshCw className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {visibleProviders.length === 0 ? (
        <CollapsedModuleNotice name="AI Usage" onConfigure={openDrawer} />
      ) : (
        <div className="flex flex-1 flex-col justify-evenly gap-3">
          {visibleProviders.map((id, idx) => {
            const p = providersData?.[id];
            if (!p) return null;
            const color = PROVIDER_COLORS[id];
            const statusLabel = statusBadgeLabel(p.status);

            // For Antigravity group selection
            let activeFiveHour = p.fiveHour;
            let activeWeekly = p.weekly;
            let activeGroup = p.selectedGroupId;
            if (id === 'antigravity' && p.groups.length > 0) {
              const wanted = activeConfig.settings.aiUsage.antigravityGroupId;
              const match =
                wanted && wanted !== 'lowest'
                  ? p.groups.find((g) => g.id === wanted)
                  : p.groups[0];
              if (match) {
                activeFiveHour = match.fiveHour;
                activeWeekly = match.weekly;
                activeGroup = match.id;
              }
            }

            const hasAnyWindow = Boolean(activeFiveHour || activeWeekly);

            return (
              <Fragment key={id}>
                {idx > 0 && (
                  <div className="my-1 w-full" style={{ borderTop: '1px solid var(--divider)' }} />
                )}
                <div className="flex flex-col gap-2 min-w-0">
                  <div className="flex items-center justify-between gap-2 min-w-0">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="h-3 w-3 rounded-[4px] shrink-0"
                        style={{ backgroundColor: color }}
                        aria-hidden="true"
                      />
                      <span
                        className="text-[15px] font-semibold truncate"
                        style={{ color: 'var(--text-primary)' }}
                        title={p.displayName}
                      >
                        {p.displayName}
                      </span>
                      {p.planLabel && <StatusPill tone="neutral">{p.planLabel}</StatusPill>}
                      {statusLabel && (
                        <StatusPill
                          tone={
                            p.status === 'stale'
                              ? 'amber'
                              : p.status === 'error' || p.status === 'offline'
                                ? 'red'
                                : 'neutral'
                          }
                          title={p.statusMessage}
                        >
                          {statusLabel}
                        </StatusPill>
                      )}
                      {id === 'antigravity' && p.groups.length > 1 && drawerOpen && (
                        <select
                          aria-label="Antigravity quota group"
                          value={activeGroup ?? 'gemini'}
                          onChange={(e) =>
                            updateDraft((d) => ({
                              ...d,
                              settings: {
                                ...d.settings,
                                aiUsage: { ...d.settings.aiUsage, antigravityGroupId: e.target.value },
                              },
                            }))
                          }
                          className="rounded px-1.5 py-0.5 text-[12px]"
                          style={{
                            background: 'var(--glass-fill-soft)',
                            border: '1px solid var(--glass-border)',
                            color: 'var(--text-secondary)',
                          }}
                        >
                          {p.groups.map((g) => (
                            <option key={g.id} value={g.id}>
                              {g.label}
                            </option>
                          ))}
                        </select>
                      )}
                    </div>
                    <span
                      className="text-[12px] shrink-0 tabular-nums"
                      style={{ color: 'var(--text-muted)' }}
                    >
                      Today{' '}
                      <strong className="font-semibold" style={{ color: 'var(--text-primary)' }}>
                        {formatCompactNumber(p.todayTokens)}
                      </strong>
                    </span>
                  </div>

                  {hasAnyWindow ? (
                    <div className="space-y-2">
                      <QuotaRow
                        label="5h limit"
                        windowData={activeFiveHour}
                        providerColor={color}
                        showProgress={Boolean(vis.progress)}
                        showReset={Boolean(vis.resetTime)}
                      />
                      <QuotaRow
                        label="Weekly limit"
                        windowData={activeWeekly}
                        providerColor={color}
                        showProgress={Boolean(vis.progress)}
                        showReset={Boolean(vis.resetTime)}
                      />
                    </div>
                  ) : (
                    <div
                      className="rounded-lg px-2.5 py-2 text-[12px]"
                      style={{
                        background: 'var(--glass-fill-soft)',
                        border: '1px solid var(--glass-border)',
                        color: 'var(--text-muted)',
                      }}
                    >
                      {p.statusMessage || 'Chưa cấu hình nguồn quota cho provider này.'}
                    </div>
                  )}

                  {vis.sessionDetail && (
                    <div
                      className="flex flex-wrap items-center justify-between gap-2 text-[12px] tabular-nums"
                      style={{ color: 'var(--text-muted)' }}
                      title={p.tokensScopeLabel ? `Scope: ${p.tokensScopeLabel}` : undefined}
                    >
                      <span>
                        Session{' '}
                        <strong className="font-semibold" style={{ color: 'var(--text-primary)' }}>
                          {formatCompactNumber(p.sessionTokens)}
                        </strong>
                      </span>
                      <span>
                        Week{' '}
                        <strong className="font-semibold" style={{ color: 'var(--text-primary)' }}>
                          {formatCompactNumber(p.weekTokens)}
                        </strong>
                      </span>
                      <span>
                        Requests{' '}
                        <strong className="font-semibold" style={{ color: 'var(--text-primary)' }}>
                          {p.requestCount !== null ? p.requestCount : '–'}
                        </strong>
                      </span>
                    </div>
                  )}
                </div>
              </Fragment>
            );
          })}
        </div>
      )}
    </GlassCard>
  );
}
