# Implementation Plan: Gym & Nutrition Coach / Log (V1)

Source spec: [SPEC.md](../SPEC.md)

## Overview

We are building a zero-build, offline-capable, mobile-first Progressive Web App (PWA) for personal gym and nutrition tracking that pairs with weekly Antigravity AI coaching check-ins. The app ships with a customizable 4-day Upper/Lower body-recomposition split, defaults to `kg`, stores all history locally in versioned `localStorage` JSON (with full backup/restore), and uses relative `./` paths throughout so it deploys cleanly for $0/month on GitHub Pages.

## Architecture Decisions

- **Pure core vs. thin UI separation:** All business logic (`schema.js`, `storage.js`, `analytics.js`, `coach-sync.js`) lives under `js/core/` with zero DOM dependencies so it can be unit-tested cleanly and reused if V2 adds Garmin import scripts or a backend.
- **Relative `./` paths everywhere:** `index.html`, `manifest.webmanifest`, ES module imports, and `sw.js` cache entries use relative paths so the exact same files work at `http://localhost:8000/` and at `https://<username>.github.io/<repo>/`.
- **Safe DOM rendering (no raw `innerHTML` with user data):** All UI views render user-supplied text (exercise names, notes, coach feedback) via `textContent` / safe DOM builders to prevent injection bugs and broken layouts.
- **Non-destructive Coach Plan import:** Importing an updated plan JSON validates every field first, shows a human-readable diff preview (old vs. new targets and workout changes), and updates only `state.plan` — never modifying `dailyLogs` or `workoutLogs`.
- **Zero-dependency charts & tests:** Trends charts render crisp inline SVG directly from `analytics.js` outputs (no CDN/bundle bloat), and unit tests run in-browser at `/tests/runner.html` alongside Python CLI integrity checks (`py -m unittest`).

## Dependency Graph

```text
Task 1: Core Schema + 4-Day Upper/Lower Seed + Storage + Test Harness
   │
   ├── Task 2: Mobile PWA Shell + 4-Tab Router + Offline Service Worker
   │      │
   │      ├── Task 3: Today View (Daily Variables + Live Target Bars)
   │      ├── Task 4: Workout View (Pre-Filled Sets + Steppers + Rest Timer)
   │      ├── Task 5: Analytics Engine + Trends View (SVG Charts)
   │      └── Task 6: Coach Sync Engine + View (Weekly Export + Plan Import + Backup)
   │             │
   └─────────────┴── Task 7: Settings (kg/lbs), PWA Icon, GitHub Pages Guide & E2E Check
```

## Task List

### Phase 1: Foundation & App Shell
- [ ] Task 1: Core schema, 4-day Upper/Lower starter plan, storage & test harness
- [ ] Task 2: Mobile-first PWA shell, dark design tokens, 4-tab nav & offline Service Worker

### Checkpoint: Foundation
- [ ] CLI & browser unit tests pass; app loads cleanly at mobile viewport (`390×844`)

### Phase 2: Core Daily & Gym Logging
- [ ] Task 3: Today tab — fast daily variable inputs with auto-save & target progress bars
- [ ] Task 4: Workout tab — gym set logger with last-session pre-fill, `+`/`-` steppers & rest timer

### Checkpoint: Core Logging
- [ ] Can log full daily variables and a complete workout on mobile viewport with reload persistence

### Phase 3: Analytics, Coach Sync & GitHub Pages Polish
- [ ] Task 5: Analytics core (7-day rolling averages, lift trends) & Trends SVG charts tab
- [ ] Task 6: Coach Sync (low-token Weekly Check-In export, Plan JSON import preview/apply, backup/restore & prompt doc)
- [ ] Task 7: Settings (`kg`/`lbs`, rest timer), PWA icon, GitHub Pages deploy guide & final E2E verification

### Checkpoint: V1 Complete
- [ ] All SPEC.md success criteria verified; all tests passing; ready to push to GitHub Pages

## Risks and Mitigations

| Risk | Impact | Mitigation |
|------|--------|------------|
| Service Worker caching stale files during development or after updates | Med | Version cache key (`gym-coach-v1`), use network-first for HTML/JS with cache fallback so updates apply immediately when online while still working offline at the gym. |
| GitHub Pages subpath (`/repo-name/`) breaking PWA icon/SW paths | High | Enforce relative `./` paths in `index.html`, `manifest.webmanifest`, and `sw.js`; verify in CLI integrity test (`test_static_integrity.py`). |
| Clearing mobile Safari/Chrome site data wipes `localStorage` | High | Include 1-tap Full Backup JSON download + restore in Coach Sync tab and remind user to save a backup during weekly check-ins. |
| Malformed JSON pasted during Coach Plan import corrupting saved logs | High | Strict schema validation before mutating state; show diff preview requiring explicit "Apply Plan" confirmation; never touch `dailyLogs` or `workoutLogs`. |

## Open Questions

None — ready for user approval to begin Task 1.
