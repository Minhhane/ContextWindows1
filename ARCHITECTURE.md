# Architecture — Personal Dashboard: AI Usage & System Monitor (Liquid Glass)

**Version:** 2.0 (Unified Specification)  
**Updated:** 2026-12-26  
**Runtime:** Local-first Web App · Windows 10/11 + `127.0.0.1` · Node.js LTS (`v26.14.0`) + `npm` workspaces

---

## 1. Monorepo Layout

```text
d:\ContextWindows1\
├── package.json                  # npm workspaces: packages/*, apps/*
├── tsconfig.base.json            # Strict TypeScript baseline
├── eslint.config.js              # ESLint 9 flat config
├── playwright.config.ts          # Uses installed Google Chrome (channel: 'chrome')
├── mockup.png                    # Reference screenshot (also at docs/mockup.png)
├── README.md                     # Install, run, bridges, VPS agent, troubleshooting
├── ARCHITECTURE.md               # This file
├── docs/
│   ├── DATA_SOURCES.md           # Empirical Windows + AI CLI + Weather + VPS audit
│   ├── DESIGN_SYSTEM.md          # Liquid Glass tokens, 3-zone grid, contrast, motion
│   ├── PROGRESS.md               # Phase-by-phase progress & decisions log
│   ├── USER_TODO.md              # Actions requiring the user (CLIs, VPS, city)
│   └── screenshots/              # Phase 2 & Phase 8 Playwright captures
├── data/                         # Gitignored runtime state (config.json, bridges/)
├── packages/
│   └── shared/                   # Zod schemas, TS types, widget registry, presets, demo fixtures
├── apps/
│   ├── server/                   # Fastify 127.0.0.1:4310, SSE, security, atomic config, collectors
│   ├── web/                      # Vite + React 19 + TS strict + Tailwind + Zustand + Framer Motion + Lucide
│   └── vps-agent/                # Zero-native-dep read-only Linux/dev agent (127.0.0.1:9410)
├── scripts/
│   ├── dev.mjs                   # Concurrent dev runner with clean child shutdown
│   ├── agy-statusline-bridge.mjs # Non-destructive agy statusline bridge (install/uninstall/run)
│   ├── claude-statusline-bridge.mjs # Non-destructive Claude Code bridge (install/uninstall/run)
│   └── verify-screenshots.mjs    # Multi-viewport Playwright capture + layout telemetry
└── e2e/
    └── dashboard.spec.ts         # Customize, presets, persistence, theme, Escape, 390/1366x768
```

---

## 2. Data Flow & State Architecture

```text
Collector / Provider Adapter
        │  (strict Zod normalization, null !== 0)
        ▼
  Server Snapshot Cache  ──►  SSE Hub (/api/events, 25s heartbeat)
        │                              │
        │  GET /api/snapshot           │  Targeted snapshot / delta events
        ▼                              ▼
  Zustand Store (apps/web/src/dashboard/store.ts)
        │  (per-widget selector subscription — zero cross-widget flicker)
        ▼
  6 Independent Widgets (Clock, Weather, Pomodoro, AI Usage, Computer, VPS)
```

### Core Contract (`packages/shared`)
```ts
export type Status =
  | 'ok'
  | 'stale'
  | 'rate_limited'
  | 'auth_required'
  | 'unsupported'
  | 'offline'
  | 'not_configured'
  | 'error'
  | 'demo';

export interface Snapshot<T> {
  status: Status;
  source: string;
  updatedAt: string | null;
  data: T | null;
  message?: string;
}

export interface LimitWindow {
  usedPercent: number;
  resetsAt: string | null;
  windowMinutes: number;
}
```

- `null` **never** converts to `0`.
- Provider-specific parsing lives **only** inside `apps/server/src/providers/` and `apps/server/src/collectors/`.
- Frontend `apps/web` contains **no** secrets, **no** shell execution, and **no** provider scraping.

---

## 3. REST & SSE API (`127.0.0.1:4310`)

| Method & Path | Auth | Purpose |
| :--- | :--- | :--- |
| `GET /api/session` | Same-origin (`Sec-Fetch-Site` / `Origin`) | Issues ephemeral per-process `sessionToken` for mutating calls |
| `GET /api/health` | Host allowlist | Server liveness, uptime, version, SSE client count |
| `GET /api/snapshot` | Host allowlist | Current snapshot map for all widgets |
| `GET /api/events` | Host allowlist + CORS | Server-Sent Events stream (`init`, `snapshot`, `heartbeat`) |
| `GET /api/config` | Host allowlist | Public config (VPS Bearer tokens stripped to `hasToken: boolean`) |
| `PUT /api/config` | `X-Session-Token` | Validates via Zod, preserves existing secrets if masked/omitted, atomic write to `data/config.json`, triggers collector lifecycle update |
| `POST /api/refresh/:widget` | `X-Session-Token` | Forces immediate refresh for a single widget |
| `POST /api/test/:source` | `X-Session-Token` | Tests Weather geocoding/API, AI CLI/bridge, or VPS agent connectivity |
| `GET /*` (production) | Host allowlist | Serves built `apps/web/dist` for single-process `npm start` |

---

## 4. Security Model

1. **Loopback Only:** `apps/server` binds strictly to `127.0.0.1` (`4310`). `apps/vps-agent` binds strictly to `127.0.0.1` (`9410`) by default (accessed via SSH tunnel or HTTPS reverse proxy).
2. **Host & Origin Validation:** Rejects unexpected `Host` headers (prevents DNS rebinding) and checks `Origin` against allowed local origins (`localhost` / `127.0.0.1` on dev `5173` and prod `4310`).
3. **Session Write Token:** `PUT /api/config`, `POST /api/refresh/:widget`, and `POST /api/test/:source` require `X-Session-Token` obtained via same-origin `GET /api/session`.
4. **Atomic Secret-Safe Config:** `data/config.json` is written via `tempFile → rename` (atomic). VPS Bearer tokens are **never** returned in HTTP responses, logs, SSE events, or frontend `localStorage`.
5. **Subprocess Safety:** All subprocesses (`agy`, `codex app-server`, PowerShell PDH, `nvidia-smi`, `systemctl is-active`) use `execFile` / `spawn` without shell interpolation, fixed allowlists, strict timeouts, `windowsHide: true`, and guaranteed child cleanup on shutdown.
6. **Zero Arbitrary Commands:** `apps/vps-agent` checks only a static server-side allowlist (`VPS_AGENT_SERVICES`). No endpoint executes user-supplied shell commands.

---

## 5. Persistence & Lifecycle

- **Dashboard Config:** Stored at `data/config.json` (gitignored). Persists across restarts.
- **Pomodoro Runtime State:** Stored in browser `localStorage` (`pd.pomodoro.v1`) anchored by `endsAt` epoch ms so countdowns remain accurate across reloads, tab sleep, and while hidden.
- **Collector Gating:** Disabling a module in `Customize` immediately stops its backend collector interval (except Pomodoro, which runs locally in browser). Disconnecting all SSE clients throttles background polling; hidden browser tab pauses non-essential refreshes.
- **Bounded Memory:** VPS CPU sparkline ring buffers are capped strictly at `60` points.
- **Single-Process `npm start`:** Builds and serves `apps/web/dist` directly from Fastify on `http://127.0.0.1:4310`.
