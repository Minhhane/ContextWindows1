import type { CSSProperties } from 'react';
import { useDashboardStore } from '../dashboard/store';
import { ClockWidget } from '../widgets/clock/ClockWidget';
import { WeatherWidget } from '../widgets/weather/WeatherWidget';
import { PomodoroWidget } from '../widgets/pomodoro/PomodoroWidget';
import { AiUsageWidget } from '../widgets/ai-usage/AiUsageWidget';
import { ComputerWidget } from '../widgets/computer/ComputerWidget';
import { VpsWidget } from '../widgets/vps/VpsWidget';

export function DashboardGrid() {
  const activeConfig = useDashboardStore((s) => s.draftConfig ?? s.config);
  const w = activeConfig.widgets;

  const showLeft = w.clock.visible || w.weather.visible || w.pomodoro.visible;
  const showCenter = w['ai-usage'].visible;
  const showRight = w.computer.visible || w.vps.visible;

  const trackDefs: string[] = [];
  if (showLeft) trackDefs.push('minmax(255px, 1fr)');
  if (showCenter) trackDefs.push('minmax(360px, 1.55fr)');
  if (showRight) trackDefs.push('minmax(380px, 1.75fr)');

  const gridStyle = {
    '--pd-grid-cols': trackDefs.length > 0 ? trackDefs.join(' ') : '1fr',
  } as CSSProperties;

  if (!showLeft && !showCenter && !showRight) {
    return (
      <div className="glass-panel mx-auto flex max-w-md flex-col items-center gap-3 p-8 text-center">
        <p className="text-[14px] font-medium" style={{ color: 'var(--text-primary)' }}>
          All widgets are hidden
        </p>
        <p className="text-[12px]" style={{ color: 'var(--text-muted)' }}>
          Open Customize to turn modules back on or choose a preset.
        </p>
      </div>
    );
  }

  return (
    <div
      data-testid="dashboard-grid"
      className="dashboard-grid dashboard-grid-fill"
      style={gridStyle}
    >
      {showLeft && (
        <div data-zone="left" className="flex flex-col gap-3 min-w-0">
          {w.clock.visible && (
            <div className="flex-[1.3]">
              <ClockWidget />
            </div>
          )}
          {w.weather.visible && (
            <div className="flex-[0.85]">
              <WeatherWidget />
            </div>
          )}
          {w.pomodoro.visible && (
            <div className="flex-[0.95]">
              <PomodoroWidget />
            </div>
          )}
        </div>
      )}

      {showCenter && (
        <div
          data-zone="center"
          className={`flex flex-col min-w-0 ${showLeft && showRight ? 'zone-center-tablet-span' : ''}`}
        >
          <AiUsageWidget />
        </div>
      )}

      {showRight && (
        <div data-zone="right" className="flex flex-col gap-3 min-w-0">
          {w.computer.visible && (
            <div className="flex-[1.12]">
              <ComputerWidget />
            </div>
          )}
          {w.vps.visible && (
            <div className="flex-1">
              <VpsWidget />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
