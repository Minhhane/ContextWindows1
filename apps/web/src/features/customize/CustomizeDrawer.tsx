import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Plus, RotateCcw, Trash2, X } from 'lucide-react';
import {
  PRESETS,
  WIDGET_IDS,
  WIDGET_REGISTRY,
  type PresetId,
  type WidgetId,
} from '@pd/shared';
import {
  setPendingVpsToken,
  useDashboardStore,
} from '../../dashboard/store';

const TIMEZONES = [
  'Asia/Ho_Chi_Minh',
  'Asia/Bangkok',
  'Asia/Tokyo',
  'Asia/Singapore',
  'Europe/London',
  'Europe/Paris',
  'America/New_York',
  'America/Los_Angeles',
  'UTC',
];

const PRESET_ORDER: Array<Exclude<PresetId, 'custom'>> = [
  'reference',
  'minimal',
  'developer',
  'full',
];

export function CustomizeDrawer() {
  const drawerOpen = useDashboardStore((s) => s.drawerOpen);
  const draft = useDashboardStore((s) => s.draftConfig);
  const saving = useDashboardStore((s) => s.saving);
  const saveError = useDashboardStore((s) => s.saveError);
  const closeDrawerCancel = useDashboardStore((s) => s.closeDrawerCancel);
  const updateDraft = useDashboardStore((s) => s.updateDraft);
  const applyDraftPreset = useDashboardStore((s) => s.applyDraftPreset);
  const resetDraftToDefault = useDashboardStore((s) => s.resetDraftToDefault);
  const saveDraft = useDashboardStore((s) => s.saveDraft);
  const testSource = useDashboardStore((s) => s.testSource);

  const [testResults, setTestResults] = useState<Record<string, { ok: boolean; message: string }>>({});
  const [testingKey, setTestingKey] = useState<string | null>(null);
  const [newVpsName, setNewVpsName] = useState('');
  const [newVpsUrl, setNewVpsUrl] = useState('http://127.0.0.1:9410');
  const [newVpsToken, setNewVpsToken] = useState('');

  useEffect(() => {
    if (!drawerOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        closeDrawerCancel();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [drawerOpen, closeDrawerCancel]);

  const runTest = async (key: string, source: string, payload?: Record<string, unknown>) => {
    setTestingKey(key);
    const res = await testSource(source, payload);
    setTestResults((prev) => ({ ...prev, [key]: { ok: res.ok, message: res.message } }));
    if (key === 'weather' && res.ok && res.data && typeof res.data === 'object') {
      const geo = res.data as { name?: string; latitude?: number; longitude?: number };
      if (typeof geo.latitude === 'number' && typeof geo.longitude === 'number') {
        updateDraft((d) => {
          d.settings.weather.latitude = geo.latitude!;
          d.settings.weather.longitude = geo.longitude!;
          if (typeof geo.name === 'string' && geo.name.trim()) {
            d.settings.weather.locationName = geo.name;
          }
          return d;
        });
      }
    }
    setTestingKey(null);
  };

  const toggleWidget = (id: WidgetId, checked: boolean) => {
    updateDraft((d) => {
      d.activePreset = 'custom';
      d.widgets[id].visible = checked;
      return d;
    });
  };

  const toggleMetric = (widgetId: WidgetId, metricId: string, checked: boolean) => {
    updateDraft((d) => {
      d.activePreset = 'custom';
      d.widgets[widgetId].metrics[metricId] = checked;
      return d;
    });
  };

  const addVpsServer = () => {
    const name = newVpsName.trim();
    const url = newVpsUrl.trim();
    if (!name || !url) return;
    const id = `vps-${Date.now()}`;
    if (newVpsToken.trim()) {
      setPendingVpsToken(id, newVpsToken.trim());
    }
    updateDraft((d) => {
      d.settings.vps.servers.push({
        id,
        name,
        url,
        hasToken: Boolean(newVpsToken.trim()),
        pollIntervalSec: 10,
        enabled: true,
      });
      if (!d.settings.vps.selectedServerId) {
        d.settings.vps.selectedServerId = id;
      }
      return d;
    });
    setNewVpsName('');
    setNewVpsToken('');
  };

  const removeVpsServer = (id: string) => {
    updateDraft((d) => {
      d.settings.vps.servers = d.settings.vps.servers.filter((s) => s.id !== id);
      if (d.settings.vps.selectedServerId === id) {
        d.settings.vps.selectedServerId = d.settings.vps.servers[0]?.id ?? null;
      }
      return d;
    });
  };

  return (
    <AnimatePresence>
      {drawerOpen && draft && (
        <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label="Customize Dashboard">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={closeDrawerCancel}
            className="absolute inset-0"
            style={{ backgroundColor: 'var(--backdrop-drawer)' }}
          />

          <motion.aside
            data-testid="customize-drawer"
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', stiffness: 360, damping: 34 }}
            className="glass-panel-strong relative z-10 flex h-full w-full max-w-[410px] flex-col rounded-none sm:rounded-l-[22px]"
          >
            {/* Header */}
            <div
              className="flex items-center justify-between px-4 py-3.5"
              style={{ borderBottom: '1px solid var(--divider)' }}
            >
              <div>
                <h2 className="text-[15px] font-semibold" style={{ color: 'var(--text-primary)' }}>
                  Customize Dashboard
                </h2>
                <p className="text-[12px]" style={{ color: 'var(--text-muted)' }}>
                  Live preview · Save commits to data/config.json
                </p>
              </div>
              <button
                type="button"
                onClick={closeDrawerCancel}
                aria-label="Close Customize drawer"
                className="focus-ring rounded-lg p-1.5 cursor-pointer hover:opacity-80"
                style={{ color: 'var(--text-secondary)' }}
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Scrollable Body */}
            <div className="flex-1 overflow-y-auto px-4 py-3.5 space-y-4">
              {/* Presets */}
              <section>
                <div className="mb-2 text-[12px] font-semibold uppercase tracking-wide" style={{ color: 'var(--text-muted)' }}>
                  Presets
                </div>
                <div className="grid grid-cols-4 gap-1.5">
                  {PRESET_ORDER.map((presetId) => {
                    const active = draft.activePreset === presetId;
                    return (
                      <button
                        key={presetId}
                        type="button"
                        data-testid={`preset-${presetId}`}
                        onClick={() => applyDraftPreset(presetId)}
                        className="focus-ring rounded-lg px-2 py-1.5 text-[12px] font-medium cursor-pointer transition"
                        style={{
                          background: active ? 'rgba(103, 183, 255, 0.2)' : 'var(--glass-fill-soft)',
                          border: `1px solid ${active ? 'var(--accent-blue)' : 'var(--glass-border)'}`,
                          color: active ? 'var(--accent-blue)' : 'var(--text-secondary)',
                        }}
                      >
                        {PRESETS[presetId].label}
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* Default Demo Mode */}
              <label
                className="glass-subsurface flex items-center justify-between px-3 py-2 text-[12px] cursor-pointer"
                style={{ color: 'var(--text-primary)' }}
              >
                <span>Start in Demo Preview mode</span>
                <input
                  type="checkbox"
                  checked={draft.demoMode}
                  onChange={(e) =>
                    updateDraft((d) => {
                      d.demoMode = e.target.checked;
                      return d;
                    })
                  }
                  className="h-4 w-4 accent-[#67b7ff]"
                />
              </label>

              {/* Modules & Child Checkboxes */}
              <section className="space-y-3">
                <div className="text-[12px] font-semibold uppercase tracking-wide" style={{ color: 'var(--text-muted)' }}>
                  Modules & Metrics
                </div>
                {WIDGET_IDS.map((widgetId) => {
                  const meta = WIDGET_REGISTRY[widgetId];
                  const state = draft.widgets[widgetId];
                  return (
                    <div key={widgetId} className="glass-subsurface p-3 space-y-2">
                      <label className="flex items-center justify-between gap-2 cursor-pointer">
                        <span className="flex items-center gap-2 min-w-0">
                          <input
                            type="checkbox"
                            data-testid={`toggle-widget-${widgetId}`}
                            checked={state.visible}
                            onChange={(e) => toggleWidget(widgetId, e.target.checked)}
                            className="h-4 w-4 accent-[#67b7ff]"
                          />
                          <span className="text-[13px] font-semibold" style={{ color: 'var(--text-primary)' }}>
                            {meta.name}
                          </span>
                        </span>
                        <span className="text-[12px] capitalize" style={{ color: 'var(--text-muted)' }}>
                          {meta.zone}
                        </span>
                      </label>

                      <div className="grid grid-cols-2 gap-x-2 gap-y-1.5 pl-6">
                        {meta.metrics.map((metric) => (
                          <label
                            key={metric.id}
                            className="flex items-center gap-1.5 text-[12px] cursor-pointer"
                            style={{ color: state.visible ? 'var(--text-secondary)' : 'var(--text-muted)' }}
                          >
                            <input
                              type="checkbox"
                              data-testid={`toggle-metric-${widgetId}-${metric.id}`}
                              checked={Boolean(state.metrics[metric.id])}
                              disabled={!state.visible}
                              onChange={(e) => toggleMetric(widgetId, metric.id, e.target.checked)}
                              className="h-3.5 w-3.5 accent-[#67b7ff]"
                            />
                            <span className="truncate">{metric.label}</span>
                          </label>
                        ))}
                      </div>

                      {/* Inline Module Settings */}
                      {widgetId === 'clock' && state.visible && (
                        <div className="pl-6 pt-1.5 flex items-center gap-2" style={{ borderTop: '1px solid var(--divider)' }}>
                          <select
                            aria-label="Timezone"
                            value={draft.settings.clock.timezone}
                            onChange={(e) =>
                              updateDraft((d) => {
                                d.settings.clock.timezone = e.target.value;
                                return d;
                              })
                            }
                            className="flex-1 rounded-md px-2 py-1 text-[12px]"
                            style={{
                              background: 'var(--bg-canvas)',
                              border: '1px solid var(--glass-border)',
                              color: 'var(--text-primary)',
                            }}
                          >
                            {TIMEZONES.map((tz) => (
                              <option key={tz} value={tz}>
                                {tz}
                              </option>
                            ))}
                          </select>
                          <select
                            aria-label="Hour format"
                            value={draft.settings.clock.hourFormat}
                            onChange={(e) =>
                              updateDraft((d) => {
                                d.settings.clock.hourFormat = e.target.value as '12h' | '24h';
                                return d;
                              })
                            }
                            className="rounded-md px-2 py-1 text-[12px]"
                            style={{
                              background: 'var(--bg-canvas)',
                              border: '1px solid var(--glass-border)',
                              color: 'var(--text-primary)',
                            }}
                          >
                            <option value="24h">24h</option>
                            <option value="12h">12h</option>
                          </select>
                        </div>
                      )}

                      {widgetId === 'weather' && state.visible && (
                        <div className="pl-6 pt-1.5 space-y-1.5" style={{ borderTop: '1px solid var(--divider)' }}>
                          <div className="flex items-center gap-1.5">
                            <input
                              type="text"
                              placeholder="City (e.g. Hanoi)"
                              value={draft.settings.weather.locationName}
                              onChange={(e) =>
                                updateDraft((d) => {
                                  d.settings.weather.locationName = e.target.value;
                                  d.settings.weather.latitude = null;
                                  d.settings.weather.longitude = null;
                                  return d;
                                })
                              }
                              className="flex-1 min-w-0 rounded-md px-2 py-1 text-[12px]"
                              style={{
                                background: 'var(--bg-canvas)',
                                border: '1px solid var(--glass-border)',
                                color: 'var(--text-primary)',
                              }}
                            />
                            <select
                              aria-label="Temperature unit"
                              value={draft.settings.weather.unit}
                              onChange={(e) =>
                                updateDraft((d) => {
                                  d.settings.weather.unit = e.target.value as 'C' | 'F';
                                  return d;
                                })
                              }
                              className="rounded-md px-2 py-1 text-[12px]"
                              style={{
                                background: 'var(--bg-canvas)',
                                border: '1px solid var(--glass-border)',
                                color: 'var(--text-primary)',
                              }}
                            >
                              <option value="C">°C</option>
                              <option value="F">°F</option>
                            </select>
                            <button
                              type="button"
                              disabled={testingKey === 'weather'}
                              onClick={() =>
                                void runTest('weather', 'weather', {
                                  city: draft.settings.weather.locationName,
                                }).then((_) => undefined)
                              }
                              className="rounded-md px-2 py-1 text-[12px] font-medium cursor-pointer"
                              style={{
                                border: '1px solid var(--glass-border)',
                                color: 'var(--accent-blue)',
                              }}
                            >
                              {testingKey === 'weather' ? '…' : 'Test'}
                            </button>
                          </div>
                          {testResults.weather && (
                            <p
                              className="text-[12px]"
                              style={{
                                color: testResults.weather.ok ? 'var(--accent-green)' : 'var(--accent-amber)',
                              }}
                            >
                              {testResults.weather.message}
                            </p>
                          )}
                        </div>
                      )}

                      {widgetId === 'pomodoro' && state.visible && (
                        <div className="pl-6 pt-1.5 grid grid-cols-3 gap-1.5 text-[12px]" style={{ borderTop: '1px solid var(--divider)' }}>
                          <label className="flex flex-col gap-0.5" style={{ color: 'var(--text-muted)' }}>
                            Focus (m)
                            <input
                              type="number"
                              min={1}
                              max={120}
                              value={draft.settings.pomodoro.focusMinutes}
                              onChange={(e) =>
                                updateDraft((d) => {
                                  d.settings.pomodoro.focusMinutes = Math.max(1, Math.min(120, Number(e.target.value) || 25));
                                  return d;
                                })
                              }
                              className="rounded-md px-1.5 py-0.5 text-[12px]"
                              style={{
                                background: 'var(--bg-canvas)',
                                border: '1px solid var(--glass-border)',
                                color: 'var(--text-primary)',
                              }}
                            />
                          </label>
                          <label className="flex flex-col gap-0.5" style={{ color: 'var(--text-muted)' }}>
                            Short (m)
                            <input
                              type="number"
                              min={1}
                              max={60}
                              value={draft.settings.pomodoro.shortBreakMinutes}
                              onChange={(e) =>
                                updateDraft((d) => {
                                  d.settings.pomodoro.shortBreakMinutes = Math.max(1, Math.min(60, Number(e.target.value) || 5));
                                  return d;
                                })
                              }
                              className="rounded-md px-1.5 py-0.5 text-[12px]"
                              style={{
                                background: 'var(--bg-canvas)',
                                border: '1px solid var(--glass-border)',
                                color: 'var(--text-primary)',
                              }}
                            />
                          </label>
                          <label className="flex flex-col gap-0.5" style={{ color: 'var(--text-muted)' }}>
                            Cycles
                            <input
                              type="number"
                              min={1}
                              max={12}
                              value={draft.settings.pomodoro.cyclesBeforeLongBreak}
                              onChange={(e) =>
                                updateDraft((d) => {
                                  d.settings.pomodoro.cyclesBeforeLongBreak = Math.max(1, Math.min(12, Number(e.target.value) || 4));
                                  return d;
                                })
                              }
                              className="rounded-md px-1.5 py-0.5 text-[12px]"
                              style={{
                                background: 'var(--bg-canvas)',
                                border: '1px solid var(--glass-border)',
                                color: 'var(--text-primary)',
                              }}
                            />
                          </label>
                          <label className="col-span-3 flex items-center gap-4 pt-1" style={{ color: 'var(--text-secondary)' }}>
                            <span className="inline-flex items-center gap-1.5 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={draft.settings.pomodoro.soundEnabled}
                                onChange={(e) =>
                                  updateDraft((d) => {
                                    d.settings.pomodoro.soundEnabled = e.target.checked;
                                    return d;
                                  })
                                }
                              />
                              Sound
                            </span>
                            <span className="inline-flex items-center gap-1.5 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={draft.settings.pomodoro.autoStartNext}
                                onChange={(e) =>
                                  updateDraft((d) => {
                                    d.settings.pomodoro.autoStartNext = e.target.checked;
                                    return d;
                                  })
                                }
                              />
                              Auto-start
                            </span>
                          </label>
                        </div>
                      )}

                      {widgetId === 'ai-usage' && state.visible && (
                        <div className="pl-6 pt-1.5 flex flex-wrap gap-1.5" style={{ borderTop: '1px solid var(--divider)' }}>
                          {(['antigravity', 'claude', 'codex'] as const).map((p) => (
                            <button
                              key={p}
                              type="button"
                              onClick={() => void runTest(`ai-${p}`, `ai-${p}`)}
                              className="rounded-md px-2 py-0.5 text-[12px] cursor-pointer"
                              style={{
                                border: '1px solid var(--glass-border)',
                                color: 'var(--text-secondary)',
                              }}
                            >
                              Test {p}
                            </button>
                          ))}
                          {(['ai-antigravity', 'ai-claude', 'ai-codex'] as const).map(
                            (k) =>
                              testResults[k] && (
                                <p
                                  key={k}
                                  className="w-full text-[12px]"
                                  style={{
                                    color: testResults[k]?.ok ? 'var(--accent-green)' : 'var(--accent-amber)',
                                  }}
                                >
                                  {k.replace('ai-', '')}: {testResults[k]?.message}
                                </p>
                              ),
                          )}
                        </div>
                      )}

                      {widgetId === 'computer' && state.visible && (
                        <div className="pl-6 pt-1.5 flex items-center justify-between text-[12px]" style={{ borderTop: '1px solid var(--divider)', color: 'var(--text-muted)' }}>
                          <span>Poll interval (sec)</span>
                          <input
                            type="number"
                            min={2}
                            max={30}
                            value={draft.settings.computer.pollIntervalSec}
                            onChange={(e) =>
                              updateDraft((d) => {
                                d.settings.computer.pollIntervalSec = Math.max(2, Math.min(30, Number(e.target.value) || 3));
                                return d;
                              })
                            }
                            className="w-16 rounded-md px-2 py-0.5 text-[12px]"
                            style={{
                              background: 'var(--bg-canvas)',
                              border: '1px solid var(--glass-border)',
                              color: 'var(--text-primary)',
                            }}
                          />
                        </div>
                      )}

                      {widgetId === 'vps' && state.visible && (
                        <div className="pl-6 pt-1.5 space-y-2 text-[12px]" style={{ borderTop: '1px solid var(--divider)' }}>
                          {draft.settings.vps.servers.map((srv) => (
                            <div
                              key={srv.id}
                              className="flex items-center justify-between gap-2 rounded-md px-2 py-1"
                              style={{ background: 'var(--bg-canvas)', border: '1px solid var(--glass-border)' }}
                            >
                              <div className="min-w-0">
                                <div className="font-medium truncate" style={{ color: 'var(--text-primary)' }}>
                                  {srv.name}
                                </div>
                                <div className="truncate" style={{ color: 'var(--text-muted)' }}>
                                  {srv.url} {srv.hasToken ? '· token set' : '· no token'}
                                </div>
                              </div>
                              <div className="flex items-center gap-1 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => void runTest(`vps-${srv.id}`, 'vps', { url: srv.url })}
                                  className="rounded px-1.5 py-0.5 cursor-pointer"
                                  style={{ color: 'var(--accent-blue)' }}
                                >
                                  Test
                                </button>
                                <button
                                  type="button"
                                  aria-label={`Remove ${srv.name}`}
                                  onClick={() => removeVpsServer(srv.id)}
                                  className="rounded p-1 cursor-pointer"
                                  style={{ color: 'var(--accent-red)' }}
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </div>
                          ))}

                          <div className="grid grid-cols-1 gap-1.5">
                            <div className="flex gap-1.5">
                              <input
                                type="text"
                                placeholder="Name (web-prod)"
                                value={newVpsName}
                                onChange={(e) => setNewVpsName(e.target.value)}
                                className="flex-1 min-w-0 rounded-md px-2 py-1 text-[12px]"
                                style={{
                                  background: 'var(--bg-canvas)',
                                  border: '1px solid var(--glass-border)',
                                  color: 'var(--text-primary)',
                                }}
                              />
                              <input
                                type="text"
                                placeholder="http://127.0.0.1:9410"
                                value={newVpsUrl}
                                onChange={(e) => setNewVpsUrl(e.target.value)}
                                className="flex-1 min-w-0 rounded-md px-2 py-1 text-[12px]"
                                style={{
                                  background: 'var(--bg-canvas)',
                                  border: '1px solid var(--glass-border)',
                                  color: 'var(--text-primary)',
                                }}
                              />
                            </div>
                            <div className="flex gap-1.5">
                              <input
                                type="password"
                                placeholder="Bearer token (stored backend-only)"
                                value={newVpsToken}
                                onChange={(e) => setNewVpsToken(e.target.value)}
                                className="flex-1 min-w-0 rounded-md px-2 py-1 text-[12px]"
                                style={{
                                  background: 'var(--bg-canvas)',
                                  border: '1px solid var(--glass-border)',
                                  color: 'var(--text-primary)',
                                }}
                              />
                              <button
                                type="button"
                                onClick={addVpsServer}
                                className="inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[12px] font-medium cursor-pointer"
                                style={{
                                  background: 'rgba(103, 183, 255, 0.16)',
                                  border: '1px solid rgba(103, 183, 255, 0.35)',
                                  color: 'var(--accent-blue)',
                                }}
                              >
                                <Plus className="h-3.5 w-3.5" /> Add
                              </button>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </section>

              {saveError && (
                <div
                  className="rounded-lg px-3 py-2 text-[12px]"
                  style={{
                    background: 'rgba(255, 107, 117, 0.12)',
                    border: '1px solid rgba(255, 107, 117, 0.35)',
                    color: 'var(--accent-red)',
                  }}
                >
                  {saveError}
                </div>
              )}
            </div>

            {/* Footer */}
            <div
              className="flex items-center justify-between gap-2 px-4 py-3"
              style={{ borderTop: '1px solid var(--divider)' }}
            >
              <button
                type="button"
                data-testid="reset-default-button"
                onClick={resetDraftToDefault}
                className="focus-ring inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[12px] font-medium cursor-pointer hover:opacity-90"
                style={{ color: 'var(--text-secondary)', border: '1px solid var(--glass-border)' }}
              >
                <RotateCcw className="h-3.5 w-3.5" /> Reset
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  data-testid="cancel-customize-button"
                  onClick={closeDrawerCancel}
                  className="focus-ring rounded-lg px-3 py-1.5 text-[12px] font-medium cursor-pointer hover:opacity-90"
                  style={{
                    background: 'var(--glass-fill-soft)',
                    border: '1px solid var(--glass-border)',
                    color: 'var(--text-secondary)',
                  }}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  data-testid="save-customize-button"
                  disabled={saving}
                  onClick={() => void saveDraft()}
                  className="focus-ring rounded-lg px-3.5 py-1.5 text-[12px] font-semibold cursor-pointer transition hover:opacity-95 disabled:opacity-60"
                  style={{
                    background: 'var(--accent-blue)',
                    color: '#061326',
                  }}
                >
                  {saving ? 'Saving…' : 'Save'}
                </button>
              </div>
            </div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}
