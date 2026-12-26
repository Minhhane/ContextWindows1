# Personal Dashboard — AI Usage & System Monitor (Liquid Glass)

A calm, local-first personal command center featuring iOS-inspired Liquid Glass surfaces, 3-zone asymmetric density matching `mockup.png`, full checkbox customization, and verified local-only collectors.

- **Layout:** `Clock & Date`, `Weather`, `Pomodoro` (left) · `AI Usage` for Antigravity, Claude, Codex (center) · `Computer Monitor`, `VPS Monitor` (right).
- **Security:** Backend binds exclusively to `127.0.0.1`, validates `Host` and `Origin`, requires per-run `X-Session-Token` on writes, stores secrets exclusively in `data/config.json` (gitignored), and never exposes VPS tokens to the browser.

---

## Requirements

- **Node.js LTS** (tested on `v26.14.0` + `npm 11.21.3`)
- **Windows 10 / 11** (primary target; Linux/macOS compatible for server & web)
- Optional: Google Chrome (for Playwright E2E and screenshot scripts)

---

## Quick Start

```bash
# 1. Install workspace dependencies
PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1 npm install

# 2. Build all packages and run verification (typecheck + lint + test + build)
npm run verify

# 3. Run in production mode (single process on http://127.0.0.1:4310)
npm start
```

### Development Mode (Hot Reload)

```bash
npm run dev
```
Starts `@pd/server` on `http://127.0.0.1:4310` and Vite `@pd/web` on `http://127.0.0.1:5173`. Press `Ctrl+C` to stop all child processes cleanly.

### End-to-End Tests & Multi-Viewport Screenshots

```bash
npm run test:e2e
npm run screenshots -- phase8 http://127.0.0.1:4310 --demo
```

---

## Connecting Real Data Sources

1. **Clock & Date** — Live immediately (default `Asia/Ho_Chi_Minh`, editable in **Customize → Clock**).
2. **Pomodoro** — Live immediately. Anchored to `endsAt` timestamp in `localStorage` so it stays accurate across reloads, tab sleep, and even when hidden.
3. **Weather (Open-Meteo)** — Live immediately with 15-min cache and `stale` fallback. No API key required. Edit city and click **Test** in **Customize → Weather**.
4. **Computer Monitor** — Live immediately via `systeminformation` + non-admin Windows Performance Counters (CPU, RAM, Intel/AMD/NVIDIA GPU utilization & memory, drives, network ↓↑, uptime).
   - **Optional CPU Temperature on Windows:** Non-admin Windows blocks `MSAcpi_ThermalZoneTemperature`. To display real CPU package temp (instead of honest `–` / `Unsupported`), install and run **LibreHardwareMonitor** with its Remote Web Server enabled at `http://127.0.0.1:8085`.
5. **AI Usage (Antigravity → Claude → Codex)** — Uses non-destructive statusline bridges and official local CLIs (never scrapes private endpoints):
   - **Antigravity (`agy`):**
     ```bash
     node scripts/agy-statusline-bridge.mjs --install
     # Uninstall (restores previous statusLine):
     node scripts/agy-statusline-bridge.mjs --uninstall
     ```
   - **Claude Code (`claude`):**
     ```bash
     node scripts/claude-statusline-bridge.mjs --install
     # Uninstall (restores previous statusLine):
     node scripts/claude-statusline-bridge.mjs --uninstall
     ```
     Reads numeric token/request counts strictly read-only from `~/.claude/projects/**/*.jsonl` (deduplicated by ID, no conversation text stored).
   - **Codex (`codex`):** Automatically queries `codex app-server --listen stdio://` (`account/rateLimits/read`) when `codex` is on `PATH` and closes the child process after each read.
6. **VPS Monitor (Multi-VPS)** — Copy `apps/vps-agent/` (plus built `dist/`) onto your Linux VPS and run:
   ```bash
   sudo bash install.sh
   ```
   The agent binds to `127.0.0.1:9410` with a random Bearer token. Access it safely via SSH tunnel:
   ```bash
   ssh -N -L 9410:127.0.0.1:9410 user@your-vps
   ```
   Then add the server name, URL (`http://127.0.0.1:9410`), and Bearer token in **Customize → VPS**.

---

## Backup & Configuration

- All dashboard preferences, presets, and VPS tokens live in `data/config.json` (gitignored). Back up this single file to preserve your setup.
- To reset cleanly, delete `data/config.json` and restart the server, or click **Reset → Save** inside **Customize**.

---

## Troubleshooting

- **`401 Invalid or missing X-Session-Token`:** Refresh the browser tab so it fetches a fresh session token from `GET /api/session`.
- **`403 Forbidden host header`:** Open the dashboard strictly via `http://127.0.0.1:4310` or `http://localhost:4310` (or port `5173` in dev mode).
- **Port `4310` already in use:** Set `PD_PORT=4320 npm start`.
- **AI cards show `Not configured`:** Toggle **Demo** in the top bar for visual preview, or complete the optional steps in [docs/USER_TODO.md](./docs/USER_TODO.md).
- **Documentation index:** [ARCHITECTURE.md](./ARCHITECTURE.md) · [docs/DATA_SOURCES.md](./docs/DATA_SOURCES.md) · [docs/DESIGN_SYSTEM.md](./docs/DESIGN_SYSTEM.md) · [docs/PROGRESS.md](./docs/PROGRESS.md) · [docs/USER_TODO.md](./docs/USER_TODO.md).
