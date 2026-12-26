# Data Sources & Empirical Audit

**Audit Date:** 2026-12-26  
**Host:** `Microsoft Windows 10 IoT Enterprise LTSC 10.0.19044 Build 19044`  
**Hardware:** `Intel(R) Core(TM) i5-14400` (10C/16T, 2500 MHz base) · `15.72 GB` RAM · `Intel(R) UHD Graphics 730` iGPU · Drives `C:` (120 GB), `D:` (112.69 GB)  
**Toolchain:** `node v26.14.0` · `npm 11.21.3` · `git 2.54.0.windows.1` · `python 3.14.6` · Google Chrome & Edge installed

---

## 1. Status Overview

| Widget / Provider | Primary Source | Local Host Audit Result | Default Mode / Fallback |
| :--- | :--- | :--- | :--- |
| **Clock & Date** | Browser `Intl.DateTimeFormat` | **Verified** | Live immediately (default `Asia/Ho_Chi_Minh`) |
| **Pomodoro** | Browser timestamp (`endsAt`) + `localStorage` | **Verified** | Live immediately (persists while hidden/reloaded) |
| **Weather** | Open-Meteo Forecast & Geocoding API | **Verified (no key)** | Live once location set (default Ho Chi Minh City or user-cleared → `not_configured`) |
| **Computer Monitor** | `systeminformation` + non-admin Win Perf Counters | **Verified** (CPU/RAM/Disk/Net/Uptime/iGPU) | Live immediately; CPU Temp = `unsupported` (`–`) unless LibreHardwareMonitor runs |
| **AI: Antigravity** | `data/bridges/antigravity.json` (statusline bridge) + `agy usage --json` | **`agy` CLI NOT installed** (`Antigravity.exe` desktop app present) | `not_configured` / `unsupported` with setup instructions |
| **AI: Claude** | `data/bridges/claude.json` (statusline bridge) + optional `~/.claude/projects/**/*.jsonl` token totals | **`claude` CLI NOT installed** (`~/.claude` dir exists: `backups, ide, plugins, sessions`) | `not_configured` with setup instructions; token totals strictly local `"trên máy này"` |
| **AI: Codex** | `codex app-server --listen stdio://` JSON-RPC (`account/rateLimits/read`) | **`codex` CLI NOT installed** (`~/.codex` missing) | `not_configured` / `unsupported` with setup instructions |
| **VPS Monitor** | `apps/vps-agent` (read-only HTTPS/tunnel agent, Bearer auth) | **Architecture verified**; testable locally via Windows dev mode | `not_configured` until user adds a server URL & token |

---

## 2. Windows Hardware Sensor Probes (Non-Admin)

Empirically verified on `d:\ContextWindows1` host without Administrator elevation:

| Metric | Mechanism | Result | Implementation Rule |
| :--- | :--- | :--- | :--- |
| **CPU Usage %** | `systeminformation.currentLoad()` / `\Processor(_Total)\% Processor Time` | **OK** | Poll every `2–5s` (default `3s`) |
| **CPU Clock** | `systeminformation.cpuCurrentSpeed()` / `% Processor Performance` × base clock | **OK** | Format as `X.X GHz` |
| **RAM** | `systeminformation.mem()` | **OK** (`15.72 GB` total) | Prefer OS `active`/`used` closely matching Task Manager |
| **Storage** | `systeminformation.fsSize()` / `Win32_LogicalDisk (DriveType=3)` | **OK** (`C:`, `D:`) | Separate `60s` cadence |
| **Network ↓↑** | `systeminformation.networkStats()` / Perf Counter | **OK** | Auto-scale `B/s → kB/s → MB/s` |
| **Uptime & OS** | `os.uptime()` / `systeminformation.osInfo()` | **OK** | Display accurate OS label (`Windows 10` or `Windows 11`) |
| **GPU Load %** | `\GPU Engine(*)\Utilization Percentage` | **OK** (310 samples, non-zero) | Sum & clamp 0–100%; optional `nvidia-smi` for NVIDIA GPUs |
| **GPU Memory** | `\GPU Adapter Memory(*)\Dedicated Usage` (0) & `Shared Usage` (non-zero) | **OK (Shared iGPU)** | Label honestly as Shared GPU Mem when `Dedicated === 0` (`Intel UHD 730`) |
| **CPU / GPU Temp** | `MSAcpi_ThermalZoneTemperature` | **DENIED** (requires admin) | Optional LibreHardwareMonitor HTTP (`127.0.0.1:8085/data.json`) or `nvidia-smi` GPU temp |
| **ACPI Zone `tz00`** | `\Thermal Zone Information(*)\Temperature` | **Static `301 K` (27.85 °C)** | **NEVER** display as CPU package temp; keep `unsupported` (`–`) |

---

## 3. AI Usage Integration Rules

1. **Antigravity (`agy`):**
   - Primary: non-destructive statusline bridge (`scripts/agy-statusline-bridge.mjs`) writing atomic snapshots to `data/bridges/antigravity.json`.
   - Secondary: if `agy` is on `PATH`, run `execFile('agy', ['usage', '--json'])` cautiously (manual refresh or conservative `>=60s` polling, paused when tab hidden).
   - Supports model group selector (e.g., `Gemini` vs `Claude/GPT`), defaulting to the group with lowest remaining quota.
   - No internal endpoint scraping (`cloudcode-pa.googleapis.com` is prohibited).
2. **Claude (`claude`):**
   - Primary: non-destructive statusline bridge (`scripts/claude-statusline-bridge.mjs`) reading `rate_limits.five_hour` and `rate_limits.seven_day` (`used_percentage`, `resets_at` Unix seconds; handles missing fields safely).
   - Optional local token/request counter scans `~/.claude/projects/**/*.jsonl` read-only, deduplicating by message/request ID, summing numeric token fields only — **never** storing prompt or conversation text — clearly tagged `"trên máy này"`. When unavailable, display `–`.
3. **Codex (`codex`):**
   - Spawns `codex app-server --listen stdio://` without shell interpolation, sends JSON-RPC `initialize` → `initialized` → `account/rateLimits/read`, classifies buckets by `windowDurationMins` (`300` = 5h, `10080` = weekly), enforces timeout, and always closes/kills the child process cleanly.
4. **No Fake Data:** Missing CLI or bridge file returns `status: 'not_configured'` or `'unsupported'` with concise instructions — never fabricated quota percentages.
5. **External Settings Safety:** Bridge scripts support `--install` and `--uninstall` and preserve/chain any existing user statusline command. **This build never edits `~/.claude` or `~/.gemini` automatically.**

---

## 4. Weather & VPS

- **Weather (Open-Meteo):** Free HTTPS API (`api.open-meteo.com/v1/forecast` & `geocoding-api.open-meteo.com/v1/search`), no API key, 15-minute backend cache, `stale` fallback on transient failures. Default timezone-aligned city: Ho Chi Minh City (`Asia/Ho_Chi_Minh`, `10.8231, 106.6297`) — editable or clearable in Customize.
- **VPS Agent (`apps/vps-agent`):** Zero-native-dependency read-only HTTP server defaulting to `127.0.0.1:9410`, timing-safe Bearer token auth, Linux `/proc/*` + `df -B1 /` + static allowlisted `systemctl is-active`, plus Node `os` fallback for local Windows dev testing. Multi-server config stored in `data/config.json`; tokens never leave backend.
