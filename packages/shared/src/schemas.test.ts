import { describe, expect, it } from 'vitest';
import {
  applyPreset,
  createDefaultConfig,
  DashboardConfigSchema,
  normalizePercent,
  pushBoundedHistory,
  remainingPercentFromUsed,
  stripConfigSecrets,
} from './index.js';

describe('@pd/shared schemas & helpers', () => {
  it('validates default reference config with Asia/Ho_Chi_Minh timezone', () => {
    const cfg = createDefaultConfig();
    const parsed = DashboardConfigSchema.parse(cfg);
    expect(parsed.activePreset).toBe('reference');
    expect(parsed.settings.clock.timezone).toBe('Asia/Ho_Chi_Minh');
    expect(parsed.widgets.clock.visible).toBe(true);
    expect(parsed.widgets['ai-usage'].visible).toBe(true);
  });

  it('applies presets cleanly without mutating previous config', () => {
    const base = createDefaultConfig();
    const minimal = applyPreset(base, 'minimal');
    expect(minimal.activePreset).toBe('minimal');
    expect(minimal.widgets.weather.visible).toBe(false);
    expect(base.widgets.weather.visible).toBe(true);
  });

  it('strips VPS bearer tokens in public config output', () => {
    const cfg = createDefaultConfig();
    cfg.settings.vps.servers.push({
      id: 'srv-1',
      name: 'web-prod',
      url: 'http://127.0.0.1:9410',
      token: 'super-secret-token',
      pollIntervalSec: 10,
      enabled: true,
    });
    const pub = stripConfigSecrets(cfg);
    expect(pub.settings.vps.servers[0]?.hasToken).toBe(true);
    expect('token' in (pub.settings.vps.servers[0] ?? {})).toBe(false);
  });

  it('preserves null instead of coercing to zero', () => {
    expect(normalizePercent(null)).toBeNull();
    expect(normalizePercent(undefined)).toBeNull();
    expect(normalizePercent(Number.NaN)).toBeNull();
    expect(normalizePercent(42.36)).toBe(42.4);
    expect(normalizePercent(120)).toBe(100);
    expect(remainingPercentFromUsed(38)).toBe(62);
  });

  it('caps sparkline ring buffer at maxPoints', () => {
    let arr: number[] = [];
    for (let i = 0; i < 85; i++) {
      arr = pushBoundedHistory(arr, i % 100, 60);
    }
    expect(arr.length).toBe(60);
    expect(arr[arr.length - 1]).toBe(84);
  });
});
