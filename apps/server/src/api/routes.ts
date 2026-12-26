import type { FastifyInstance } from 'fastify';
import { DashboardConfigSchema, WIDGET_IDS, type WidgetId } from '@pd/shared';
import type { ConfigStore } from '../config/store.js';
import type { SseHub } from '../sse/hub.js';
import type { SnapshotManager } from '../collectors/types.js';
import { makeSessionGuard } from '../security/middleware.js';

export interface RegisterRoutesDeps {
  configStore: ConfigStore;
  sseHub: SseHub;
  snapshotManager: SnapshotManager;
  sessionToken: string;
}

export async function registerApiRoutes(
  app: FastifyInstance,
  deps: RegisterRoutesDeps,
): Promise<void> {
  const { configStore, sseHub, snapshotManager, sessionToken } = deps;
  const sessionGuard = makeSessionGuard(sessionToken);

  app.get('/api/health', async () => ({
    ok: true,
    uptimeSeconds: Math.round(process.uptime()),
    sseClients: sseHub.clientCount,
    serverTime: new Date().toISOString(),
  }));

  app.get('/api/session', async (req, reply) => {
    const fetchSite = req.headers['sec-fetch-site'];
    if (typeof fetchSite === 'string' && fetchSite === 'cross-site') {
      return reply.code(403).send({ error: 'Cross-site session request denied' });
    }
    return { sessionToken };
  });

  app.get('/api/snapshot', async () => ({
    serverTime: new Date().toISOString(),
    snapshots: snapshotManager.getAllSnapshots(),
  }));

  app.get('/api/events', async (req, reply) => {
    reply.hijack();
    const res = reply.raw;
    const origin = req.headers.origin;
    res.writeHead(200, {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
      ...(origin ? { 'Access-Control-Allow-Origin': origin, Vary: 'Origin' } : {}),
    });
    res.flushHeaders?.();

    sseHub.add(res, {
      type: 'init',
      snapshots: snapshotManager.getAllSnapshots(),
      serverTime: new Date().toISOString(),
    });
  });

  app.get('/api/config', async () => configStore.getPublicConfig());

  app.put('/api/config', { preHandler: sessionGuard }, async (req, reply) => {
    const parsed = DashboardConfigSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.code(400).send({
        error: 'Invalid dashboard configuration',
        issues: parsed.error.issues,
      });
    }
    const updated = await configStore.update(parsed.data);
    snapshotManager.onConfigChanged(updated);
    sseHub.broadcast({ type: 'config_updated', updatedAt: new Date().toISOString() });
    return configStore.getPublicConfig();
  });

  app.post('/api/refresh/:widget', { preHandler: sessionGuard }, async (req, reply) => {
    const { widget } = req.params as { widget: string };
    if (!WIDGET_IDS.includes(widget as WidgetId)) {
      return reply.code(400).send({ error: `Unknown widget: ${widget}` });
    }
    const snapshot = await snapshotManager.refreshWidget(widget as WidgetId);
    return {
      ok: true,
      widget,
      snapshot,
    };
  });

  app.post('/api/test/:source', { preHandler: sessionGuard }, async (req) => {
    const { source } = req.params as { source: string };
    const body =
      req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
    return snapshotManager.testSource(source, body);
  });
}
