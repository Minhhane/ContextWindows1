import { GlassCard } from '../../components/ui/GlassCard';
import { StatusPill } from '../../components/ui/StatusPill';
import { QuotaProgressBar } from '../../components/ui/QuotaProgressBar';
import { Sparkline } from '../../components/ui/Sparkline';
import {
  CollapsedModuleNotice,
  WidgetStateBanner,
} from '../../components/ui/WidgetStateShell';
import {
  formatBytesGb,
  formatBytesRate,
  formatUptime,
} from '../../lib/formatters';
import { useDashboardStore } from '../../dashboard/store';

export function VpsWidget() {
  const activeConfig = useDashboardStore((s) => s.draftConfig ?? s.config);
  const snapshot = useDashboardStore((s) => s.getEffectiveSnapshots().vps);
  const refreshWidget = useDashboardStore((s) => s.refreshWidget);
  const openDrawer = useDashboardStore((s) => s.openDrawer);

  const vis = activeConfig.widgets.vps.metrics;
  const anyVisible = vis.cpu || vis.ram || vis.disk || vis.network || vis.ping || vis.services;
  const servers = snapshot.data?.servers ?? [];
  const server =
    servers.find((s) => s.serverId === activeConfig.settings.vps.selectedServerId) ?? servers[0];

  return (
    <GlassCard testId="widget-vps" className="flex flex-col justify-between h-full">
      <div className="mb-2.5 flex items-center justify-between gap-2 min-w-0">
        <div className="flex items-baseline gap-2 min-w-0">
          <span className="text-[14px] font-semibold shrink-0" style={{ color: 'var(--text-primary)' }}>
            VPS
          </span>
          {server && (
            <span
              className="text-[12px] truncate"
              style={{ color: 'var(--text-muted)' }}
              title={`${server.name} · ${server.osLabel ?? ''}`}
            >
              {server.name}
              {server.osLabel ? ` · ${server.osLabel}` : ''}
            </span>
          )}
        </div>
        {server ? (
          <StatusPill tone={server.online ? 'green' : 'red'} dot>
            {server.online ? formatUptime(server.uptimeSeconds) : 'Offline'}
          </StatusPill>
        ) : (
          <StatusPill tone="neutral">Unconfigured</StatusPill>
        )}
      </div>

      {!server ? (
        <WidgetStateBanner
          status={snapshot.status}
          message={snapshot.message || 'Add a VPS agent URL & Bearer token in Customize.'}
          updatedAt={snapshot.updatedAt}
          onRetry={servers.length > 0 ? () => void refreshWidget('vps') : undefined}
          onConfigure={openDrawer}
        />
      ) : !anyVisible ? (
        <CollapsedModuleNotice name="VPS" onConfigure={openDrawer} />
      ) : (
        <div className="flex flex-1 flex-col justify-between gap-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-start">
            {vis.cpu && (
              <div className="min-w-0 flex flex-col gap-1.5">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-[12px]" style={{ color: 'var(--text-secondary)' }}>
                    CPU{server.vcpuCount ? ` · ${server.vcpuCount} vCPU` : ''}
                  </span>
                  <span
                    className="text-[14px] font-semibold tabular-nums"
                    style={{ color: 'var(--accent-blue)' }}
                  >
                    {server.cpuPercent !== null ? `${Math.round(server.cpuPercent)}%` : '–'}
                  </span>
                </div>
                <Sparkline values={server.cpuHistory} height={44} />
                <div className="text-[12px] tabular-nums" style={{ color: 'var(--text-muted)' }}>
                  {server.loadAverage
                    ? server.loadAverage.map((v) => v.toFixed(2)).join('  ')
                    : '–  –  –'}
                </div>
              </div>
            )}

            <div className="min-w-0 flex flex-col gap-2.5">
              {vis.ram && (
                <div>
                  <div className="mb-1 flex items-center justify-between text-[12px]">
                    <span style={{ color: 'var(--text-secondary)' }}>RAM</span>
                    <span className="font-semibold tabular-nums" style={{ color: 'var(--text-primary)' }}>
                      {server.ramUsedGb !== null && server.ramTotalGb !== null
                        ? `${formatBytesGb(server.ramUsedGb)}/${formatBytesGb(server.ramTotalGb)} GB`
                        : '–'}
                    </span>
                  </div>
                  <QuotaProgressBar
                    percent={
                      server.ramUsedGb !== null && server.ramTotalGb
                        ? (server.ramUsedGb / server.ramTotalGb) * 100
                        : 0
                    }
                    color="var(--accent-violet)"
                    height={5}
                    label="VPS RAM usage"
                  />
                </div>
              )}

              {vis.disk && (
                <div>
                  <div className="mb-1 flex items-center justify-between text-[12px]">
                    <span style={{ color: 'var(--text-secondary)' }}>Disk</span>
                    <span className="font-semibold tabular-nums" style={{ color: 'var(--text-primary)' }}>
                      {server.diskUsedGb !== null && server.diskTotalGb !== null
                        ? `${formatBytesGb(server.diskUsedGb)}/${formatBytesGb(server.diskTotalGb)} GB`
                        : '–'}
                    </span>
                  </div>
                  <QuotaProgressBar
                    percent={
                      server.diskUsedGb !== null && server.diskTotalGb
                        ? (server.diskUsedGb / server.diskTotalGb) * 100
                        : 0
                    }
                    color="var(--accent-green)"
                    height={5}
                    label="VPS disk usage"
                  />
                </div>
              )}

              {vis.network && (
                <div className="flex items-center justify-between text-[12px] tabular-nums">
                  <span style={{ color: 'var(--text-secondary)' }}>Network</span>
                  <span style={{ color: 'var(--text-primary)' }}>
                    ↓ {formatBytesRate(server.netRxBytesPerSec)} · ↑ {formatBytesRate(server.netTxBytesPerSec)}
                  </span>
                </div>
              )}

              {vis.ping && (
                <div className="flex items-center justify-between text-[12px] tabular-nums">
                  <span style={{ color: 'var(--text-secondary)' }}>Ping</span>
                  <span className="font-semibold" style={{ color: 'var(--text-primary)' }}>
                    {server.pingMs !== null ? `${Math.round(server.pingMs)}ms` : '–'}
                  </span>
                </div>
              )}
            </div>
          </div>

          {vis.services && server.services.length > 0 && (
            <div
              className="mt-auto pt-2.5 flex flex-wrap items-center gap-1.5"
              style={{ borderTop: '1px solid var(--divider)' }}
            >
              {server.services.map((svc) => (
                <StatusPill
                  key={svc.name}
                  dot
                  tone={svc.status === 'active' ? 'green' : svc.status === 'failed' ? 'red' : 'amber'}
                >
                  {svc.name}
                </StatusPill>
              ))}
            </div>
          )}

          {!server.online && server.statusMessage && (
            <WidgetStateBanner
              status={server.status}
              message={server.statusMessage}
              updatedAt={server.updatedAt}
              onRetry={() => void refreshWidget('vps')}
            />
          )}
        </div>
      )}
    </GlassCard>
  );
}
