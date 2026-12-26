# Progress Log — Personal Dashboard: AI Usage & System Monitor

Updated automatically after every phase. If a session is interrupted, read this file to resume cleanly without rebuilding completed work.

---

## Phase 0 — Audit & Consolidated Spec (`COMPLETED` · 2026-12-26)
- **Completed:**
  - Copied reference screenshot to `docs/mockup.png` and `mockup.png`.
  - Audited `d:\ContextWindows1`, toolchain (`node v26.14.0`, `npm 11.21.3`, `git 2.54.0.windows.1`, Chrome & Edge installed), Windows non-admin sensors (`i5-14400`, `15.72 GB` RAM, `Intel UHD 730` iGPU, `C:`, `D:`), and AI CLI availability (`agy`, `claude`, `codex` not installed; `~/.claude` directory present).
  - Replaced earlier split docs with unified `ARCHITECTURE.md`, `docs/DATA_SOURCES.md`, `docs/DESIGN_SYSTEM.md`, `docs/PROGRESS.md`, `docs/USER_TODO.md`.
- **Key Decisions:**
  - Standardize on `npm` workspaces (`packages/shared`, `apps/server`, `apps/web`, `apps/vps-agent`).
  - Use installed Chrome (`channel: 'chrome'`) for Playwright with `PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1`.
  - Keep `data/config.json` atomic backend storage and loopback-only `127.0.0.1` binding with Host/Origin/Session-Token protections.
  - Never mislabel `\_tz.tz00` static ACPI thermal zone as CPU package temperature.
  - Include a clear **Demo Preview** toggle in the top bar so users can inspect full mockup-density cards even before configuring CLIs/VPS, while Live mode strictly shows honest status states.
- **Open Gaps / Next:** Proceed immediately to Phase 1 (Monorepo scaffold, shared schemas, server foundation, `npm run verify`).

## Phase 1 — Scaffold, Shared Schemas, Server Foundation (`COMPLETED` · 2026-12-26)
- **Completed:**
  - Created npm workspaces monorepo (`packages/shared`, `apps/server`, `apps/web`, `apps/vps-agent`).
  - Added strict `tsconfig.base.json`, ESLint 9 flat config, Playwright config (`channel: 'chrome'`), `scripts/dev.mjs`, `scripts/verify-screenshots.mjs`.
  - Implemented `@pd/shared` types, Zod schemas, `WIDGET_REGISTRY`, 4 presets (`reference`, `minimal`, `developer`, `full`), `stripConfigSecrets`, `pushBoundedHistory`, and `createDemoSnapshots`.
  - Implemented `@pd/server` Fastify foundation with loopback Host/Origin checks, `GET /api/session` + `X-Session-Token` write protection, atomic `data/config.json` store preserving VPS tokens, SSE hub with 25s heartbeat, and static serving of `apps/web/dist`.
  - Installed all workspace dependencies cleanly (`PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1`).
- **Key Decisions:**
  - Used Tailwind CSS v4 (`@tailwindcss/vite`) with Vite 6 and React 19.
  - Added unit tests for schemas, preset isolation, secret stripping, null-safety, and server auth/config masking.
