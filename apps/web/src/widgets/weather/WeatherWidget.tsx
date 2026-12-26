import { Cloud, CloudLightning, CloudRain, CloudSnow, CloudSun, Sun } from 'lucide-react';
import { GlassCard } from '../../components/ui/GlassCard';
import {
  CollapsedModuleNotice,
  WidgetStateBanner,
} from '../../components/ui/WidgetStateShell';
import { useDashboardStore } from '../../dashboard/store';

function WeatherIcon({ code }: { code: number | null }) {
  const cls = 'h-9 w-9 shrink-0';
  if (code === null) return <CloudSun className={cls} style={{ color: 'var(--accent-amber)' }} />;
  if (code === 0) return <Sun className={cls} style={{ color: 'var(--accent-amber)' }} />;
  if (code <= 3) return <CloudSun className={cls} style={{ color: 'var(--accent-amber)' }} />;
  if (code >= 95) return <CloudLightning className={cls} style={{ color: 'var(--accent-amber)' }} />;
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) {
    return <CloudRain className={cls} style={{ color: 'var(--accent-blue)' }} />;
  }
  if (code >= 71 && code <= 77) return <CloudSnow className={cls} style={{ color: 'var(--text-primary)' }} />;
  return <Cloud className={cls} style={{ color: 'var(--text-secondary)' }} />;
}

export function WeatherWidget() {
  const activeConfig = useDashboardStore((s) => s.draftConfig ?? s.config);
  const demoPreview = useDashboardStore((s) => s.demoPreview);
  const snapshot = useDashboardStore((s) => s.getEffectiveSnapshots().weather);
  const refreshWidget = useDashboardStore((s) => s.refreshWidget);
  const openDrawer = useDashboardStore((s) => s.openDrawer);

  const vis = activeConfig.widgets.weather.metrics;
  const anySub = vis.humidity || vis.wind || vis.uv;
  const data = snapshot.data;

  return (
    <GlassCard testId="widget-weather" className="flex flex-col justify-between h-full">
      {!data ? (
        <>
          <div className="mb-2 flex items-center justify-between">
            <span className="text-[14px] font-semibold" style={{ color: 'var(--text-primary)' }}>
              Weather
            </span>
            <span className="text-[12px]" style={{ color: 'var(--text-muted)' }}>
              {activeConfig.settings.weather.locationName || 'Unset'}
            </span>
          </div>
          <WidgetStateBanner
            status={snapshot.status}
            message={snapshot.message}
            updatedAt={snapshot.updatedAt}
            onRetry={() => void refreshWidget('weather')}
            onConfigure={openDrawer}
          />
        </>
      ) : (
        <>
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <WeatherIcon code={data.conditionCode} />
              <span
                className="text-[36px] font-semibold leading-none tabular-nums tracking-[-0.02em]"
                style={{ color: 'var(--text-primary)' }}
              >
                {data.temperature !== null ? `${Math.round(data.temperature)}°` : '–'}
              </span>
            </div>
            <div className="text-right min-w-0">
              <div
                className="text-[13px] font-semibold truncate"
                style={{ color: 'var(--text-primary)' }}
                title={`${data.locationName} · ${data.conditionLabel}`}
              >
                {data.conditionLabel}
              </div>
              <div className="text-[12px] tabular-nums" style={{ color: 'var(--text-muted)' }}>
                H{data.high !== null ? Math.round(data.high) : '–'}° · L
                {data.low !== null ? Math.round(data.low) : '–'}°
              </div>
            </div>
          </div>

          {anySub ? (
            <div
              className="mt-3 pt-2.5 flex items-center justify-between gap-2 text-[12px] tabular-nums"
              style={{ borderTop: '1px solid var(--divider)', color: 'var(--text-muted)' }}
            >
              {vis.humidity && (
                <span>
                  Hum.{' '}
                  <strong className="font-semibold" style={{ color: 'var(--text-primary)' }}>
                    {data.humidityPercent !== null ? `${Math.round(data.humidityPercent)}%` : '–'}
                  </strong>
                </span>
              )}
              {vis.wind && (
                <span>
                  Wind{' '}
                  <strong className="font-semibold" style={{ color: 'var(--text-primary)' }}>
                    {data.windKmh !== null ? `${Math.round(data.windKmh)} km/h` : '–'}
                  </strong>
                </span>
              )}
              {vis.uv && (
                <span>
                  UV{' '}
                  <strong className="font-semibold" style={{ color: 'var(--text-primary)' }}>
                    {data.uvIndex !== null ? Math.round(data.uvIndex) : '–'}
                  </strong>
                </span>
              )}
            </div>
          ) : (
            <div className="mt-2">
              <CollapsedModuleNotice name="Weather" onConfigure={openDrawer} />
            </div>
          )}

          {!demoPreview && snapshot.status === 'stale' && (
            <WidgetStateBanner
              status="stale"
              updatedAt={snapshot.updatedAt}
              onRetry={() => void refreshWidget('weather')}
            />
          )}
        </>
      )}
    </GlassCard>
  );
}
