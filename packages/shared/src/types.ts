export type Status =
  | 'ok'
  | 'stale'
  | 'rate_limited'
  | 'auth_required'
  | 'unsupported'
  | 'offline'
  | 'not_configured'
  | 'error'
  | 'demo';

export interface Snapshot<T> {
  status: Status;
  source: string;
  updatedAt: string | null;
  data: T | null;
  message?: string;
}

export interface LimitWindow {
  usedPercent: number;
  resetsAt: string | null;
  windowMinutes: number;
}

export type WidgetId =
  | 'clock'
  | 'weather'
  | 'pomodoro'
  | 'ai-usage'
  | 'computer'
  | 'vps';

export type AiProviderId = 'claude' | 'codex' | 'antigravity';
export type ThemeMode = 'system' | 'dark' | 'light';
export type PresetId = 'reference' | 'minimal' | 'developer' | 'full' | 'custom';
export type DashboardZone = 'left' | 'center' | 'right';

export interface WidgetMetricMeta {
  id: string;
  label: string;
  defaultEnabled: boolean;
}

export interface WidgetMeta {
  id: WidgetId;
  name: string;
  description: string;
  zone: DashboardZone;
  defaultVisible: boolean;
  defaultIntervalMs: number | null;
  metrics: WidgetMetricMeta[];
}

export interface AiQuotaGroup {
  id: string;
  label: string;
  fiveHour: LimitWindow | null;
  weekly: LimitWindow | null;
}

export interface AiProviderSnapshot {
  providerId: AiProviderId;
  displayName: string;
  planLabel: string | null;
  status: Status;
  statusMessage?: string;
  source: string;
  updatedAt: string | null;
  todayTokens: number | null;
  sessionTokens: number | null;
  weekTokens: number | null;
  requestCount: number | null;
  tokensScopeLabel: string | null; // e.g. "trên máy này"
  fiveHour: LimitWindow | null;
  weekly: LimitWindow | null;
  groups: AiQuotaGroup[];
  selectedGroupId: string | null;
}

export interface AiUsageData {
  providers: Record<AiProviderId, AiProviderSnapshot>;
}

export interface DriveUsage {
  mount: string;
  label: string;
  usedGb: number;
  totalGb: number;
  usedPercent: number;
}

export interface ComputerData {
  hostname: string;
  osLabel: string;
  online: boolean;
  cpuPercent: number | null;
  cpuSpeedGhz: number | null;
  cpuModel: string | null;
  ramPercent: number | null;
  ramUsedGb: number | null;
  ramTotalGb: number | null;
  gpuPercent: number | null;
  gpuName: string | null;
  gpuMemUsedGb: number | null;
  gpuMemTotalGb: number | null;
  gpuMemType: 'dedicated' | 'shared' | 'unknown';
  tempC: number | null;
  tempSource: string | null;
  drives: DriveUsage[];
  netDownBytesPerSec: number | null;
  netUpBytesPerSec: number | null;
  uptimeSeconds: number | null;
}

export interface WeatherData {
  locationName: string;
  unit: 'C' | 'F';
  temperature: number | null;
  high: number | null;
  low: number | null;
  conditionCode: number | null;
  conditionLabel: string;
  humidityPercent: number | null;
  windKmh: number | null;
  uvIndex: number | null;
}

export interface VpsServiceStatus {
  name: string;
  status: 'active' | 'inactive' | 'failed' | 'unknown';
}

export interface VpsServerMetrics {
  serverId: string;
  name: string;
  osLabel: string | null;
  online: boolean;
  status: Status;
  statusMessage?: string;
  updatedAt: string | null;
  uptimeSeconds: number | null;
  vcpuCount: number | null;
  cpuPercent: number | null;
  loadAverage: [number, number, number] | null;
  cpuHistory: number[]; // Max 60 points
  ramUsedGb: number | null;
  ramTotalGb: number | null;
  diskUsedGb: number | null;
  diskTotalGb: number | null;
  netRxBytesPerSec: number | null;
  netTxBytesPerSec: number | null;
  pingMs: number | null;
  services: VpsServiceStatus[];
}

export interface VpsData {
  servers: VpsServerMetrics[];
  selectedServerId: string | null;
}

export interface AllSnapshots {
  weather: Snapshot<WeatherData>;
  'ai-usage': Snapshot<AiUsageData>;
  computer: Snapshot<ComputerData>;
  vps: Snapshot<VpsData>;
}

export type SseEvent =
  | { type: 'init'; snapshots: AllSnapshots; serverTime: string }
  | { type: 'snapshot'; widget: keyof AllSnapshots; snapshot: Snapshot<unknown> }
  | { type: 'config_updated'; updatedAt: string }
  | { type: 'heartbeat'; serverTime: string };
