import type { AllSnapshots, DashboardConfig, Snapshot, WidgetId } from '@pd/shared';

export interface SnapshotManager {
  getAllSnapshots(): AllSnapshots;
  start(): void;
  stop(): void;
  onConfigChanged(config: DashboardConfig): void;
  onClientCountChange(count: number): void;
  refreshWidget(widget: WidgetId): Promise<Snapshot<unknown> | null>;
  testSource(
    source: string,
    body?: Record<string, unknown>,
  ): Promise<{ ok: boolean; status: string; message: string; data?: unknown }>;
}

export function createInitialSnapshots(): AllSnapshots {
  return {
    weather: {
      status: 'not_configured',
      source: 'open-meteo',
      updatedAt: null,
      data: null,
      message: 'Waiting for first weather fetch.',
    },
    'ai-usage': {
      status: 'not_configured',
      source: 'ai-providers',
      updatedAt: null,
      data: {
        providers: {
          claude: {
            providerId: 'claude',
            displayName: 'Claude',
            planLabel: null,
            status: 'not_configured',
            statusMessage: 'Statusline bridge not configured.',
            source: 'claude-bridge',
            updatedAt: null,
            todayTokens: null,
            sessionTokens: null,
            weekTokens: null,
            requestCount: null,
            tokensScopeLabel: null,
            fiveHour: null,
            weekly: null,
            groups: [],
            selectedGroupId: null,
          },
          codex: {
            providerId: 'codex',
            displayName: 'Codex',
            planLabel: null,
            status: 'not_configured',
            statusMessage: 'codex CLI not detected on PATH.',
            source: 'codex-app-server',
            updatedAt: null,
            todayTokens: null,
            sessionTokens: null,
            weekTokens: null,
            requestCount: null,
            tokensScopeLabel: null,
            fiveHour: null,
            weekly: null,
            groups: [],
            selectedGroupId: null,
          },
          antigravity: {
            providerId: 'antigravity',
            displayName: 'Antigravity',
            planLabel: null,
            status: 'not_configured',
            statusMessage: 'agy CLI / bridge not detected.',
            source: 'antigravity-bridge',
            updatedAt: null,
            todayTokens: null,
            sessionTokens: null,
            weekTokens: null,
            requestCount: null,
            tokensScopeLabel: null,
            fiveHour: null,
            weekly: null,
            groups: [],
            selectedGroupId: null,
          },
        },
      },
      message: 'Configure Antigravity, Claude, or Codex CLI/bridges.',
    },
    computer: {
      status: 'stale',
      source: 'systeminformation',
      updatedAt: null,
      data: null,
      message: 'Starting local system collector...',
    },
    vps: {
      status: 'not_configured',
      source: 'vps-agent',
      updatedAt: null,
      data: { servers: [], selectedServerId: null },
      message: 'Add a VPS agent URL and Bearer token in Customize.',
    },
  };
}
