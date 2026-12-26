import { describe, expect, it } from 'vitest';
import type { AddressInfo } from 'node:net';
import { createVpsAgentServer } from '../../vps-agent/src/index.js';
import { parseAgyUsageJson } from './providers/ai/antigravity.js';
import { parseClaudeStatusline } from './providers/ai/claude.js';
import { parseCodexRateLimits } from './providers/ai/codex.js';
import { VpsPoller } from './providers/vps.js';

describe('AI provider parsers & VPS agent integration', () => {
  it('parses Antigravity groups and picks lowest remaining by default', () => {
    const parsed = parseAgyUsageJson({
      plan: 'Pro',
      command: {
        data: {
          groups: [
            {
              id: 'partner',
              label: 'Claude / GPT',
              buckets: [{ window: '5h', remaining_fraction: 0.8, reset_time: '2026-12-26T16:00:00Z' }],
            },
            {
              id: 'gemini',
              label: 'Gemini',
              buckets: [
                { window: '5h', remaining_fraction: 0.37, reset_time: '2026-12-26T15:30:00Z' },
                { window: 'weekly', remaining_fraction: 0.28, reset_time: '2026-12-30T10:00:00Z' },
              ],
            },
          ],
        },
      },
    });
    expect(parsed.activeGroupId).toBe('gemini');
    expect(parsed.fiveHour?.usedPercent).toBe(63);
    expect(parsed.weekly?.usedPercent).toBe(72);
  });

  it('parses Claude statusline Unix seconds safely and handles missing fields', () => {
    const parsed = parseClaudeStatusline({
      plan: 'Max 5x',
      rate_limits: {
        five_hour: { used_percentage: 38, resets_at: 1798280000 },
      },
    });
    expect(parsed.fiveHour?.usedPercent).toBe(38);
    expect(parsed.fiveHour?.resetsAt).toBeTruthy();
    expect(parsed.weekly).toBeNull();
  });

  it('classifies Codex rate limit windows by windowDurationMins', () => {
    const parsed = parseCodexRateLimits({
      planType: 'Plus',
      rateLimits: {
        primary: { usedPercent: 22, windowDurationMins: 300, resetsAt: 1798280000 },
        secondary: { usedPercent: 41, windowDurationMins: 10080, resetsAt: 1798500000 },
      },
    });
    expect(parsed.fiveHour?.usedPercent).toBe(22);
    expect(parsed.weekly?.usedPercent).toBe(41);
  });

  it('connects to local vps-agent, rejects bad token, and caps sparkline at 60', async () => {
    const token = 'test-bearer-token-12345';
    const agent = createVpsAgentServer({
      host: '127.0.0.1',
      port: 0,
      token,
      services: ['nginx'],
    });
    await new Promise<void>((resolve) => agent.listen(0, '127.0.0.1', () => resolve()));
    const { port } = agent.address() as AddressInfo;
    const url = `http://127.0.0.1:${port}`;

    try {
      const poller = new VpsPoller();
      const bad = await poller.testConnection(url, 'wrong-token');
      expect(bad.ok).toBe(false);
      expect(bad.status).toBe('auth_required');

      const good = await poller.testConnection(url, token);
      expect(good.ok).toBe(true);

      const snap = await poller.pollAll(
        [{ id: 'local-test', name: 'local-agent', url, token, pollIntervalSec: 10, enabled: true }],
        'local-test',
      );
      expect(snap.status).toBe('ok');
      expect(snap.data?.servers[0]?.online).toBe(true);
      expect(snap.data?.servers[0]?.cpuHistory.length).toBeLessThanOrEqual(60);
    } finally {
      await new Promise<void>((resolve) => agent.close(() => resolve()));
    }
  });
});
