import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildApp } from './app.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '../../..');

const host = process.env.PD_HOST || '127.0.0.1';
const port = Number(process.env.PD_PORT || 4310);
const devWebPort = Number(process.env.PD_DEV_WEB_PORT || 5173);
const dataDir = path.resolve(repoRoot, process.env.PD_DATA_DIR || 'data');
const staticDir = path.resolve(repoRoot, process.env.PD_STATIC_DIR || 'apps/web/dist');

const allowedPorts = new Set<number>([port, devWebPort]);

async function main() {
  const { app, snapshotManager } = await buildApp({
    dataDir,
    staticDir,
    allowedPorts,
  });

  await app.listen({ host, port });
  snapshotManager.start();
  console.log(`[pd-server] Listening on http://${host}:${port}`);

  const shutdown = async (signal: string) => {
    console.log(`[pd-server] Received ${signal}, shutting down cleanly...`);
    try {
      await app.close();
    } finally {
      process.exit(0);
    }
  };

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
}

main().catch((err) => {
  console.error('[pd-server] Failed to start:', err);
  process.exit(1);
});
