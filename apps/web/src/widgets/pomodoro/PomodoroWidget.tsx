import { Pause, Play, RotateCcw } from 'lucide-react';
import { GlassCard } from '../../components/ui/GlassCard';
import { useDashboardStore } from '../../dashboard/store';
import { usePomodoroStore, type PomodoroPhase } from './pomodoroStore';

const PHASE_LABEL: Record<PomodoroPhase, string> = {
  focus: 'Focus',
  shortBreak: 'Short break',
  longBreak: 'Long break',
};

export function PomodoroWidget() {
  const activeConfig = useDashboardStore((s) => s.draftConfig ?? s.config);
  const settings = activeConfig.settings.pomodoro;
  const vis = activeConfig.widgets.pomodoro.metrics;

  const phase = usePomodoroStore((s) => s.phase);
  const running = usePomodoroStore((s) => s.running);
  const displayRemainingMs = usePomodoroStore((s) => s.displayRemainingMs);
  const completedSessions = usePomodoroStore((s) => s.completedSessions);
  const toggle = usePomodoroStore((s) => s.toggle);
  const reset = usePomodoroStore((s) => s.reset);
  const setPhase = usePomodoroStore((s) => s.setPhase);

  const totalSec = Math.ceil(displayRemainingMs / 1000);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;

  return (
    <GlassCard testId="widget-pomodoro" className="flex flex-col justify-between h-full">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[14px] font-semibold" style={{ color: 'var(--text-primary)' }}>
          Pomodoro
        </span>
        {vis.sessions && (
          <span className="text-[12px] font-medium tabular-nums" style={{ color: 'var(--text-muted)' }}>
            {completedSessions}/{settings.cyclesBeforeLongBreak}
          </span>
        )}
      </div>

      <div className="mt-1.5 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div
            className="font-bold leading-none tabular-nums tracking-[-0.02em]"
            style={{ fontSize: 'clamp(1.9rem, 2.6vw, 2.35rem)', color: 'var(--text-primary)' }}
          >
            {String(mins).padStart(2, '0')}:{String(secs).padStart(2, '0')}
          </div>
          <div className="mt-1 flex items-center gap-1.5 text-[12px]" style={{ color: 'var(--text-muted)' }}>
            <span>
              {PHASE_LABEL[phase]} · {running ? 'running' : 'remaining'}
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => toggle(settings)}
          aria-label={running ? 'Pause Pomodoro' : 'Start Pomodoro'}
          className="focus-ring flex h-12 w-12 shrink-0 items-center justify-center rounded-full cursor-pointer transition-transform duration-150 active:scale-95"
          style={{
            background: 'var(--accent-blue)',
            color: '#061326',
            boxShadow: '0 6px 20px rgba(103, 183, 255, 0.35)',
          }}
        >
          {running ? <Pause className="h-5 w-5 fill-current" /> : <Play className="h-5 w-5 fill-current ml-0.5" />}
        </button>
      </div>

      {vis.controls && (
        <div
          className="mt-2.5 pt-2 flex items-center justify-between gap-1"
          style={{ borderTop: '1px solid var(--divider)' }}
        >
          <div className="flex items-center gap-1">
            {(['focus', 'shortBreak', 'longBreak'] as PomodoroPhase[]).map((p) => {
              const active = phase === p;
              return (
                <button
                  key={p}
                  type="button"
                  onClick={() => setPhase(p, settings)}
                  className="focus-ring rounded-md px-2 py-0.5 text-[12px] font-medium cursor-pointer transition"
                  style={{
                    background: active ? 'rgba(103, 183, 255, 0.16)' : 'transparent',
                    color: active ? 'var(--accent-blue)' : 'var(--text-muted)',
                  }}
                >
                  {p === 'focus' ? 'Focus' : p === 'shortBreak' ? 'Short' : 'Long'}
                </button>
              );
            })}
          </div>
          <button
            type="button"
            onClick={() => reset(settings)}
            aria-label="Reset Pomodoro"
            title="Reset timer"
            className="focus-ring rounded-md p-1 cursor-pointer transition hover:opacity-90"
            style={{ color: 'var(--text-muted)' }}
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </GlassCard>
  );
}
