import fs from 'node:fs';
import path from 'node:path';
import type {
  AllSnapshots,
  DashboardConfig,
  Snapshot,
  WidgetId,
} from '@pd/shared';
import type { ConfigStore } from '../config/store.js';
import type { SseHub } from '../sse/hub.js';
import { createInitialSnapshots, type SnapshotManager } from './types.js';
import { ComputerCollector } from './computer.js';
import { fetchWeatherSnapshot, geocodeCity } from '../providers/weather.js';
import { readAntigravitySnapshot } from '../providers/ai/antigravity.js';
import { readClaudeSnapshot } from '../providers/ai/claude.js';
import { readCodexSnapshot } from '../providers/ai/codex.js';
import { VpsPoller } from '../providers/vps.js';

export class LiveSnapshotManager implements SnapshotManager {
  private readonly snapshots: AllSnapshots = createInitialSnapshots();
  private readonly computer = new ComputerCollector();
  private readonly vps = new VpsPoller();
  private readonly configStore: ConfigStore;
  private readonly sseHub: SseHub;
  private readonly dataDir: string;

  private timers = new Map<string, NodeJS.Timeout>();
  private bridgeWatcher: fs.FSWatcher | null = null;
  private running = false;
  private clientCount = 0;

  constructor(ctx: { configStore: ConfigStore; sseHub: SseHub; dataDir: string }) {
    this.configStore = ctx.configStore;
    this.sseHub = ctx.sseHub;
    this.dataDir = ctx.dataDir;
  }

  getAllSnapshots(): AllSnapshots {
    return this.snapshots;
  }

  start(): void {
    if (this.running) return;
    this.running = true;
    this.setupBridgeWatcher();
    this.reconcileTimers(this.configStore.getConfig());
    void this.runComputer();
    void this.runWeather();
    void this.runAiUsage();
    void this.runVps();
  }

  stop(): void {
    this.running = false;
    for (const timer of this.timers.values()) clearInterval(timer);
    this.timers.clear();
    if (this.bridgeWatcher) {
      this.bridgeWatcher.close();
      this.bridgeWatcher = null;
    }
  }

  onConfigChanged(config: DashboardConfig): void {
    if (!this.running) return;
    this.reconcileTimers(config);
    if (config.widgets.weather.visible) void this.runWeather();
    if (config.widgets.computer.visible) void this.runComputer();
    if (config.widgets['ai-usage'].visible) void this.runAiUsage();
    if (config.widgets.vps.visible) void this.runVps();
  }

  onClientCountChange(count: number): void {
    this.clientCount = count;
    if (!this.running) return;
    if (count > 0) {
      this.reconcileTimers(this.configStore.getConfig());
    }
  }

  async refreshWidget(widget: WidgetId): Promise<Snapshot<unknown> | null> {
    if (widget === 'computer') return this.runComputer();
    if (widget === 'weather') return this.runWeather();
    if (widget === 'ai-usage') return this.runAiUsage();
    if (widget === 'vps') return this.runVps();
    return null;
  }

  async testSource(
    source: string,
    body?: Record<string, unknown>,
  ): Promise<{ ok: boolean; status: string; message: string; data?: unknown }> {
    if (source === 'weather') {
      const city = typeof body?.city === 'string' ? body.city.trim() : '';
      if (!city) return { ok: false, status: 'not_configured', message: 'Enter a city name.' };
      try {
        const geo = await geocodeCity(city);
        if (!geo) return { ok: false, status: 'error', message: `City "${city}" not found.` };
        return {
          ok: true,
          status: 'ok',
          message: `Found ${geo.name}${geo.country ? `, ${geo.country}` : ''} (${geo.latitude.toFixed(2)}, ${geo.longitude.toFixed(2)}).`,
          data: geo,
        };
      } catch (err) {
        return {
          ok: false,
          status: 'offline',
          message: err instanceof Error ? err.message : 'Weather test failed.',
        };
      }
    }

    if (source === 'ai-antigravity') {
      const snap = await readAntigravitySnapshot(
        this.dataDir,
        this.configStore.getConfig().settings.aiUsage.antigravityGroupId,
      );
      return {
        ok: snap.status === 'ok',
        status: snap.status,
        message: snap.statusMessage || `Connected via ${snap.source}.`,
      };
    }

    if (source === 'ai-claude') {
      const snap = await readClaudeSnapshot(this.dataDir);
      return {
        ok: snap.status === 'ok',
        status: snap.status,
        message: snap.statusMessage || `Connected via ${snap.source}.`,
      };
    }

    if (source === 'ai-codex') {
      const snap = await readCodexSnapshot();
      return {
        ok: snap.status === 'ok',
        status: snap.status,
        message: snap.statusMessage || `Connected via ${snap.source}.`,
      };
    }

    if (source === 'vps') {
      const url = typeof body?.url === 'string' ? body.url : '';
      if (!url) return { ok: false, status: 'not_configured', message: 'Missing VPS URL.' };
      const stored = this.configStore
        .getConfig()
        .settings.vps.servers.find((s) => s.url === url);
      return this.vps.testConnection(url, stored?.token);
    }

    return { ok: false, status: 'unsupported', message: `Unknown test source "${source}".` };
  }

