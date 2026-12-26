import fs from 'node:fs';
import path from 'node:path';
import Fastify from 'fastify';
import cors from '@fastify/cors';
import fastifyStatic from '@fastify/static';
import { ConfigStore } from './config/store.js';
import { SseHub } from './sse/hub.js';
import {
  createSessionToken,
  isAllowedOrigin,
  makeHostGuard,
} from './security/middleware.js';
import { registerApiRoutes } from './api/routes.js';
import { LiveSnapshotManager } from './collectors/manager.js';
import { type SnapshotManager } from './collectors/types.js';

export interface BuildAppOptions {
  dataDir: string;
  staticDir?: string;
  allowedPorts: Set<number>;
  sessionToken?: string;
  createManager?: (ctx: {
    configStore: ConfigStore;
    sseHub: SseHub;
  }) => SnapshotManager;
}

export async function buildApp(options: BuildAppOptions) {
  const sessionToken = options.sessionToken ?? createSessionToken();
  const configStore = new ConfigStore(options.dataDir);
  await configStore.load();

  const managerHolder: { current?: SnapshotManager } = {};
  const sseHub = new SseHub((count) => managerHolder.current?.onClientCountChange(count));
  const manager: SnapshotManager = options.createManager
    ? options.createManager({ configStore, sseHub })
    : new LiveSnapshotManager({ configStore, sseHub, dataDir: options.dataDir });
  managerHolder.current = manager;

  const app = Fastify({ logger: false });

  await app.register(cors, {
    origin: (origin, cb) => {
      if (isAllowedOrigin(origin, options.allowedPorts)) {
        cb(null, true);
      } else {
        cb(null, false);
      }
    },
    methods: ['GET', 'PUT', 'POST', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'X-Session-Token'],
    credentials: false,
  });

  app.addHook('onRequest', makeHostGuard({ allowedPorts: options.allowedPorts, sessionToken }));

  await registerApiRoutes(app, {
    configStore,
    sseHub,
    snapshotManager: manager,
    sessionToken,
  });

  if (options.staticDir && fs.existsSync(path.join(options.staticDir, 'index.html'))) {
    await app.register(fastifyStatic, {
      root: path.resolve(options.staticDir),
      prefix: '/',
    });
    app.setNotFoundHandler(async (req, reply) => {
      if (req.url.startsWith('/api/')) {
        return reply.code(404).send({ error: 'API route not found' });
      }
      return reply.sendFile('index.html');
    });
  }

  app.addHook('onClose', async () => {
    manager.stop();
    sseHub.closeAll();
  });

  return { app, configStore, sseHub, snapshotManager: manager, sessionToken };
}
