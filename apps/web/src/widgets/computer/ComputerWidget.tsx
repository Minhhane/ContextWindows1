import { ArrowDown, ArrowUp } from 'lucide-react';
import { GlassCard } from '../../components/ui/GlassCard';
import { StatusPill } from '../../components/ui/StatusPill';
import { MetricRing } from '../../components/ui/MetricRing';
import { QuotaProgressBar } from '../../components/ui/QuotaProgressBar';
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

export function ComputerWidget() {
  const activeConfig = useDashboardStore((s) => s.draftConfig ?? s.config);
  const snapshot = useDashboardStore((s) => s.getEffectiveSnapshots().computer);
  const refreshWidget = useDashboardStore((s) => s.refreshWidget);
  const openDrawer = useDashboardStore((s) => s.openDrawer);

  const vis = activeConfig.widgets.computer.metrics;
  const data = snapshot.data;

  const anyRing = vis.cpu || vis.ram || vis.gpu || vis.temperature;
  const anyFooter = vis.storage || vis.network || vis.uptime;
  const primaryDrive = data?.drives[0];

  return (
    <GlassCard testId="widget-computer" className="flex flex-col justify-between h-full">
      <div className="mb-3 flex items-center justify-between gap-2 min-w-0">
        <div className="flex items-baseline gap-2 min-w-0">
          <span className="text-[14px] font-semibold shrink-0" style={{ color: 'var(--text-primary)' }}>
            Computer
          </span>
          {data && (
            <span
              className="text-[12px] truncate"
              style={{ color: 'var(--text-muted)' }}
              title={`${data.hostname} · ${data.osLabel}`}
            >
              {data.hostname} · {data.osLabel}
            </span>
          )}
        </div>
        <StatusPill tone={data?.online ? 'green' : snapshot.status === 'stale' ? 'amber' : 'red'} dot>
          {data?.online ? 'Online' : snapshot.status === 'stale' ? 'Syncing' : 'Offline'}
        </StatusPill>
      </div>

      {!data ? (
        <WidgetStateBanner
          status={snapshot.status}
          message={snapshot.message}
          updatedAt={snapshot.updatedAt}
          onRetry={() => void refreshWidget('computer')}
        />
      ) : !anyRing && !anyFooter ? (
        <CollapsedModuleNotice name="Computer" onConfigure={openDrawer} />
      ) : (
        <div className="flex flex-1 flex-col justify-between gap-3">
          {anyRing && (
            <div className="my-auto grid grid-cols-2 sm:grid-cols-4 gap-3 items-start py-2">
              {vis.cpu && (
                <MetricRing
                  percent={data.cpuPercent}
                  valueText={data.cpuPercent !== null ? `${Math.round(data.cpuPercent)}%` : '–'}
                  label="CPU"
                  sublabel={
                    data.cpuSpeedGhz !== null ? `${data.cpuSpeedGhz.toFixed(1)} GHz` : data.cpuModel ?? '–'
                  }
                  color="var(--accent-blue)"
                  title={data.cpuModel ?? 'CPU'}
                />
              )}
              {vis.ram && (
                <MetricRing
                  percent={data.ramPercent}
                  valueText={data.ramPercent !== null ? `${Math.round(data.ramPercent)}%` : '–'}
                  label="RAM"
                  sublabel={
                    data.ramUsedGb !== null && data.ramTotalGb !== null
                      ? `${formatBytesGb(data.ramUsedGb)}/${formatBytesGb(data.ramTotalGb)}G`
                      : '–'
                  }
                  color="var(--accent-violet)"
                />
              )}
              {vis.gpu && (
                <MetricRing
                  percent={data.gpuPercent}
                  valueText={data.gpuPercent !== null ? `${Math.round(data.gpuPercent)}%` : '–'}
                  label="GPU"
                  sublabel={
                    data.gpuMemUsedGb !== null && data.gpuMemTotalGb !== null
                      ? `${formatBytesGb(data.gpuMemUsedGb)}/${formatBytesGb(data.gpuMemTotalGb)}G`
                      : data.gpuMemType === 'shared'
                        ? 'Shared mem'
                        : '–'
                  }
                  color="var(--accent-green)"
                  title={
                    data.gpuName
                      ? `${data.gpuName} (${data.gpuMemType === 'shared' ? 'Shared GPU memory' : 'Dedicated VRAM'})`
                      : 'GPU'
                  }
                />
              )}
              {vis.temperature && (
                <MetricRing
                  percent={data.tempC !== null ? Math.min(100, data.tempC) : null}
                  valueText={data.tempC !== null ? `${Math.round(data.tempC)}°` : '–'}
                  label="Temperature"
                  sublabel={data.tempC !== null ? 'CPU' : 'Unsupported'}
                  color="var(--accent-amber)"
                  title={
                    data.tempC !== null
                      ? `Source: ${data.tempSource ?? 'sensor'}`
                      : 'Windows non-admin blocks ACPI CPU temp. Run LibreHardwareMonitor for live temp.'
                  }
                />
              )}
            </div>
          )}

          {anyFooter && (
            <div
              className="mt-auto pt-3 pb-1 grid grid-cols-1 sm:grid-cols-3 gap-3 items-start"
              style={{ borderTop: '1px solid var(--divider)' }}
            >
              {vis.storage && (
                <div className="min-w-0">
                  <div className="mb-1 flex items-center justify-between gap-1 text-[12px]">
                    <span className="truncate" style={{ color: 'var(--text-secondary)' }}>
                      Drive {primaryDrive?.mount ?? '–'}
                    </span>
                    <span className="font-semibold tabular-nums shrink-0" style={{ color: 'var(--text-primary)' }}>
                      {primaryDrive
                        ? `${Math.round(primaryDrive.usedGb)}/${Math.round(primaryDrive.totalGb)}G`
                        : '–'}
                    </span>
                  </div>
                  <QuotaProgressBar
                    percent={primaryDrive?.usedPercent ?? 0}
                    color="var(--accent-blue)"
                    height={5}
                    label="Primary drive usage"
                  />
                  {data.drives.length > 1 && (
                    <div className="mt-1 text-[12px] truncate tabular-nums" style={{ color: 'var(--text-muted)' }}>
                      {data.drives
                        .slice(1, 3)
                        .map((d) => `${d.mount} ${Math.round(d.usedGb)}/${Math.round(d.totalGb)}G`)
                        .join(' · ')}
                    </div>
                  )}
                </div>
              )}

              {vis.network && (
                <div className="min-w-0">
                  <div className="mb-0.5 text-[12px]" style={{ color: 'var(--text-secondary)' }}>
                    Network
                  </div>
                  <div className="flex flex-col gap-0.5 text-[12px] font-medium tabular-nums">
                    <span className="inline-flex items-center gap-1" style={{ color: 'var(--accent-green)' }}>
                      <ArrowDown className="h-3 w-3 shrink-0" />
                      {formatBytesRate(data.netDownBytesPerSec)}
                    </span>
                    <span className="inline-flex items-center gap-1" style={{ color: 'var(--claude)' }}>
                      <ArrowUp className="h-3 w-3 shrink-0" />
                      {formatBytesRate(data.netUpBytesPerSec)}
                    </span>
                  </div>
                </div>
              )}

              {vis.uptime && (
                <div className="min-w-0 sm:text-right">
                  <div className="mb-0.5 text-[12px]" style={{ color: 'var(--text-secondary)' }}>
                    Uptime
                  </div>
                  <div className="text-[13px] font-semibold tabular-nums" style={{ color: 'var(--text-primary)' }}>
                    {formatUptime(data.uptimeSeconds)}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </GlassCard>
  );
}
