import { useEffect } from 'react';
import { MotionConfig } from 'framer-motion';
import { TopBar } from './TopBar';
import { DashboardGrid } from '../dashboard/DashboardGrid';
import { CustomizeDrawer } from '../features/customize/CustomizeDrawer';
import { useDashboardStore } from '../dashboard/store';
import { usePomodoroStore } from '../widgets/pomodoro/pomodoroStore';

export function App() {
  const bootstrap = useDashboardStore((s) => s.bootstrap);
  const connectSse = useDashboardStore((s) => s.connectSse);
  const theme = useDashboardStore((s) => (s.draftConfig ?? s.config).theme);
  const pomodoroSettings = useDashboardStore((s) => (s.draftConfig ?? s.config).settings.pomodoro);
  const tickPomodoro = usePomodoroStore((s) => s.tick);

  useEffect(() => {
    void bootstrap();
    const disconnect = connectSse();
    return disconnect;
  }, [bootstrap, connectSse]);

  // Keep Pomodoro counting even when the widget card is hidden
  useEffect(() => {
    const id = window.setInterval(() => tickPomodoro(pomodoroSettings), 500);
    return () => window.clearInterval(id);
  }, [tickPomodoro, pomodoroSettings]);

  // Sync theme attribute (dark / light / system)
  useEffect(() => {
    const apply = () => {
      const resolved =
        theme === 'system'
          ? window.matchMedia('(prefers-color-scheme: light)').matches
            ? 'light'
            : 'dark'
          : theme;
      document.documentElement.setAttribute('data-theme', resolved);
    };
    apply();
    if (theme === 'system') {
      const mq = window.matchMedia('(prefers-color-scheme: light)');
      mq.addEventListener('change', apply);
      return () => mq.removeEventListener('change', apply);
    }
    return undefined;
  }, [theme]);

  return (
    <MotionConfig reducedMotion="user">
      <main className="dashboard-shell-desktop p-4">
        <TopBar />
        <DashboardGrid />
        <CustomizeDrawer />
      </main>
    </MotionConfig>
  );
}
