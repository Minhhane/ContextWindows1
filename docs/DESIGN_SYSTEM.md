# Design System — Liquid Glass (Unified Spec)

**Version:** 2.0  
**Updated:** 2026-12-26  
**Priority:** High legibility & faithful 3-zone density matching `docs/mockup.png`, enhanced with subtle iOS-inspired Liquid Glass depth.

---

## 1. Layout & Breakpoints

```text
┌──────────────┬───────────────────────┬──────────────────────────┐
│ Clock & Date │ AI Usage              │ Computer                 │
│ Weather      │  Claude               │  4 circular rings        │
│ Pomodoro     │  ──────               │  Drive · Network · Uptime│
│              │  Codex                ├──────────────────────────┤
│              │  ──────               │ VPS                      │
│              │  Antigravity          │  CPU chart · RAM/Disk    │
│              │                       │  Service chips           │
└──────────────┴───────────────────────┴──────────────────────────┘
     1fr                1.55fr                   1.75fr
```

- **Desktop (`>= 1200px`):** 3 asymmetric columns (`1fr 1.55fr 1.75fr`), equal column height, `gap: 12px`, page `padding: 16px`, `max-width: 1600px`.
- **Single-Screen Fit (`1366×768`):** Entire dashboard fits comfortably within `768px` viewport height with zero vertical scroll in Reference mode.
- **Tablet (`768–1199px`):** 2-column layout; `AI Usage` spans full width cleanly.
- **Mobile (`< 768px`):** 1-column stack; **zero horizontal overflow at `390px`**.
- **Top Utility Bar:** Slim, subtle bar with app title, live/SSE connection pill, Demo toggle/badge, Theme switcher (`system / dark / light`), and **Customize** button. Zero ERP sidebar.

---

## 2. Design Tokens (Dark Default + Light Secondary)

WCAG AA ≥ 4.5:1 contrast verified for body & metadata text (minimum font size `12px`).

| Token | Dark Default | Light Secondary | Role |
| :--- | :--- | :--- | :--- |
| `--bg-canvas` | `#0B1020` | `#EEF2FA` | Canvas base (never pure `#000`) |
| `--bg-glow-1` | `rgba(76, 119, 255, 0.16)` | `rgba(76, 119, 255, 0.15)` | Ambient blue glow |
| `--bg-glow-2` | `rgba(151, 93, 255, 0.13)` | `rgba(151, 93, 255, 0.11)` | Ambient violet glow |
| `--glass-fill` | `rgba(25, 34, 53, 0.58)` | `rgba(255, 255, 255, 0.72)` | Primary glass card fill |
| `--glass-fill-strong` | `rgba(28, 38, 59, 0.78)` | `rgba(255, 255, 255, 0.88)` | Elevated drawer / fallback |
| `--glass-fill-soft` | `rgba(255, 255, 255, 0.045)` | `rgba(15, 23, 42, 0.045)` | Nested track / pill surface |
| `--glass-border` | `rgba(226, 235, 255, 0.13)` | `rgba(15, 23, 42, 0.11)` | Fine 1px border |
| `--glass-highlight` | `rgba(255, 255, 255, 0.19)` | `rgba(255, 255, 255, 0.85)` | Top specular inset |
| `--text-primary` | `#F4F7FF` | `#0F172A` | Primary values & clock |
| `--text-secondary` | `#B5C2D9` | `#334155` | Supporting labels |
| `--text-muted` | `#91A0BC` | `#475569` | Metadata (contrast ≥ 4.5:1 on glass) |
| `--accent-blue` | `#67B7FF` | `#2563EB` | Clock seconds, day progress, play CTA |
| `--accent-violet` | `#A78BFA` | `#7C3AED` | VPS RAM / accent |
| `--accent-green` | `#42D6A4` | `#059669` | Healthy / online / services |
| `--accent-amber` | `#F5C451` | `#B45309` | 20–50% left quota, warning, stale |
| `--accent-red` | `#FF6B75` | `#DC2626` | <20% left quota, error, offline |
| `--claude` | `#E58A5A` | `#C8643B` | Claude provider dot & bar |
| `--codex` | `#42D6A4` | `#059669` | Codex provider dot & bar |
| `--antigravity` | `#94A3FF` | `#4F46E5` | Antigravity provider dot & bar |

### Glass Recipe & Fallback
```css
.glass-panel {
  background: var(--glass-fill);
  border: 1px solid var(--glass-border);
  border-radius: 22px;
  -webkit-backdrop-filter: blur(22px) saturate(155%);
  backdrop-filter: blur(22px) saturate(155%);
  box-shadow: 0 14px 40px rgba(0, 0, 0, 0.22), inset 0 1px 0 var(--glass-highlight);
}
```
When `backdrop-filter` is unsupported, elevate `.glass-panel` opacity to `--glass-fill-strong` (or solid dark/light fallback).

---

## 3. Quota Color Thresholds & Typography

- **Font:** `@fontsource/inter` (weights 400, 500, 600, 700, full Vietnamese support).
- **Numerals:** Mandatory `tabular-nums` on every live digit, %, timer, GB, rate, ping, and uptime.
- **Minimum font size:** `12px` (`0.75rem`) for readable UI labels/metadata.
- **Quota bar color (always paired with numeric `Left x%`):**
  - `remaining > 50%`: provider color (`--claude`, `--codex`, `--antigravity`)
  - `20% <= remaining <= 50%`: `--accent-amber` (`#F5C451`)
  - `remaining < 20%`: `--accent-red` (`#FF6B75`)
- **Timezone label fix:** Never hardcode `"London · GMT+7"`. Always derive city & exact `GMT±N` offset dynamically from the selected IANA timezone (default `Asia/Ho_Chi_Minh` → `Ho Chi Minh · GMT+7`).

---

## 4. Motion & States

- Small interactions (hover/press/toggle): `140–220ms`.
- Drawer slide/backdrop: `220–320ms` spring/ease-out.
- Respect `prefers-reduced-motion` via `<MotionConfig reducedMotion="user">` and CSS media query.
- `scrollbar-gutter: stable` prevents horizontal jitter when opening the Customize drawer.
- Every widget supports distinct visual states: `loading` (geometry-matched skeleton), `not_configured` (actionable hint), `error` / `offline` (reason + Retry + last success), `stale`, `unsupported`, and user-disabled.
