import { z } from 'zod';
import type { WidgetId, WidgetMeta } from './types.js';

export const StatusSchema = z.enum([
  'ok',
  'stale',
  'rate_limited',
  'auth_required',
  'unsupported',
  'offline',
  'not_configured',
  'error',
  'demo',
]);

export const LimitWindowSchema = z.object({
  usedPercent: z.number().min(0).max(100),
  resetsAt: z.string().nullable(),
  windowMinutes: z.number().positive(),
});

export const VpsServiceStatusSchema = z.object({
  name: z.string().min(1).max(64),
  status: z.enum(['active', 'inactive', 'failed', 'unknown']),
});

export const VpsAgentMetricsSchema = z.object({
  hostname: z.string().min(1),
  osLabel: z.string().nullable(),
  uptimeSeconds: z.number().nonnegative().nullable(),
  vcpuCount: z.number().int().positive().nullable(),
  cpuPercent: z.number().min(0).max(100).nullable(),
  loadAverage: z.tuple([z.number(), z.number(), z.number()]).nullable(),
  ramUsedGb: z.number().nonnegative().nullable(),
  ramTotalGb: z.number().positive().nullable(),
  diskUsedGb: z.number().nonnegative().nullable(),
  diskTotalGb: z.number().positive().nullable(),
  netRxBytesPerSec: z.number().nonnegative().nullable(),
  netTxBytesPerSec: z.number().nonnegative().nullable(),
  services: z.array(VpsServiceStatusSchema).max(20),
  collectedAt: z.string(),
});

export type VpsAgentMetrics = z.infer<typeof VpsAgentMetricsSchema>;

export const VpsServerConfigSchema = z.object({
  id: z.string().min(1).max(64),
  name: z.string().min(1).max(64),
  url: z
    .string()
    .url()
    .refine(
      (u) => u.startsWith('http://') || u.startsWith('https://'),
      'URL must start with http:// or https://',
    ),
  token: z.string().max(256).optional(),
  hasToken: z.boolean().optional(),
  pollIntervalSec: z.number().int().min(5).max(120).default(10),
  enabled: z.boolean().default(true),
});

export type VpsServerConfig = z.infer<typeof VpsServerConfigSchema>;

export const PublicVpsServerConfigSchema = VpsServerConfigSchema.omit({ token: true }).extend({
  hasToken: z.boolean(),
});

export type PublicVpsServerConfig = z.infer<typeof PublicVpsServerConfigSchema>;

export const WidgetVisibilitySchema = z.object({
  visible: z.boolean(),
  metrics: z.record(z.string(), z.boolean()),
});

export const DashboardConfigSchema = z.object({
  schemaVersion: z.literal(1),
  activePreset: z.enum(['reference', 'minimal', 'developer', 'full', 'custom']),
  theme: z.enum(['system', 'dark', 'light']),
  demoMode: z.boolean(),
  widgets: z.object({
    clock: WidgetVisibilitySchema,
    weather: WidgetVisibilitySchema,
    pomodoro: WidgetVisibilitySchema,
    'ai-usage': WidgetVisibilitySchema,
    computer: WidgetVisibilitySchema,
    vps: WidgetVisibilitySchema,
  }),
  settings: z.object({
    clock: z.object({
      timezone: z.string().min(1).max(64),
      hourFormat: z.enum(['12h', '24h']),
    }),
    weather: z.object({
      locationName: z.string().max(120),
      latitude: z.number().min(-90).max(90).nullable(),
      longitude: z.number().min(-180).max(180).nullable(),
      unit: z.enum(['C', 'F']),
    }),
    pomodoro: z.object({
      focusMinutes: z.number().int().min(1).max(120),
      shortBreakMinutes: z.number().int().min(1).max(60),
      longBreakMinutes: z.number().int().min(1).max(60),
      cyclesBeforeLongBreak: z.number().int().min(1).max(12),
      soundEnabled: z.boolean(),
      autoStartNext: z.boolean(),
    }),
    aiUsage: z.object({
      pollIntervalSec: z.number().int().min(30).max(600),
      antigravityGroupId: z.string().max(64).default('lowest'),
    }),
    computer: z.object({
      pollIntervalSec: z.number().int().min(2).max(30),
    }),
    vps: z.object({
      selectedServerId: z.string().nullable(),
      servers: z.array(VpsServerConfigSchema).max(20),
    }),
  }),
});

export type DashboardConfig = z.infer<typeof DashboardConfigSchema>;

export const PublicDashboardConfigSchema = DashboardConfigSchema.extend({
  settings: DashboardConfigSchema.shape.settings.extend({
    vps: z.object({
      selectedServerId: z.string().nullable(),
      servers: z.array(PublicVpsServerConfigSchema).max(20),
    }),
  }),
});

export type PublicDashboardConfig = z.infer<typeof PublicDashboardConfigSchema>;

