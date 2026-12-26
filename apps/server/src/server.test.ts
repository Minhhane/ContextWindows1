import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { createDefaultConfig } from '@pd/shared';
import { buildApp } from './app.js';

const tempDirs: string[] = [];

async function makeTempDir() {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'pd-server-test-'));
  tempDirs.push(dir);
  return dir;
}

afterEach(async () => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir) await fs.rm(dir, { recursive: true, force: true });
  }
});

describe('@pd/server foundation', () => {
  it('serves health, session token, and rejects unauthorized host/writes', async () => {
    const dataDir = await makeTempDir();
    const { app, sessionToken } = await buildApp({
      dataDir,
      allowedPorts: new Set([4310, 5173]),
    });

    try {
      const health = await app.inject({
        method: 'GET',
        url: '/api/health',
        headers: { host: '127.0.0.1:4310' },
      });
      expect(health.statusCode).toBe(200);
      expect(health.json().ok).toBe(true);

      const badHost = await app.inject({
        method: 'GET',
        url: '/api/health',
        headers: { host: 'evil.example.com:4310' },
      });
      expect(badHost.statusCode).toBe(403);

      const noAuthPut = await app.inject({
        method: 'PUT',
        url: '/api/config',
        headers: { host: '127.0.0.1:4310' },
        payload: createDefaultConfig(),
      });
      expect(noAuthPut.statusCode).toBe(401);

      const cfg = createDefaultConfig();
      cfg.settings.vps.servers.push({
        id: 'srv-a',
        name: 'web-prod',
        url: 'http://127.0.0.1:9410',
        token: 'top-secret-bearer',
        pollIntervalSec: 10,
        enabled: true,
      });

      const okPut = await app.inject({
        method: 'PUT',
        url: '/api/config',
        headers: { host: '127.0.0.1:4310', 'x-session-token': sessionToken },
        payload: cfg,
      });
      expect(okPut.statusCode).toBe(200);
      const pub = okPut.json();
      expect(pub.settings.vps.servers[0].hasToken).toBe(true);
      expect(pub.settings.vps.servers[0].token).toBeUndefined();

      // Re-saving with masked token preserves the stored token
      cfg.settings.vps.servers[0]!.token = '********';
      const reSave = await app.inject({
        method: 'PUT',
        url: '/api/config',
        headers: { host: '127.0.0.1:4310', 'x-session-token': sessionToken },
        payload: cfg,
      });
      expect(reSave.statusCode).toBe(200);
      const rawDisk = JSON.parse(await fs.readFile(path.join(dataDir, 'config.json'), 'utf8'));
      expect(rawDisk.settings.vps.servers[0].token).toBe('top-secret-bearer');
    } finally {
      await app.close();
    }
  });
});
