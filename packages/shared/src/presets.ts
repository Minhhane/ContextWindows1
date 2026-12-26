import type { PresetId, WidgetId } from './types.js';
import type { DashboardConfig } from './schemas.js';

export type PresetDefinition = {
  id: Exclude<PresetId, 'custom'>;
  label: string;
  description: string;
  widgets: DashboardConfig['widgets'];
};

export const PRESETS: Record<Exclude<PresetId, 'custom'>, PresetDefinition> = {
  reference: {
    id: 'reference',
    label: 'Reference',
    description: 'Matches the 3-zone reference layout and density.',
    widgets: {
      clock: { visible: true, metrics: { seconds: true, date: true, dayProgress: true } },
      weather: { visible: true, metrics: { humidity: true, wind: true, uv: true } },
      pomodoro: { visible: true, metrics: { sessions: true, controls: true } },
      'ai-usage': {
        visible: true,
        metrics: {
          claude: true,
          codex: true,
          antigravity: true,
          progress: true,
          resetTime: true,
          sessionDetail: true,
        },
      },
      computer: {
        visible: true,
        metrics: {
          cpu: true,
          ram: true,
          gpu: true,
          temperature: true,
          storage: true,
          network: true,
          uptime: true,
        },
      },
      vps: {
        visible: true,
        metrics: {
          cpu: true,
          ram: true,
          disk: true,
          network: false,
          ping: true,
          services: true,
        },
      },
    },
  },
  minimal: {
    id: 'minimal',
    label: 'Minimal',
    description: 'Calm focus view: Clock, Pomodoro, and headline AI quota.',
    widgets: {
      clock: { visible: true, metrics: { seconds: false, date: true, dayProgress: true } },
      weather: { visible: false, metrics: { humidity: false, wind: false, uv: false } },
      pomodoro: { visible: true, metrics: { sessions: true, controls: true } },
      'ai-usage': {
        visible: true,
        metrics: {
          claude: true,
          codex: false,
          antigravity: true,
          progress: true,
          resetTime: true,
          sessionDetail: false,
        },
      },
      computer: {
        visible: false,
        metrics: {
          cpu: true,
          ram: true,
          gpu: false,
          temperature: false,
          storage: false,
          network: false,
          uptime: false,
        },
      },
      vps: {
        visible: false,
        metrics: {
          cpu: true,
          ram: true,
          disk: true,
          network: false,
          ping: true,
          services: false,
        },
      },
    },
  },
  developer: {
    id: 'developer',
    label: 'Developer',
    description: 'AI Usage + Computer + VPS front and center.',
    widgets: {
      clock: { visible: true, metrics: { seconds: true, date: false, dayProgress: false } },
      weather: { visible: false, metrics: { humidity: false, wind: false, uv: false } },
      pomodoro: { visible: true, metrics: { sessions: true, controls: true } },
      'ai-usage': {
        visible: true,
        metrics: {
          claude: true,
          codex: true,
          antigravity: true,
          progress: true,
          resetTime: true,
          sessionDetail: true,
        },
      },
      computer: {
        visible: true,
        metrics: {
          cpu: true,
          ram: true,
          gpu: true,
          temperature: true,
          storage: true,
          network: true,
          uptime: true,
        },
      },
      vps: {
        visible: true,
        metrics: {
          cpu: true,
          ram: true,
          disk: true,
          network: true,
          ping: true,
          services: true,
        },
      },
    },
  },
  full: {
    id: 'full',
    label: 'Full',
    description: 'Every module and every supported metric enabled.',
    widgets: {
      clock: { visible: true, metrics: { seconds: true, date: true, dayProgress: true } },
      weather: { visible: true, metrics: { humidity: true, wind: true, uv: true } },
      pomodoro: { visible: true, metrics: { sessions: true, controls: true } },
      'ai-usage': {
        visible: true,
        metrics: {
          claude: true,
          codex: true,
          antigravity: true,
          progress: true,
          resetTime: true,
          sessionDetail: true,
        },
      },
      computer: {
        visible: true,
        metrics: {
          cpu: true,
          ram: true,
          gpu: true,
          temperature: true,
          storage: true,
          network: true,
          uptime: true,
        },
      },
      vps: {
        visible: true,
        metrics: {
          cpu: true,
          ram: true,
          disk: true,
          network: true,
          ping: true,
          services: true,
        },
      },
    },
  },
};

export function cloneWidgets(
  widgets: DashboardConfig['widgets'],
): DashboardConfig['widgets'] {
  const result = {} as DashboardConfig['widgets'];
  for (const key of Object.keys(widgets) as WidgetId[]) {
    result[key] = {
      visible: widgets[key].visible,
      metrics: { ...widgets[key].metrics },
    };
  }
  return result;
}

export function createDefaultConfig(): DashboardConfig {
  return {
    schemaVersion: 1,
    activePreset: 'reference',
    theme: 'dark',
    demoMode: false,
    widgets: cloneWidgets(PRESETS.reference.widgets),
    settings: {
      clock: {
        timezone: 'Asia/Ho_Chi_Minh',
        hourFormat: '24h',
      },
      weather: {
        locationName: 'Ho Chi Minh City',
        latitude: 10.8231,
        longitude: 106.6297,
        unit: 'C',
      },
      pomodoro: {
        focusMinutes: 25,
        shortBreakMinutes: 5,
        longBreakMinutes: 15,
        cyclesBeforeLongBreak: 4,
        soundEnabled: true,
        autoStartNext: false,
      },
      aiUsage: {
        pollIntervalSec: 45,
        antigravityGroupId: 'lowest',
      },
      computer: {
        pollIntervalSec: 3,
      },
      vps: {
        selectedServerId: null,
        servers: [],
      },
    },
  };
}

export function applyPreset(
  config: DashboardConfig,
  presetId: Exclude<PresetId, 'custom'>,
): DashboardConfig {
  return {
    ...config,
    activePreset: presetId,
    widgets: cloneWidgets(PRESETS[presetId].widgets),
  };
}
