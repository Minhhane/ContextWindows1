import { useEffect, useState } from 'react';
import { GlassCard } from '../../components/ui/GlassCard';
import { StatusPill } from '../../components/ui/StatusPill';
import { QuotaProgressBar } from '../../components/ui/QuotaProgressBar';
import { CollapsedModuleNotice } from '../../components/ui/WidgetStateShell';
import { deriveCityAndOffset } from '../../lib/formatters';
import { useDashboardStore } from '../../dashboard/store';

export function ClockWidget() {
  const activeConfig = useDashboardStore((s) => s.draftConfig ?? s.config);
  const openDrawer = useDashboardStore((s) => s.openDrawer);
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const vis = activeConfig.widgets.clock.metrics;
  const { timezone, hourFormat } = activeConfig.settings.clock;
  const anyVisible = vis.seconds || vis.date || vis.dayProgress;

  const { city, offsetLabel, period } = deriveCityAndOffset(timezone, now);

  let hourText = '00';
  let minuteText = '00';
  let secondText = '00';
  let ampm = '';
  let weekdayText = '';
  let dateText = '';
  let dayPercent = 0;

  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: timezone,
      hour12: hourFormat === '12h',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    }).formatToParts(now);
    hourText = parts.find((p) => p.type === 'hour')?.value ?? '00';
    minuteText = parts.find((p) => p.type === 'minute')?.value ?? '00';
    secondText = parts.find((p) => p.type === 'second')?.value ?? '00';
    ampm = parts.find((p) => p.type === 'dayPeriod')?.value ?? '';

    const p24 = new Intl.DateTimeFormat('en-US', {
      timeZone: timezone,
      hour12: false,
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    }).formatToParts(now);
    const h24 = Number(p24.find((p) => p.type === 'hour')?.value ?? 0) % 24;
    const m24 = Number(p24.find((p) => p.type === 'minute')?.value ?? 0);
    const s24 = Number(p24.find((p) => p.type === 'second')?.value ?? 0);
    dayPercent = Math.round(((h24 * 3600 + m24 * 60 + s24) / 86400) * 100);

    weekdayText = new Intl.DateTimeFormat('en-US', {
      timeZone: timezone,
      weekday: 'long',
    }).format(now);
    dateText = new Intl.DateTimeFormat('en-GB', {
      timeZone: timezone,
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(now);
  } catch {
    hourText = String(now.getHours()).padStart(2, '0');
    minuteText = String(now.getMinutes()).padStart(2, '0');
    secondText = String(now.getSeconds()).padStart(2, '0');
  }

  return (
    <GlassCard testId="widget-clock" className="flex flex-col justify-between h-full">
      <div className="flex items-center justify-between gap-2">
        <span
          className="text-[12px] font-medium truncate"
          style={{ color: 'var(--text-secondary)' }}
          title={`${timezone}`}
        >
          {city} · {offsetLabel}
        </span>
        <StatusPill tone="neutral">{period}</StatusPill>
      </div>

      <div className="my-auto py-3">
        <div className="mb-2 flex items-baseline gap-1.5">
          <span
            className="font-bold leading-none tracking-[-0.03em] tabular-nums"
            style={{ fontSize: 'clamp(2.85rem, 3.8vw, 3.75rem)', color: 'var(--text-primary)' }}
          >
            {hourText}:{minuteText}
          </span>
          {vis.seconds && (
            <span
              className="text-[20px] font-semibold tabular-nums leading-none"
              style={{ color: 'var(--accent-blue)' }}
            >
              :{secondText}
            </span>
          )}
          {hourFormat === '12h' && ampm && (
            <span className="text-[13px] font-medium ml-0.5" style={{ color: 'var(--text-muted)' }}>
              {ampm}
            </span>
          )}
        </div>

        {vis.date && (
          <div>
            <div className="text-[14px] font-semibold leading-tight" style={{ color: 'var(--text-primary)' }}>
              {weekdayText}
            </div>
            <div className="text-[12px] leading-snug" style={{ color: 'var(--text-muted)' }}>
              {dateText}
            </div>
          </div>
        )}
      </div>

      {vis.dayProgress && (
        <div className="mt-auto pt-1">
          <div className="mb-1 flex items-center justify-between text-[12px]">
            <span style={{ color: 'var(--text-secondary)' }}>Day progress</span>
            <span className="font-semibold tabular-nums" style={{ color: 'var(--text-primary)' }}>
              {dayPercent}%
            </span>
          </div>
          <QuotaProgressBar
            percent={dayPercent}
            color="var(--accent-blue)"
            height={5}
            label="Day progress"
          />
        </div>
      )}

      {!anyVisible && <CollapsedModuleNotice name="Clock" onConfigure={openDrawer} />}
    </GlassCard>
  );
}
