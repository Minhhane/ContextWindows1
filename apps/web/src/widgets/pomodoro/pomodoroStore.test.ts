import { describe, expect, it } from 'vitest';
import { computeRemainingMs } from './pomodoroStore.js';

describe('Pomodoro drift-free recovery', () => {
  it('computes exact remaining ms from endsAt after simulated tab sleep / reload', () => {
    const start = 1_700_000_000_000;
    const state = {
      phase: 'focus' as const,
      running: true,
      endsAt: start + 25 * 60_000,
      remainingMs: 25 * 60_000,
      completedSessions: 0,
    };

    // Simulate 10 minutes elapsed while tab was asleep or reloaded
    expect(computeRemainingMs(state, start + 10 * 60_000)).toBe(15 * 60_000);
    // Simulate past end time -> clamps cleanly to 0
    expect(computeRemainingMs(state, start + 30 * 60_000)).toBe(0);
  });

  it('returns stored remainingMs when paused', () => {
    const state = {
      phase: 'focus' as const,
      running: false,
      endsAt: null,
      remainingMs: 12 * 60_000,
      completedSessions: 1,
    };
    expect(computeRemainingMs(state, 1_700_099_999_999)).toBe(12 * 60_000);
  });
});
