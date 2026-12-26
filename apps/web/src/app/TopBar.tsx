import { Monitor, Moon, SlidersHorizontal, Sun } from 'lucide-react';
import type { ThemeMode } from '@pd/shared';
import { StatusPill } from '../components/ui/StatusPill';
import { useDashboardStore } from '../dashboard/store';

export function TopBar() {
  const connectionState = useDashboardStore((s) => s.connectionState);
  const demoPreview = useDashboardStore((s) => s.demoPreview);
  const toggleDemoPreview = useDashboardStore((s) => s.toggleDemoPreview);
  const theme = useDashboardStore((s) => (s.draftConfig ?? s.config).theme);
  const setThemeImmediate = useDashboardStore((s) => s.setThemeImmediate);
  const openDrawer = useDashboardStore((s) => s.openDrawer);

  const cycleTheme = () => {
    const order: ThemeMode[] = ['dark', 'light', 'system'];
    const next = order[(order.indexOf(theme) + 1) % order.length] ?? 'dark';
    void setThemeImmediate(next);
  };

  return (
    <header className="mx-auto mb-3 flex w-full max-w-[1600px] items-center justify-between gap-2">
      <div className="flex items-center gap-2.5 min-w-0">
        <div
          className="h-2.5 w-2.5 rounded-full shrink-0"
          style={{
            background: 'linear-gradient(135deg, var(--accent-blue), var(--accent-violet))',
            boxShadow: '0 0 12px rgba(103, 183, 255, 0.5)',
          }}
          aria-hidden="true"
        />
        <h1 className="text-[14px] font-semibold tracking-tight truncate" style={{ color: 'var(--text-primary)' }}>
          Personal Dashboard
        </h1>
        <StatusPill
          dot
          tone={
            connectionState === 'connected'
              ? 'green'
              : connectionState === 'connecting'
                ? 'amber'
                : 'red'
          }
          className="hidden sm:inline-flex"
        >
          {connectionState === 'connected'
            ? 'Live'
            : connectionState === 'connecting'
              ? 'Connecting'
              : 'Offline'}
        </StatusPill>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={toggleDemoPreview}
          aria-pressed={demoPreview}
          className="focus-ring inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[12px] font-medium cursor-pointer transition"
          style={{
            background: demoPreview ? 'rgba(245, 196, 81, 0.16)' : 'var(--glass-fill-soft)',
            border: `1px solid ${demoPreview ? 'rgba(245, 196, 81, 0.45)' : 'var(--glass-border)'}`,
            color: demoPreview ? 'var(--accent-amber)' : 'var(--text-secondary)',
          }}
          title="Toggle sample DEMO data preview"
        >
          <span
            className="h-1.5 w-1.5 rounded-full"
            style={{ backgroundColor: demoPreview ? 'var(--accent-amber)' : 'var(--text-muted)' }}
          />
          {demoPreview ? 'DEMO' : 'Demo'}
        </button>

        <button
          type="button"
          onClick={cycleTheme}
          aria-label={`Switch theme (current: ${theme})`}
          title={`Theme: ${theme}`}
          className="focus-ring inline-flex h-8 w-8 items-center justify-center rounded-full cursor-pointer transition hover:opacity-90"
          style={{
            background: 'var(--glass-fill-soft)',
            border: '1px solid var(--glass-border)',
            color: 'var(--text-secondary)',
          }}
        >
          {theme === 'dark' ? (
            <Moon className="h-4 w-4" />
          ) : theme === 'light' ? (
            <Sun className="h-4 w-4" />
          ) : (
            <Monitor className="h-4 w-4" />
          )}
        </button>

        <button
          type="button"
          onClick={openDrawer}
          data-testid="customize-button"
          className="focus-ring inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[12px] font-semibold cursor-pointer transition hover:opacity-90"
          style={{
            background: 'var(--glass-fill)',
            border: '1px solid var(--glass-border-strong)',
            color: 'var(--text-primary)',
          }}
        >
          <SlidersHorizontal className="h-3.5 w-3.5" />
          <span>Customize</span>
        </button>
      </div>
    </header>
  );
}
