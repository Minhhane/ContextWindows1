import fs from 'node:fs/promises';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import type { AiProviderSnapshot, AiQuotaGroup, LimitWindow } from '@pd/shared';

const execFileAsync = promisify(execFile);

export function parseAgyUsageJson(raw: unknown, selectedGroupId = 'lowest'): {
  planLabel: string | null;
  groups: AiQuotaGroup[];
  fiveHour: LimitWindow | null;
  weekly: LimitWindow | null;
  activeGroupId: string | null;
} {
  const groups: AiQuotaGroup[] = [];
  const obj = (raw ?? {}) as {
    plan?: string;
    plan_label?: string;
    command?: { data?: { groups?: Array<Record<string, unknown>> } };
    groups?: Array<Record<string, unknown>>;
    rate_limits?: Record<string, unknown>;
  };

  const rawGroups = obj.command?.data?.groups ?? obj.groups ?? [];
  for (let i = 0; i < rawGroups.length; i++) {
    const g = rawGroups[i]!;
    const id = String(g.id ?? g.name ?? `group-${i}`);
    const label = String(g.label ?? g.name ?? id);
    const buckets = Array.isArray(g.buckets) ? (g.buckets as Array<Record<string, unknown>>) : [];

    let fiveHour: LimitWindow | null = null;
    let weekly: LimitWindow | null = null;

    for (const b of buckets) {
      const win = String(b.window ?? b.label ?? '').toLowerCase();
      const remFrac =
        typeof b.remaining_fraction === 'number'
          ? b.remaining_fraction
          : typeof b.remainingFraction === 'number'
            ? b.remainingFraction
            : null;
      const usedPct =
        remFrac !== null
          ? Math.max(0, Math.min(100, Math.round((1 - remFrac) * 1000) / 10))
          : typeof b.used_percentage === 'number'
            ? Math.max(0, Math.min(100, b.used_percentage))
            : null;
      const resetsAt =
        typeof b.reset_time === 'string'
          ? b.reset_time
          : typeof b.resetsAt === 'string'
            ? b.resetsAt
            : null;
      if (usedPct === null) continue;
      if (win.includes('5') || win.includes('hour')) {
        fiveHour = { usedPercent: usedPct, resetsAt, windowMinutes: 300 };
      } else if (win.includes('week') || win.includes('7')) {
        weekly = { usedPercent: usedPct, resetsAt, windowMinutes: 10080 };
      }
    }

    if (fiveHour || weekly) {
      groups.push({ id, label, fiveHour, weekly });
    }
  }

  let picked: AiQuotaGroup | undefined;
  if (selectedGroupId && selectedGroupId !== 'lowest') {
    picked = groups.find((g) => g.id === selectedGroupId);
  }
  if (!picked && groups.length > 0) {
    picked = [...groups].sort((a, b) => {
      const aMax = Math.max(a.fiveHour?.usedPercent ?? -1, a.weekly?.usedPercent ?? -1);
      const bMax = Math.max(b.fiveHour?.usedPercent ?? -1, b.weekly?.usedPercent ?? -1);
      return bMax - aMax; // highest used = lowest remaining
    })[0];
  }

  return {
    planLabel: obj.plan_label ?? obj.plan ?? null,
    groups,
    fiveHour: picked?.fiveHour ?? null,
    weekly: picked?.weekly ?? null,
    activeGroupId: picked?.id ?? null,
  };
}

export async function readAntigravitySnapshot(
  dataDir: string,
  selectedGroupId = 'lowest',
): Promise<AiProviderSnapshot> {
  const base: AiProviderSnapshot = {
    providerId: 'antigravity',
    displayName: 'Antigravity',
    planLabel: null,
    status: 'not_configured',
    source: 'antigravity-bridge',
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

  // 1. Primary: statusline bridge JSON file
  const bridgeFile = path.join(dataDir, 'bridges', 'antigravity.json');
  try {
    const raw = JSON.parse(await fs.readFile(bridgeFile, 'utf8')) as {
      updatedAt?: string;
      payload?: unknown;
    };
    const parsed = parseAgyUsageJson(raw.payload ?? raw, selectedGroupId);
    if (parsed.fiveHour || parsed.weekly) {
      const updatedAt = raw.updatedAt ?? new Date().toISOString();
      const ageMs = Date.now() - Date.parse(updatedAt);
      return {
        ...base,
        status: ageMs > 15 * 60_000 ? 'stale' : 'ok',
        source: 'antigravity-bridge',
        updatedAt,
        planLabel: parsed.planLabel,
        groups: parsed.groups,
        selectedGroupId: parsed.activeGroupId,
        fiveHour: parsed.fiveHour,
        weekly: parsed.weekly,
      };
    }
  } catch {
    // Bridge file missing or empty — fall back to CLI probe
  }

  // 2. Secondary: official agy usage --json CLI (only if installed)
  try {
    const { stdout } = await execFileAsync('agy', ['usage', '--json'], {
      timeout: 8000,
      windowsHide: true,
    });
    const parsed = parseAgyUsageJson(JSON.parse(stdout), selectedGroupId);
    return {
      ...base,
      status: parsed.fiveHour || parsed.weekly ? 'ok' : 'unsupported',
      source: 'agy-cli',
      updatedAt: new Date().toISOString(),
      planLabel: parsed.planLabel,
      groups: parsed.groups,
      selectedGroupId: parsed.activeGroupId,
      fiveHour: parsed.fiveHour,
      weekly: parsed.weekly,
      statusMessage:
        parsed.fiveHour || parsed.weekly
          ? undefined
          : 'agy returned no quota buckets (may be API-key login).',
    };
  } catch (err) {
    const code = (err as { code?: string })?.code;
    const msg =
      code === 'ENOENT'
        ? 'Install agy CLI or run scripts/agy-statusline-bridge.mjs --install'
        : err instanceof Error
          ? err.message
          : 'agy CLI unavailable';
    return {
      ...base,
      status: 'not_configured',
      statusMessage: msg,
    };
  }
}
