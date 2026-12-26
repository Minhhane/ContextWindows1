import {
  pushBoundedHistory,
  VpsAgentMetricsSchema,
  type Snapshot,
  type VpsData,
  type VpsServerConfig,
  type VpsServerMetrics,
} from '@pd/shared';

export class VpsPoller {
  private readonly historyByServer = new Map<string, number[]>();
  private readonly lastOkByServer = new Map<string, VpsServerMetrics>();

  async pollAll(servers: VpsServerConfig[], selectedServerId: string | null): Promise<Snapshot<VpsData>> {
    const enabled = servers.filter((s) => s.enabled);
    if (enabled.length === 0) {
      return {
        status: 'not_configured',
        source: 'vps-agent',
        updatedAt: null,
        data: { servers: [], selectedServerId: null },
        message: 'Add a VPS agent URL and Bearer token in Customize.',
      };
    }

    const results = await Promise.all(enabled.map((s) => this.pollOne(s)));
    const anyOk = results.some((r) => r.online);
    const chosenId =
      selectedServerId && results.some((r) => r.serverId === selectedServerId)
        ? selectedServerId
        : results[0]?.serverId ?? null;

    return {
      status: anyOk ? 'ok' : 'offline',
      source: 'vps-agent',
      updatedAt: anyOk ? new Date().toISOString() : results[0]?.updatedAt ?? null,
      data: { servers: results, selectedServerId: chosenId },
      message: anyOk ? undefined : 'One or more VPS agents are unreachable.',
    };
  }

  async testConnection(url: string, token?: string): Promise<{ ok: boolean; status: string; message: string }> {
    const cleanUrl = url.replace(/\/+$/, '');
    try {
      const start = performance.now();
      const healthRes = await fetch(`${cleanUrl}/health`, { signal: AbortSignal.timeout(4000) });
      const pingMs = Math.round(performance.now() - start);
      if (!healthRes.ok) {
        return { ok: false, status: 'error', message: `Health check returned HTTP ${healthRes.status}` };
      }
      if (!token) {
        return { ok: true, status: 'ok', message: `Reachable (${pingMs}ms). Add Bearer token to read /metrics.` };
      }
      const metricsRes = await fetch(`${cleanUrl}/metrics`, {
        headers: { Authorization: `Bearer ${token}` },
        signal: AbortSignal.timeout(5000),
      });
      if (metricsRes.status === 401 || metricsRes.status === 403) {
        return { ok: false, status: 'auth_required', message: 'Bearer token rejected (401/403).' };
      }
      if (!metricsRes.ok) {
        return { ok: false, status: 'error', message: `/metrics returned HTTP ${metricsRes.status}` };
      }
      const validated = VpsAgentMetricsSchema.safeParse(await metricsRes.json());
      if (!validated.success) {
        return { ok: false, status: 'error', message: 'Invalid agent payload schema.' };
      }
      return { ok: true, status: 'ok', message: `Connected (${pingMs}ms · CPU ${validated.data.cpuPercent ?? '–'}%).` };
    } catch (err) {
      return {
        ok: false,
        status: 'offline',
        message: err instanceof Error ? err.message : 'VPS unreachable',
      };
    }
  }

  private async pollOne(server: VpsServerConfig): Promise<VpsServerMetrics> {
    const cleanUrl = server.url.replace(/\/+$/, '');
    const prev = this.lastOkByServer.get(server.id);
    const prevHistory = this.historyByServer.get(server.id) ?? [];

    if (!server.token) {
      return {
        serverId: server.id,
        name: server.name,
        osLabel: prev?.osLabel ?? null,
        online: false,
        status: 'auth_required',
        statusMessage: 'Bearer token not configured for this server.',
        updatedAt: prev?.updatedAt ?? null,
        uptimeSeconds: prev?.uptimeSeconds ?? null,
        vcpuCount: prev?.vcpuCount ?? null,
        cpuPercent: prev?.cpuPercent ?? null,
        loadAverage: prev?.loadAverage ?? null,
        cpuHistory: prevHistory,
        ramUsedGb: prev?.ramUsedGb ?? null,
        ramTotalGb: prev?.ramTotalGb ?? null,
        diskUsedGb: prev?.diskUsedGb ?? null,
        diskTotalGb: prev?.diskTotalGb ?? null,
        netRxBytesPerSec: prev?.netRxBytesPerSec ?? null,
        netTxBytesPerSec: prev?.netTxBytesPerSec ?? null,
        pingMs: null,
        services: prev?.services ?? [],
      };
    }

    try {
      const start = performance.now();
      const healthRes = await fetch(`${cleanUrl}/health`, { signal: AbortSignal.timeout(4000) });
      const pingMs = Math.round(performance.now() - start);
      if (!healthRes.ok) throw new Error(`/health HTTP ${healthRes.status}`);

      const metricsRes = await fetch(`${cleanUrl}/metrics`, {
        headers: { Authorization: `Bearer ${server.token}` },
        signal: AbortSignal.timeout(5000),
      });
      if (metricsRes.status === 401 || metricsRes.status === 403) {
        return {
          ...(prev ?? this.emptyServer(server)),
          online: false,
          status: 'auth_required',
          statusMessage: 'Agent rejected Bearer token (401).',
          pingMs,
        };
      }
      if (!metricsRes.ok) throw new Error(`/metrics HTTP ${metricsRes.status}`);

      const parsed = VpsAgentMetricsSchema.safeParse(await metricsRes.json());
      if (!parsed.success) throw new Error('Invalid VPS agent response schema');

      const m = parsed.data;
      const nextHistory =
        m.cpuPercent !== null ? pushBoundedHistory(prevHistory, m.cpuPercent, 60) : prevHistory;
      this.historyByServer.set(server.id, nextHistory);

      const snapshot: VpsServerMetrics = {
        serverId: server.id,
        name: server.name,
        osLabel: m.osLabel,
        online: true,
        status: 'ok',
        updatedAt: new Date().toISOString(),
        uptimeSeconds: m.uptimeSeconds,
        vcpuCount: m.vcpuCount,
        cpuPercent: m.cpuPercent,
        loadAverage: m.loadAverage,
        cpuHistory: nextHistory,
        ramUsedGb: m.ramUsedGb,
        ramTotalGb: m.ramTotalGb,
        diskUsedGb: m.diskUsedGb,
        diskTotalGb: m.diskTotalGb,
        netRxBytesPerSec: m.netRxBytesPerSec,
        netTxBytesPerSec: m.netTxBytesPerSec,
        pingMs,
        services: m.services,
      };
      this.lastOkByServer.set(server.id, snapshot);
      return snapshot;
    } catch (err) {
      return {
        ...(prev ?? this.emptyServer(server)),
        online: false,
        status: 'offline',
        statusMessage: err instanceof Error ? err.message : 'Agent unreachable',
        pingMs: null,
      };
    }
  }

  private emptyServer(server: VpsServerConfig): VpsServerMetrics {
    return {
      serverId: server.id,
      name: server.name,
      osLabel: null,
      online: false,
      status: 'offline',
      updatedAt: null,
      uptimeSeconds: null,
      vcpuCount: null,
      cpuPercent: null,
      loadAverage: null,
      cpuHistory: [],
      ramUsedGb: null,
      ramTotalGb: null,
      diskUsedGb: null,
      diskTotalGb: null,
      netRxBytesPerSec: null,
      netTxBytesPerSec: null,
      pingMs: null,
      services: [],
    };
  }
}
