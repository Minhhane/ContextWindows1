import { create } from 'zustand';

export type PomodoroPhase = 'focus' | 'shortBreak' | 'longBreak';

export interface PomodoroSettingsInput {
  focusMinutes: number;
  shortBreakMinutes: number;
  longBreakMinutes: number;
  cyclesBeforeLongBreak: number;
  soundEnabled: boolean;
  autoStartNext: boolean;
}

interface PersistedPomodoro {
  phase: PomodoroPhase;
  running: boolean;
  endsAt: number | null; // epoch ms when running
  remainingMs: number;
  completedSessions: number;
}

const STORAGE_KEY = 'pd.pomodoro.v1';

function durationForPhase(phase: PomodoroPhase, settings: PomodoroSettingsInput): number {
  if (phase === 'shortBreak') return settings.shortBreakMinutes * 60_000;
  if (phase === 'longBreak') return settings.longBreakMinutes * 60_000;
  return settings.focusMinutes * 60_000;
}

export function computeRemainingMs(state: PersistedPomodoro, now = Date.now()): number {
  if (!state.running || state.endsAt === null) {
    return Math.max(0, state.remainingMs);
  }
  return Math.max(0, state.endsAt - now);
}

function playChime() {
  try {
    const AudioCtx =
      window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(587.33, ctx.currentTime); // D5
    osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.18); // A5
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.65);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.65);
    osc.onended = () => void ctx.close();
  } catch {
    // Ignore autoplay / audio context restrictions
  }
}

function loadInitial(defaults: PomodoroSettingsInput): PersistedPomodoro {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PersistedPomodoro>;
      const phase: PomodoroPhase =
        parsed.phase === 'shortBreak' || parsed.phase === 'longBreak' ? parsed.phase : 'focus';
      const remainingMs =
        typeof parsed.remainingMs === 'number' && parsed.remainingMs >= 0
          ? parsed.remainingMs
          : durationForPhase(phase, defaults);
      return {
        phase,
        running: Boolean(parsed.running && typeof parsed.endsAt === 'number'),
        endsAt: typeof parsed.endsAt === 'number' ? parsed.endsAt : null,
        remainingMs,
        completedSessions:
          typeof parsed.completedSessions === 'number' && parsed.completedSessions >= 0
            ? parsed.completedSessions
            : 0,
      };
    }
  } catch {
    // Corrupted localStorage falls back cleanly
  }
  return {
    phase: 'focus',
    running: false,
    endsAt: null,
    remainingMs: durationForPhase('focus', defaults),
    completedSessions: 0,
  };
}

function saveState(state: PersistedPomodoro) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore quota errors
  }
}

interface PomodoroStore extends PersistedPomodoro {
  displayRemainingMs: number;
  toggle: (settings: PomodoroSettingsInput) => void;
  reset: (settings: PomodoroSettingsInput) => void;
  setPhase: (phase: PomodoroPhase, settings: PomodoroSettingsInput) => void;
  tick: (settings: PomodoroSettingsInput, now?: number) => void;
}

const DEFAULT_SETTINGS: PomodoroSettingsInput = {
  focusMinutes: 25,
  shortBreakMinutes: 5,
  longBreakMinutes: 15,
  cyclesBeforeLongBreak: 4,
  soundEnabled: true,
  autoStartNext: false,
};

const initial =
  typeof window !== 'undefined'
    ? loadInitial(DEFAULT_SETTINGS)
    : {
        phase: 'focus' as PomodoroPhase,
        running: false,
        endsAt: null,
        remainingMs: 25 * 60_000,
        completedSessions: 0,
      };

export const usePomodoroStore = create<PomodoroStore>((set, get) => ({
  ...initial,
  displayRemainingMs: computeRemainingMs(initial),

  toggle: (settings) => {
    const cur = get();
    const now = Date.now();
    if (cur.running) {
      const rem = computeRemainingMs(cur, now);
      const next: PersistedPomodoro = {
        phase: cur.phase,
        running: false,
        endsAt: null,
        remainingMs: rem,
        completedSessions: cur.completedSessions,
      };
      saveState(next);
      set({ ...next, displayRemainingMs: rem });
    } else {
      const baseRem = cur.remainingMs > 0 ? cur.remainingMs : durationForPhase(cur.phase, settings);
      const next: PersistedPomodoro = {
        phase: cur.phase,
        running: true,
        endsAt: now + baseRem,
        remainingMs: baseRem,
        completedSessions: cur.completedSessions,
      };
      saveState(next);
      set({ ...next, displayRemainingMs: baseRem });
    }
  },

  reset: (settings) => {
    const cur = get();
    const dur = durationForPhase(cur.phase, settings);
    const next: PersistedPomodoro = {
      phase: cur.phase,
      running: false,
      endsAt: null,
      remainingMs: dur,
      completedSessions: cur.completedSessions,
    };
    saveState(next);
    set({ ...next, displayRemainingMs: dur });
  },

  setPhase: (phase, settings) => {
    const cur = get();
    const dur = durationForPhase(phase, settings);
    const next: PersistedPomodoro = {
      phase,
      running: false,
      endsAt: null,
      remainingMs: dur,
      completedSessions: cur.completedSessions,
    };
    saveState(next);
    set({ ...next, displayRemainingMs: dur });
  },

  tick: (settings, now = Date.now()) => {
    const cur = get();
    if (!cur.running || cur.endsAt === null) {
      return;
    }
    const rem = Math.max(0, cur.endsAt - now);
    if (rem > 0) {
      set({ displayRemainingMs: rem });
      return;
    }

    // Completed phase!
    if (settings.soundEnabled && typeof window !== 'undefined') {
      playChime();
    }

    let completedSessions = cur.completedSessions;
    let nextPhase: PomodoroPhase = 'focus';
    if (cur.phase === 'focus') {
      completedSessions += 1;
      nextPhase =
        completedSessions % Math.max(1, settings.cyclesBeforeLongBreak) === 0
          ? 'longBreak'
          : 'shortBreak';
    } else {
      nextPhase = 'focus';
    }

    const nextDur = durationForPhase(nextPhase, settings);
    const next: PersistedPomodoro = {
      phase: nextPhase,
      running: settings.autoStartNext,
      endsAt: settings.autoStartNext ? now + nextDur : null,
      remainingMs: nextDur,
      completedSessions,
    };
    saveState(next);
    set({ ...next, displayRemainingMs: nextDur });
  },
}));
