import { spawn } from 'node:child_process';
import type { AiProviderSnapshot, LimitWindow } from '@pd/shared';

export function parseCodexRateLimits(result: unknown): {
  planLabel: string | null;
  fiveHour: LimitWindow | null;
  weekly: LimitWindow | null;
} {
  const obj = (result ?? {}) as {
    planType?: string;
    rateLimits?: {
      primary?: { usedPercent?: number; resetsAt?: number | string; windowDurationMins?: number };
      secondary?: { usedPercent?: number; resetsAt?: number | string; windowDurationMins?: number };
      windows?: Array<{ usedPercent?: number; resetsAt?: number | string; windowDurationMins?: number }>;
    };
    buckets?: Array<{ usedPercent?: number; resetsAt?: number | string; windowDurationMins?: number }>;
  };

  const candidates: Array<{ usedPercent?: number; resetsAt?: number | string; windowDurationMins?: number }> = [];
  if (obj.rateLimits?.primary) candidates.push(obj.rateLimits.primary);
  if (obj.rateLimits?.secondary) candidates.push(obj.rateLimits.secondary);
  if (Array.isArray(obj.rateLimits?.windows)) candidates.push(...obj.rateLimits.windows);
  if (Array.isArray(obj.buckets)) candidates.push(...obj.buckets);

  let fiveHour: LimitWindow | null = null;
  let weekly: LimitWindow | null = null;

  for (const w of candidates) {
    if (typeof w.usedPercent !== 'number') continue;
    const mins = typeof w.windowDurationMins === 'number' ? w.windowDurationMins : 0;
    const resetsAt =
      typeof w.resetsAt === 'number'
        ? new Date(w.resetsAt < 10_000_000_000 ? w.resetsAt * 1000 : w.resetsAt).toISOString()
        : typeof w.resetsAt === 'string'
          ? w.resetsAt
          : null;
    const entry: LimitWindow = {
      usedPercent: Math.max(0, Math.min(100, w.usedPercent)),
      resetsAt,
      windowMinutes: mins || 300,
    };
    if (mins === 300 || (mins > 0 && mins <= 360)) {
      fiveHour = entry;
    } else if (mins === 10080 || mins >= 1440) {
      weekly = entry;
    }
  }

  return {
    planLabel: typeof obj.planType === 'string' ? obj.planType : null,
    fiveHour,
    weekly,
  };
}

export async function readCodexSnapshot(): Promise<AiProviderSnapshot> {
  const base: AiProviderSnapshot = {
    providerId: 'codex',
    displayName: 'Codex',
    planLabel: null,
    status: 'not_configured',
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
  };

  return new Promise<AiProviderSnapshot>((resolve) => {
    let settled = false;
    let buffer = '';
    const proc = spawn('codex', ['app-server', '--listen', 'stdio://'], {
      stdio: ['pipe', 'pipe', 'ignore'],
      windowsHide: true,
    });

    const finish = (snap: AiProviderSnapshot) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      try {
        proc.stdin.end();
      } catch {
        // ignore
      }
      try {
        if (!proc.killed) proc.kill();
      } catch {
        // ignore
      }
      resolve(snap);
    };

    const timer = setTimeout(() => {
      finish({
        ...base,
        status: 'offline',
        statusMessage: 'codex app-server timed out.',
      });
    }, 6000);

    proc.on('error', (err) => {
      const code = (err as { code?: string })?.code;
      finish({
        ...base,
        status: 'not_configured',
        statusMessage:
          code === 'ENOENT' ? 'codex CLI not installed on PATH.' : err.message,
      });
    });

    proc.stdout.setEncoding('utf8');
    proc.stdout.on('data', (chunk: string) => {
      buffer += chunk;
      const lines = buffer.split(/\r?\n/);
      buffer = lines.pop() ?? '';
      for (const line of lines) {
        if (!line.trim()) continue;
        try {
          const msg = JSON.parse(line) as { id?: number; result?: unknown; error?: { message?: string } };
          if (msg.id === 1 && !msg.error) {
            proc.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', method: 'initialized', params: {} })}\n`);
            proc.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'account/rateLimits/read', params: {} })}\n`);
          } else if (msg.id === 2) {
            if (msg.error) {
              finish({
                ...base,
                status: 'auth_required',
                statusMessage: msg.error.message || 'Sign in to Codex CLI.',
              });
            } else {
              const parsed = parseCodexRateLimits(msg.result);
              finish({
                ...base,
                status: parsed.fiveHour || parsed.weekly ? 'ok' : 'unsupported',
                updatedAt: new Date().toISOString(),
                planLabel: parsed.planLabel,
                fiveHour: parsed.fiveHour,
                weekly: parsed.weekly,
                statusMessage:
                  parsed.fiveHour || parsed.weekly
                    ? undefined
                    : 'No rate limit windows returned by codex.',
              });
            }
          }
        } catch {
          // Ignore non-JSON lines
        }
      }
    });

    try {
      proc.stdin.write(
        `${JSON.stringify({
          jsonrpc: '2.0',
          id: 1,
          method: 'initialize',
          params: {
            clientInfo: { name: 'personal-dashboard', version: '1.0.0' },
          },
        })}\n`,
      );
    } catch {
      finish({ ...base, status: 'not_configured', statusMessage: 'codex CLI not installed on PATH.' });
    }
  });
}