export const WIDGET_REGISTRY: Record<WidgetId, WidgetMeta> = {
  clock: {
    id: 'clock',
    name: 'Clock & Date',
    description: 'Local time, timezone offset, date, and day progress.',
    zone: 'left',
    defaultVisible: true,
    defaultIntervalMs: 1000,
    metrics: [
      { id: 'seconds', label: 'Seconds', defaultEnabled: true },
      { id: 'date', label: 'Date', defaultEnabled: true },
      { id: 'dayProgress', label: 'Day progress', defaultEnabled: true },
    ],
  },
  weather: {
    id: 'weather',
    name: 'Weather',
    description: 'Current conditions via Open-Meteo (15-min cache).',
    zone: 'left',
    defaultVisible: true,
    defaultIntervalMs: 15 * 60 * 1000,
    metrics: [
      { id: 'humidity', label: 'Humidity', defaultEnabled: true },
      { id: 'wind', label: 'Wind', defaultEnabled: true },
      { id: 'uv', label: 'UV index', defaultEnabled: true },
    ],
  },
  pomodoro: {
    id: 'pomodoro',
    name: 'Pomodoro',
    description: 'Drift-free focus timer anchored by endsAt timestamp.',
    zone: 'left',
    defaultVisible: true,
    defaultIntervalMs: null,
    metrics: [
      { id: 'sessions', label: 'Session counter', defaultEnabled: true },
      { id: 'controls', label: 'Mode & reset', defaultEnabled: true },
    ],
  },
  'ai-usage': {
    id: 'ai-usage',
    name: 'AI Usage',
    description: 'Antigravity, Claude, and Codex rolling limits & reset times.',
    zone: 'center',
    defaultVisible: true,
    defaultIntervalMs: 45_000,
    metrics: [
      { id: 'claude', label: 'Claude', defaultEnabled: true },
      { id: 'codex', label: 'Codex', defaultEnabled: true },
      { id: 'antigravity', label: 'Antigravity', defaultEnabled: true },
      { id: 'progress', label: 'Progress bars', defaultEnabled: true },
      { id: 'resetTime', label: 'Reset time', defaultEnabled: true },
      { id: 'sessionDetail', label: 'Session / Week / Requests', defaultEnabled: true },
    ],
  },
  computer: {
    id: 'computer',
    name: 'Computer',
    description: 'Local PC CPU, RAM, GPU, temperature, drives, network & uptime.',
    zone: 'right',
    defaultVisible: true,
    defaultIntervalMs: 3000,
    metrics: [
      { id: 'cpu', label: 'CPU', defaultEnabled: true },
      { id: 'ram', label: 'RAM', defaultEnabled: true },
      { id: 'gpu', label: 'GPU', defaultEnabled: true },
      { id: 'temperature', label: 'Temperature', defaultEnabled: true },
      { id: 'storage', label: 'Storage', defaultEnabled: true },
      { id: 'network', label: 'Network', defaultEnabled: true },
      { id: 'uptime', label: 'Uptime', defaultEnabled: true },
    ],
  },
  vps: {
    id: 'vps',
    name: 'VPS',
    description: 'Remote server metrics, sparkline, ping & service status chips.',
    zone: 'right',
    defaultVisible: true,
    defaultIntervalMs: 10_000,
    metrics: [
      { id: 'cpu', label: 'CPU & Sparkline', defaultEnabled: true },
      { id: 'ram', label: 'RAM', defaultEnabled: true },
      { id: 'disk', label: 'Disk', defaultEnabled: true },
      { id: 'network', label: 'Network', defaultEnabled: false },
      { id: 'ping', label: 'Ping', defaultEnabled: true },
      { id: 'services', label: 'Services', defaultEnabled: true },
    ],
  },
};

export const WIDGET_IDS: WidgetId[] = [
  'clock',
  'weather',
  'pomodoro',
  'ai-usage',
  'computer',
  'vps',
];

export function stripConfigSecrets(config: DashboardConfig): PublicDashboardConfig {
  return {
    ...config,
    settings: {
      ...config.settings,
      vps: {
        selectedServerId: config.settings.vps.selectedServerId,
        servers: config.settings.vps.servers.map((server) => ({
          id: server.id,
          name: server.name,
          url: server.url,
          pollIntervalSec: server.pollIntervalSec,
          enabled: server.enabled,
          hasToken: Boolean(server.token && server.token.length > 0) || Boolean(server.hasToken),
        })),
      },
    },
  };
}

export function normalizePercent(value: number | null | undefined): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null;
  return Math.max(0, Math.min(100, Math.round(value * 10) / 10));
}

export function remainingPercentFromUsed(usedPercent: number): number {
  const clamped = Math.max(0, Math.min(100, usedPercent));
  return Math.round((100 - clamped) * 10) / 10;
}

export function pushBoundedHistory(history: number[], value: number, maxPoints = 60): number[] {
  const next = [...history, Math.max(0, Math.min(100, Math.round(value * 10) / 10))];
  if (next.length > maxPoints) {
    return next.slice(next.length - maxPoints);
  }
  return next;
}