  private reconcileTimers(config: DashboardConfig): void {
    for (const timer of this.timers.values()) clearInterval(timer);
    this.timers.clear();

    const idleMultiplier = this.clientCount === 0 ? 4 : 1;

    if (config.widgets.computer.visible) {
      const ms = Math.max(2000, config.settings.computer.pollIntervalSec * 1000) * idleMultiplier;
      const t = setInterval(() => void this.runComputer(), ms);
      t.unref?.();
      this.timers.set('computer', t);
    }

    if (config.widgets.weather.visible) {
      const t = setInterval(() => void this.runWeather(), 15 * 60_000);
      t.unref?.();
      this.timers.set('weather', t);
    }

    if (config.widgets['ai-usage'].visible) {
      const ms = Math.max(30_000, config.settings.aiUsage.pollIntervalSec * 1000) * idleMultiplier;
      const t = setInterval(() => void this.runAiUsage(), ms);
      t.unref?.();
      this.timers.set('ai-usage', t);
    }

    if (config.widgets.vps.visible && config.settings.vps.servers.some((s) => s.enabled)) {
      const ms = 10_000 * idleMultiplier;
      const t = setInterval(() => void this.runVps(), ms);
      t.unref?.();
      this.timers.set('vps', t);
    }
  }

  private setupBridgeWatcher(): void {
    const bridgeDir = path.join(this.dataDir, 'bridges');
    try {
      fs.mkdirSync(bridgeDir, { recursive: true });
      this.bridgeWatcher = fs.watch(bridgeDir, { persistent: false }, (_event, filename) => {
        if (filename && filename.endsWith('.json')) {
          void this.runAiUsage();
        }
      });
      this.bridgeWatcher.on('error', () => {
        // Ignore watch errors on unsupported filesystems
      });
    } catch {
      // Optional watcher
    }
  }

  private publish<K extends keyof AllSnapshots>(widget: K, snapshot: AllSnapshots[K]): AllSnapshots[K] {
    this.snapshots[widget] = snapshot;
    this.sseHub.broadcast({ type: 'snapshot', widget, snapshot });
    return snapshot;
  }

  private async runComputer() {
    if (!this.configStore.getConfig().widgets.computer.visible) return null;
    const snap = await this.computer.collect();
    return this.publish('computer', snap);
  }

  private async runWeather() {
    const cfg = this.configStore.getConfig();
    if (!cfg.widgets.weather.visible) return null;
    const snap = await fetchWeatherSnapshot(cfg.settings.weather, this.snapshots.weather);
    return this.publish('weather', snap);
  }

  private async runAiUsage() {
    const cfg = this.configStore.getConfig();
    if (!cfg.widgets['ai-usage'].visible) return null;
    const [claude, codex, antigravity] = await Promise.all([
      readClaudeSnapshot(this.dataDir),
      readCodexSnapshot(),
      readAntigravitySnapshot(this.dataDir, cfg.settings.aiUsage.antigravityGroupId),
    ]);

    const anyOk = claude.status === 'ok' || codex.status === 'ok' || antigravity.status === 'ok';
    const snap: AllSnapshots['ai-usage'] = {
      status: anyOk ? 'ok' : 'not_configured',
      source: 'ai-providers',
      updatedAt: new Date().toISOString(),
      data: {
        providers: { claude, codex, antigravity },
      },
      message: anyOk ? undefined : 'No AI CLI or statusline bridge active yet.',
    };
    return this.publish('ai-usage', snap);
  }

  private async runVps() {
    const cfg = this.configStore.getConfig();
    if (!cfg.widgets.vps.visible) return null;
    const snap = await this.vps.pollAll(
      cfg.settings.vps.servers,
      cfg.settings.vps.selectedServerId,
    );
    return this.publish('vps', snap);
  }
}
