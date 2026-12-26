import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import http from 'node:http';
import os from 'node:os';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import type { VpsAgentMetrics, VpsServiceStatus } from '@pd/shared';

const execFileAsync = promisify(execFile);

export interface VpsAgentConfig {
  host: string;
  port: number;
  token: string;
  services: string[]; // Fixed server-side allowlist
}

function timingSafeMatch(provided: string | undefined, expected: string): boolean {
  if (!provided || !expected || provided.length !== expected.length) return false;
  try {
    return crypto.timingSafeEqual(Buffer.from(provided, 'utf8'), Buffer.from(expected, 'utf8'));
  } catch {
    return false;
  }
}

let prevCpuIdle = 0;
let prevCpuTotal = 0;

async function readLinuxCpuPercent(): Promise<number | null> {
  try {
    const raw = await fs.readFile('/proc/stat', 'utf8');
    const line = raw.split('\n')[0];
    if (!line?.startsWith('cpu ')) return null;
    const nums = line
      .trim()
      .split(/\s+/)
      .slice(1)
      .map(Number)
      .filter((n) => Number.isFinite(n));
    const idle = (nums[3] ?? 0) + (nums[4] ?? 0);
    const total = nums.reduce((a, b) => a + b, 0);
    if (prevCpuTotal === 0) {
      prevCpuIdle = idle;
      prevCpuTotal = total;
      return 0;
    }
    const dIdle = idle - prevCpuIdle;
    const dTotal = total - prevCpuTotal;
    prevCpuIdle = idle;
    prevCpuTotal = total;
    if (dTotal <= 0) return null;
    return Math.max(0, Math.min(100, Math.round(((dTotal - dIdle) / dTotal) * 1000) / 10));
  } catch {
    return null;
  }
}

async function readNodeCpuFallback(): Promise<number | null> {
  const cpus = os.cpus();
  if (cpus.length === 0) return null;
  let idle = 0;
  let total = 0;
  for (const c of cpus) {
    idle += c.times.idle;
    total += c.times.user + c.times.nice + c.times.sys + c.times.idle + c.times.irq;
  }
  if (prevCpuTotal === 0) {
    prevCpuIdle = idle;
    prevCpuTotal = total;
    return 12;
  }
  const dIdle = idle - prevCpuIdle;
  const dTotal = total - prevCpuTotal;
  prevCpuIdle = idle;
  prevCpuTotal = total;
  if (dTotal <= 0) return null;
  return Math.max(0, Math.min(100, Math.round(((dTotal - dIdle) / dTotal) * 1000) / 10));
}

async function readDiskRoot(): Promise<{ usedGb: number | null; totalGb: number | null }> {
  if (process.platform === 'linux') {
    try {
      const { stdout } = await execFileAsync('df', ['-B1', '/'], { timeout: 2500 });
      const line = stdout.trim().split(/\r?\n/)[1];
      if (line) {
        const cols = line.trim().split(/\s+/);
        const total = Number(cols[1]);
        const used = Number(cols[2]);
        if (Number.isFinite(total) && total > 0 && Number.isFinite(used)) {
          return {
            usedGb: Math.round((used / 1024 ** 3) * 10) / 10,
            totalGb: Math.round((total / 1024 ** 3) * 10) / 10,
          };
        }
      }
    } catch {
      // ignore
    }
  }
  return { usedGb: null, totalGb: null };
}

async function readServices(allowlist: string[]): Promise<VpsServiceStatus[]> {
  if (allowlist.length === 0) return [];
  if (process.platform !== 'linux') {
    // Dev/test mode outside Linux reports unknown cleanly
    return allowlist.map((name) => ({ name, status: 'unknown' }));
  }
  const results: VpsServiceStatus[] = [];
  for (const name of allowlist) {
    if (!/^[a-zA-Z0-9._@-]+$/.test(name)) continue;
    try {
      const { stdout } = await execFileAsync('systemctl', ['is-active', name], {
        timeout: 2000,
      });
      const st = stdout.trim();
      results.push({
        name,
        status: st === 'active' ? 'active' : st === 'failed' ? 'failed' : 'inactive',
      });
    } catch {
      results.push({ name, status: 'inactive' });
    }
  }
  return results;
}

export async function collectAgentMetrics(allowlist: string[]): Promise<VpsAgentMetrics> {
  const cpuPercent =
    process.platform === 'linux' ? await readLinuxCpuPercent() : await readNodeCpuFallback();
  const totalMem = os.totalmem();
  const freeMem = os.freemem();
  const usedMem = Math.max(0, totalMem - freeMem);
  const load = os.loadavg();
  const disk = await readDiskRoot();
  const services = await readServices(allowlist);

  return {
    hostname: os.hostname(),
    osLabel: process.platform === 'linux' ? `Linux ${os.release()}` : `${os.type()} ${os.release()}`,
    uptimeSeconds: Math.floor(os.uptime()),
    vcpuCount: os.cpus().length || null,
    cpuPercent,
    loadAverage: [
      Math.round((load[0] ?? 0) * 100) / 100,
      Math.round((load[1] ?? 0) * 100) / 100,
      Math.round((load[2] ?? 0) * 100) / 100,
    ],
    ramUsedGb: Math.round((usedMem / 1024 ** 3) * 10) / 10,
    ramTotalGb: Math.round((totalMem / 1024 ** 3) * 10) / 10,
    diskUsedGb: disk.usedGb,
    diskTotalGb: disk.totalGb,
    netRxBytesPerSec: null,
    netTxBytesPerSec: null,
    services,
    collectedAt: new Date().toISOString(),
  };
}

export function createVpsAgentServer(cfg: VpsAgentConfig): http.Server {
  return http.createServer(async (req, res) => {
    const urlPath = (req.url || '/').split('?')[0];
    if (req.method !== 'GET') {
      res.writeHead(405, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Method not allowed' }));
      return;
    }

    if (urlPath === '/health') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: true, time: new Date().toISOString() }));
      return;
    }

    if (urlPath === '/metrics') {
      const auth = req.headers.authorization;
      const provided = auth?.startsWith('Bearer ') ? auth.slice(7).trim() : undefined;
      if (!timingSafeMatch(provided, cfg.token)) {
        res.writeHead(401, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Unauthorized' }));
        return;
      }
      const metrics = await collectAgentMetrics(cfg.services);
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(metrics));
      return;
    }

    res.writeHead(404, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Not found' }));
  });
}

const isDirectRun =
  process.argv[1] && import.meta.url.endsWith(process.argv[1].replace(/\\/g, '/'));

if (isDirectRun) {
  const host = process.env.VPS_AGENT_HOST || '127.0.0.1';
  const port = Number(process.env.VPS_AGENT_PORT || 9410);
  const token = process.env.VPS_AGENT_TOKEN || '';
  const services = (process.env.VPS_AGENT_SERVICES || 'nginx,docker,postgresql,redis')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  if (!token) {
    console.error('[vps-agent] VPS_AGENT_TOKEN must be set.');
    process.exit(1);
  }

  const server = createVpsAgentServer({ host, port, token, services });
  server.listen(port, host, () => {
    console.log(`[vps-agent] Read-only metrics listening on http://${host}:${port}`);
  });
}