- **Open Gaps / Next:** Proceed immediately to Phase 2 (Liquid Glass UI, 6 widgets, visual comparison loop #1).

## Phase 2 — Liquid Glass UI & Visual Comparison Loop #1 (`COMPLETED` · 2026-12-26)
- **Completed:**
  - Built Liquid Glass token system (`dark` default, `light` secondary, `system` mode), `@supports not (backdrop-filter)` fallback, ambient radial glows, `@fontsource/inter`, mandatory `tabular-nums`, and `prefers-reduced-motion`.
  - Built reusable primitives (`GlassCard`, `StatusPill`, `QuotaProgressBar`, `MetricRing`, `Sparkline`, `WidgetStateShell`).
  - Built all 6 widgets (`Clock`, `Weather`, `Pomodoro`, `AI Usage`, `Computer`, `VPS`) matching `docs/mockup.png` with Demo Preview toggle and live mode separation.
  - Captured `docs/screenshots/phase2-{1920,1440,1366x768,768,390}.png`; verified `scrollH=768/768` at `1366×768` and zero horizontal overflow at `390px`.
  - Visual polish round 2: centered dashboard vertically on large monitors (`1920×1080`) to eliminate stretched empty bands, enlarged `MetricRing` (`86px`), aligned Computer footer on `items-start`, centered Clock face, balanced AI Usage dividers.

## Phase 3 — Widget Registry, Customize Drawer & Presets (`COMPLETED` · 2026-12-26)
- **Completed:**
  - Implemented Zustand dashboard store with draft preview, atomic `PUT /api/config`, SSE reconnect, and secret-safe VPS token editing.
  - Implemented right-side Liquid Glass `CustomizeDrawer` with `Reference / Minimal / Developer / Full` presets, parent/child checkboxes, inline module settings, `Test` buttons, `Escape`/Cancel rollback, and `Reset`.
  - Added clean grid column reflow when entire zones are hidden and independent background Pomodoro ticking (`pomodoroStore.test.ts`).
- **Open Gaps / Next:** Implement real backend collectors/providers (Phases 4–7).

## Phases 4–7 — Real Collectors, AI Providers, Statusline Bridges & VPS Agent (`COMPLETED` · 2026-12-26)
- **Completed:**
  - **Phase 4 (General Widgets):** Real `Intl`-based Clock (`Asia/Ho_Chi_Minh` dynamic offset), drift-free `endsAt` Pomodoro with `localStorage` recovery, and live Open-Meteo Weather provider (verified live: `34.5°C Partly cloudy · 42% · 9.6 km/h`).
  - **Phase 5 (Computer Monitor):** Hybrid `systeminformation` + non-admin Windows PDH GPU/memory collector + optional `nvidia-smi` / LibreHardwareMonitor temp probe (`\_tz.tz00` never mislabeled as CPU temp). Verified live on `Admin-PC` (`Windows 10 IoT Enterprise LTSC`, `15.2% CPU @ 2.5GHz`, `11.9/15.7G RAM`, 2 drives).
  - **Phase 6 (AI Usage):** `antigravity.ts`, `claude.ts` (incl. read-only deduplicated `~/.claude/projects/**/*.jsonl` token counter), `codex.ts` (`codex app-server --listen stdio://` JSON-RPC with guaranteed child termination), and non-destructive `scripts/agy-statusline-bridge.mjs` & `scripts/claude-statusline-bridge.mjs`.
  - **Phase 7 (VPS Agent & Poller):** Zero-native-dep `apps/vps-agent` (timing-safe Bearer auth, Linux `/proc` + dev fallback, static service allowlist, `install.sh`) + multi-VPS `VpsPoller` with bounded 60-point sparkline. Tested end-to-end against live local `vps-agent`.

## Phase 8 — Polish, E2E QA, Visual Comparison Loop #2 & Final Docs (`COMPLETED` · 2026-12-26)
- **Completed:**
  - Fixed Weather city re-geocoding bug (editing city clears stale lat/lon; `Test` applies geocoded coords) and added manual Refresh button on AI Usage header.
  - Added `vitest.config.ts` excluding `e2e/**`.
  - Added `e2e/dashboard.spec.ts` (5 Playwright Chrome tests covering layout, Customize live preview/Escape rollback/Minimal preset/Save persistence/Reset, theme cycling & persistence, `1366×768` single-screen fit + `390px` zero horizontal overflow, security checks).
  - Visual Comparison Loop #2 caught 1px bottom clipping on live Computer card with 2 drives (`C:` + `D:`); fixed in `DashboardGrid.tsx` and `ComputerWidget.tsx`, and raised PDH PowerShell probe timeout to `8000ms`.
  - Wrote full `README.md` (install, dev, start, verify, E2E, statusline bridges, VPS agent setup, troubleshooting).
  - Verified bounded live smoke & cleanup (`RSS=86.8MB`, `sseClients=0`, `leftoverProcess=False`).
- **Remaining for User:** See `docs/USER_TODO.md` (optional CLI installs, statusline bridges, LibreHardwareMonitor for CPU temp, real Linux VPS deployment, and optional 1-hour live soak observation).
