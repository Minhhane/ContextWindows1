import { create } from 'zustand';
import {
  applyPreset,
  cloneWidgets,
  createDefaultConfig,
  createDemoSnapshots,
  stripConfigSecrets,
  type AllSnapshots,
  type DashboardConfig,
  type PresetId,
  type PublicDashboardConfig,
  type SseEvent,
  type ThemeMode,
  type WidgetId,
} from '@pd/shared';

type ConnectionState = 'connecting' | 'connected' | 'offline';

interface DashboardState {
  config: PublicDashboardConfig;
  draftConfig: PublicDashboardConfig | null;
  drawerOpen: boolean;
  snapshots: AllSnapshots;
  demoPreview: boolean;
  connectionState: ConnectionState;
  sessionToken: string | null;
  saving: boolean;
  saveError: string | null;
  bootstrapped: boolean;

  bootstrap: () => Promise<void>;
  connectSse: () => () => void;
  openDrawer: () => void;
  closeDrawerCancel: () => void;
  updateDraft: (updater: (draft: PublicDashboardConfig) => PublicDashboardConfig) => void;
  applyDraftPreset: (preset: Exclude<PresetId, 'custom'>) => void;
  resetDraftToDefault: () => void;
  saveDraft: () => Promise<boolean>;
  setThemeImmediate: (theme: ThemeMode) => Promise<void>;
  toggleDemoPreview: () => void;
  refreshWidget: (widget: WidgetId) => Promise<void>;
  testSource: (
    source: string,
    payload?: Record<string, unknown>,
  ) => Promise<{ ok: boolean; status: string; message: string; data?: unknown }>;
  getActiveConfig: () => PublicDashboardConfig;
  getEffectiveSnapshots: () => AllSnapshots;
}

const initialPublicConfig = stripConfigSecrets(createDefaultConfig());

const initialSnapshots: AllSnapshots = {
  weather: {
    status: 'not_configured',
    source: 'open-meteo',
    updatedAt: null,
    data: null,
    message: 'Loading weather...',
  },
  'ai-usage': {
    status: 'not_configured',
    source: 'ai-providers',
    updatedAt: null,
    data: {
      providers: {
        claude: {
          providerId: 'claude',
          displayName: 'Claude',
          planLabel: null,
          status: 'not_configured',
          statusMessage: 'Statusline bridge not configured.',
          source: 'claude-bridge',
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
        },
        codex: {
          providerId: 'codex',
          displayName: 'Codex',
          planLabel: null,
          status: 'not_configured',
          statusMessage: 'codex CLI not detected on PATH.',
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
        },
        antigravity: {
          providerId: 'antigravity',
          displayName: 'Antigravity',
          planLabel: null,
          status: 'not_configured',
          statusMessage: 'agy CLI / bridge not detected.',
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
        },
      },
    },
  },
  computer: {
    status: 'stale',
    source: 'systeminformation',
    updatedAt: null,
    data: null,
    message: 'Connecting to local monitor...',
  },
  vps: {
    status: 'not_configured',
    source: 'vps-agent',
    updatedAt: null,
    data: { servers: [], selectedServerId: null },
    message: 'Add a VPS agent URL and token in Customize.',
  },
};

function clonePublicConfig(cfg: PublicDashboardConfig): PublicDashboardConfig {
  return {
    ...cfg,
    widgets: cloneWidgets(cfg.widgets),
    settings: {
      clock: { ...cfg.settings.clock },
      weather: { ...cfg.settings.weather },
      pomodoro: { ...cfg.settings.pomodoro },
      aiUsage: { ...cfg.settings.aiUsage },
      computer: { ...cfg.settings.computer },
      vps: {
        selectedServerId: cfg.settings.vps.selectedServerId,
        servers: cfg.settings.vps.servers.map((s) => ({ ...s })),
      },
    },
  };
}

