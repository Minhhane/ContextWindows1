import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import type { AiProviderSnapshot, LimitWindow } from '@pd/shared';

export function parseClaudeStatusline(raw: unknown): {
  planLabel: string | null;
  fiveHour: LimitWindow | null;
  weekly: LimitWindow | null;
} {
  const obj = (raw ?? {}) as {
    plan?: string;
    rate_limits?: {
      five_hour?: { used_percentage?: number; resets_at?: number | string };
      seven_day?: { used_percentage?: number; resets_at?: number | string };
    };
  };

  const toIso = (val: number | string | undefined): string | null => {
    if (typeof val === 'number' && Number.isFinite(val)) {
      // Claude statusline uses Unix seconds
      const ms = val < 10_000_000_000 ? val * 1000 : val;
      return new Date(ms).toISOString();
    }
    if (typeof val === 'string' && !Number.isNaN(Date.parse(val))) {
      return new Date(val).toISOString();
    }
    return null;
  };

  const fh = obj.rate_limits?.five_hour;
  const wk = obj.rate_limits?.seven_day;

  return {
    planLabel: typeof obj.plan === 'string' ? obj.plan : null,
    fiveHour:
      typeof fh?.used_percentage === 'number'
        ? {
            usedPercent: Math.max(0, Math.min(100, fh.used_percentage)),
            resetsAt: toIso(fh.resets_at),
            windowMinutes: 300,
          }
        : null,
    weekly:
      typeof wk?.used_percentage === 'number'
        ? {
            usedPercent: Math.max(0, Math.min(100, wk.used_percentage)),
            resetsAt: toIso(wk.resets_at),
            windowMinutes: 10080,
          }
        : null,
  };
}

// Read-only numeric token counter from ~/.claude/projects/**/*.jsonl
// Deduplicates by message/request ID; NEVER reads or stores prompt/message text
export async function scanClaudeLocalTokenCounts(projectsDir?: string): Promise<{
  todayTokens: number | null;
  weekTokens: number | null;
  requestCount: number | null;
}> {
  const dir = projectsDir ?? path.join(os.homedir(), '.claude', 'projects');
  try {
    await fs.access(dir);
  } catch {
    return { todayTokens: null, weekTokens: null, requestCount: null };
  }

  const seenIds = new Set<string>();
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);
  const weekAgoMs = Date.now() - 7 * 86_400_000;

  let todayTokens = 0;
  let weekTokens = 0;
  let requestCount = 0;

  async function walk(cur: string, depth = 0): Promise<void> {
    if (depth > 3) return;
    let entries;
    try {
      entries = await fs.readdir(cur, { withFileTypes: true });
    } catch {
      return;
    }
    for (const e of entries) {
      const full = path.join(cur, e.name);
      if (e.isDirectory()) {
        await walk(full, depth + 1);
      } else if (e.isFile() && e.name.endsWith('.jsonl')) {
        try {
          const stat = await fs.stat(full);
          if (stat.mtimeMs < weekAgoMs) continue;
          const content = await fs.readFile(full, 'utf8');
          for (const line of content.split(/\r?\n/)) {
            if (!line) continue;
            try {
              const row = JSON.parse(line) as {
                requestId?: string;
                uuid?: string;
                timestamp?: string;
                message?: {
                  id?: string;
                  usage?: {
                    input_tokens?: number;
                    output_tokens?: number;
                    cache_creation_input_tokens?: number;
                    cache_read_input_tokens?: number;
                  };
                };
              };
              const usage = row.message?.usage;
              if (!usage) continue;
              const dedupeId = row.message?.id || row.requestId || row.uuid;
              if (dedupeId) {
                if (seenIds.has(dedupeId)) continue;
                seenIds.add(dedupeId);
              }
              const total =
                (usage.input_tokens ?? 0) +
                (usage.output_tokens ?? 0) +
                (usage.cache_creation_input_tokens ?? 0) +
                (usage.cache_read_input_tokens ?? 0);
              const ts = row.timestamp ? Date.parse(row.timestamp) : stat.mtimeMs;
              if (ts >= weekAgoMs) {
                weekTokens += total;
                requestCount += 1;
                if (ts >= startOfToday.getTime()) {
                  todayTokens += total;
                }
              }
            } catch {
              // Skip malformed line
            }
          }
        } catch {
          // Ignore unreadable file
        }
      }
    }
  }

  await walk(dir);
  if (requestCount === 0) {
    return { todayTokens: null, weekTokens: null, requestCount: null };
  }
  return { todayTokens, weekTokens, requestCount };
}

export async function readClaudeSnapshot(dataDir: string): Promise<AiProviderSnapshot> {
  const bridgeFile = path.join(dataDir, 'bridges', 'claude.json');
  const localTokens = await scanClaudeLocalTokenCounts();

  const base: AiProviderSnapshot = {
    providerId: 'claude',
    displayName: 'Claude',
    planLabel: null,
    status: 'not_configured',
    source: 'claude-bridge',
    updatedAt: null,
    todayTokens: localTokens.todayTokens,
    sessionTokens: null,
    weekTokens: localTokens.weekTokens,
    requestCount: localTokens.requestCount,
    tokensScopeLabel: localTokens.requestCount !== null ? 'trên máy này' : null,
    fiveHour: null,
    weekly: null,
    groups: [],
    selectedGroupId: null,
  };

  try {
    const raw = JSON.parse(await fs.readFile(bridgeFile, 'utf8')) as {
      updatedAt?: string;
      payload?: unknown;
    };
    const parsed = parseClaudeStatusline(raw.payload ?? raw);
    if (parsed.fiveHour || parsed.weekly) {
      const updatedAt = raw.updatedAt ?? new Date().toISOString();
      const ageMs = Date.now() - Date.parse(updatedAt);
      return {
        ...base,
        status: ageMs > 15 * 60_000 ? 'stale' : 'ok',
        updatedAt,
        planLabel: parsed.planLabel,
        fiveHour: parsed.fiveHour,
        weekly: parsed.weekly,
      };
    }
  } catch {
    // Bridge file missing
  }

  return {
    ...base,
    statusMessage: 'Run scripts/claude-statusline-bridge.mjs --install to link Claude Code.',
  };
}