function toSavePayload(
  cfg: PublicDashboardConfig,
  tokenEdits?: Record<string, string>,
): DashboardConfig {
  return {
    ...cfg,
    settings: {
      ...cfg.settings,
      vps: {
        selectedServerId: cfg.settings.vps.selectedServerId,
        servers: cfg.settings.vps.servers.map((s) => {
          const editedToken = tokenEdits?.[s.id];
          return {
            id: s.id,
            name: s.name,
            url: s.url,
            pollIntervalSec: s.pollIntervalSec,
            enabled: s.enabled,
            hasToken: s.hasToken,
            token: editedToken !== undefined ? editedToken : s.hasToken ? '********' : undefined,
          };
        }),
      },
    },
  };
}

const demoCache = createDemoSnapshots();

// Transient pending token edits kept strictly in memory while drawer is open
let pendingVpsTokens: Record<string, string> = {};
export function setPendingVpsToken(serverId: string, token: string) {
  pendingVpsTokens[serverId] = token;
}
export function clearPendingVpsTokens() {
  pendingVpsTokens = {};
}

export const useDashboardStore = create<DashboardState>((set, get) => ({
  config: initialPublicConfig,
  draftConfig: null,
  drawerOpen: false,
  snapshots: initialSnapshots,
  demoPreview: false,
  connectionState: 'connecting',
  sessionToken: null,
  saving: false,
  saveError: null,
  bootstrapped: false,

  bootstrap: async () => {
    try {
      const [sessionRes, configRes, snapRes] = await Promise.all([
        fetch('/api/session'),
        fetch('/api/config'),
        fetch('/api/snapshot'),
      ]);
      const sessionJson = sessionRes.ok ? ((await sessionRes.json()) as { sessionToken: string }) : null;
      const cfg = configRes.ok ? ((await configRes.json()) as PublicDashboardConfig) : initialPublicConfig;
      const snapJson = snapRes.ok ? ((await snapRes.json()) as { snapshots: AllSnapshots }) : null;
      set({
        sessionToken: sessionJson?.sessionToken ?? null,
        config: cfg,
        demoPreview: cfg.demoMode,
        snapshots: snapJson?.snapshots ?? initialSnapshots,
        connectionState: sessionRes.ok ? 'connected' : 'offline',
        bootstrapped: true,
      });
    } catch {
      set({ connectionState: 'offline', bootstrapped: true });
    }
  },

  connectSse: () => {
    let closed = false;
    let source: EventSource | null = null;
    let retryTimer: number | null = null;

    const open = () => {
      if (closed) return;
      source = new EventSource('/api/events');
      source.onopen = () => set({ connectionState: 'connected' });
      source.onmessage = (ev) => {
        try {
          const msg = JSON.parse(ev.data as string) as SseEvent;
          if (msg.type === 'init') {
            set({ snapshots: msg.snapshots, connectionState: 'connected' });
          } else if (msg.type === 'snapshot') {
            set((state) => ({
              snapshots: {
                ...state.snapshots,
                [msg.widget]: msg.snapshot,
              },
            }));
          } else if (msg.type === 'config_updated' && !get().drawerOpen) {
            void fetch('/api/config')
              .then((r) => (r.ok ? r.json() : null))
              .then((cfg: PublicDashboardConfig | null) => {
                if (cfg) set({ config: cfg, demoPreview: cfg.demoMode });
              });
          }
        } catch {
          // Ignore malformed event
        }
      };
      source.onerror = () => {
        set({ connectionState: 'offline' });
        source?.close();
        if (!closed) {
          retryTimer = window.setTimeout(open, 3000);
        }
      };
    };

    open();
    return () => {
      closed = true;
      if (retryTimer !== null) window.clearTimeout(retryTimer);
      source?.close();
    };
  },

  openDrawer: () => {
    clearPendingVpsTokens();
    set((state) => ({
      drawerOpen: true,
      draftConfig: clonePublicConfig(state.config),
      saveError: null,
    }));
  },

  closeDrawerCancel: () => {
    clearPendingVpsTokens();
    set({
      drawerOpen: false,
      draftConfig: null,
      saveError: null,
    });
  },

  updateDraft: (updater) => {
    set((state) => {
      const base = state.draftConfig ?? clonePublicConfig(state.config);
      return { draftConfig: updater(clonePublicConfig(base)), saveError: null };
    });
  },

  applyDraftPreset: (preset) => {
    set((state) => {
      const base = state.draftConfig ?? clonePublicConfig(state.config);
      const next = applyPreset(toSavePayload(base), preset);
      return { draftConfig: stripConfigSecrets(next), saveError: null };
    });
  },

  resetDraftToDefault: () => {
    const def = stripConfigSecrets(createDefaultConfig());
    clearPendingVpsTokens();
    set({ draftConfig: def, saveError: null });
  },

  saveDraft: async () => {
    const draft = get().draftConfig;
    if (!draft) return true;
    set({ saving: true, saveError: null });

    let token = get().sessionToken;
    if (!token) {
      try {
        const res = await fetch('/api/session');
        if (res.ok) {
          const json = (await res.json()) as { sessionToken: string };
          token = json.sessionToken;
          set({ sessionToken: token });
        }
      } catch {
        // handled below
      }
    }

    try {
      const payload = toSavePayload(draft, pendingVpsTokens);
      const res = await fetch('/api/config', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { 'X-Session-Token': token } : {}),
        },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const errBody = (await res.json().catch(() => ({}))) as { error?: string };
        set({ saving: false, saveError: errBody.error || `Save failed (${res.status})` });
        return false;
      }
      const saved = (await res.json()) as PublicDashboardConfig;
      clearPendingVpsTokens();
      set({
        config: saved,
        demoPreview: saved.demoMode,
        draftConfig: null,
        drawerOpen: false,
        saving: false,
        saveError: null,
      });
      return true;
    } catch {
      set({ saving: false, saveError: 'Backend unreachable — check local server.' });
      return false;
    }
  },

  setThemeImmediate: async (theme) => {
    const cur = get().config;
    const next = { ...clonePublicConfig(cur), theme };
    set({ config: next });
    if (get().drawerOpen && get().draftConfig) {
      set((s) => ({
        draftConfig: s.draftConfig ? { ...s.draftConfig, theme } : null,
      }));
    }
    const token = get().sessionToken;
    if (!token) return;
    try {
      await fetch('/api/config', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', 'X-Session-Token': token },
        body: JSON.stringify(toSavePayload(next)),
      });
    } catch {
      // Theme still applied visually
    }
  },

  toggleDemoPreview: () => {
    set((state) => ({ demoPreview: !state.demoPreview }));
  },

  refreshWidget: async (widget) => {
    const token = get().sessionToken;
    if (!token) return;
    try {
      const res = await fetch(`/api/refresh/${widget}`, {
        method: 'POST',
        headers: { 'X-Session-Token': token },
      });
      if (res.ok) {
        const json = (await res.json()) as {
          widget: keyof AllSnapshots;
          snapshot: AllSnapshots[keyof AllSnapshots] | null;
        };
        if (json.snapshot && json.widget in get().snapshots) {
          set((state) => ({
            snapshots: { ...state.snapshots, [json.widget]: json.snapshot },
          }));
        }
      }
    } catch {
      // Handled via SSE / offline state
    }
  },

  testSource: async (source, payload) => {
    const token = get().sessionToken;
    try {
      const res = await fetch(`/api/test/${source}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { 'X-Session-Token': token } : {}),
        },
        body: JSON.stringify(payload ?? {}),
      });
      return (await res.json()) as { ok: boolean; status: string; message: string; data?: unknown };
    } catch {
      return { ok: false, status: 'offline', message: 'Cannot reach local backend.' };
    }
  },

  getActiveConfig: () => get().draftConfig ?? get().config,
  getEffectiveSnapshots: () => (get().demoPreview ? demoCache : get().snapshots),
}));
