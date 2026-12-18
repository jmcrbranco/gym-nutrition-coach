# Tasks: Gym & Nutrition Coach / Log (V1)

Source plan: [plan.md](./plan.md) | Source spec: [SPEC.md](../SPEC.md) | Athlete profile: [docs/profile.md](../docs/profile.md)

---

## Task 1: Core schema, 4-day Upper/Lower starter plan, storage & test harness
- [x] Default state initializes cleanly with `schemaVersion: 1`, `weightUnit: "kg"`, and 4 lower-back-friendly Panatta Upper/Lower workouts.
- [x] `storage.js` safely loads, saves, resets, exports full backup JSON, and rejects corrupt JSON.
- [x] Unit & integrity tests created (`tests/runner.html`, `tests/core.test.js`, `tests/test_static_integrity.py`).

## Task 2: Mobile-first PWA shell, design tokens, 4-tab nav & offline Service Worker
- [x] Mobile-first dark shell (`index.html`, `css/tokens.css`, `css/app.css`) with ≥44px touch targets and zero horizontal overflow.
- [x] Client-side 4-tab router (`js/main.js`).
- [x] GitHub Pages-safe relative `./` paths in `manifest.webmanifest` and `sw.js` + `assets/icon.svg`.

## Task 3: Today tab — daily variables logger & live target bars
- [x] Auto-saving daily variables (morning weight, calories, protein, steps, sleep, Table Tennis toggle, energy 1–5, note).
- [x] Date switcher preserving separate `YYYY-MM-DD` records with `source: "manual"`.
- [x] Neutral, guilt-free live target progress bars.

## Task 4: Workout tab — active gym logger with pre-fill, steppers & rest timer
- [x] Smart next-workout rotation + 4-day split picker (`js/core/workout-helpers.js`, `js/ui/workout-view.js`).
- [x] Last-session weight/rep pre-fill, `+`/`−` steppers, one-tap set checkoffs, exercise notes, and rest timer.
- [x] Session persistence & recent workout history.

## Task 5: Analytics core & Trends tab (lightweight SVG charts)
- [x] Pure analytics (`js/core/analytics.js`) for 7-day rolling averages, week-over-week deltas, and Epley 1RM lift trends.
- [x] Dependency-free responsive SVG charts (`js/ui/trends-view.js`) with 7d/14d/30d toggles and empty states.

## Task 6: Coach Sync — weekly export, plan JSON import & backup/restore
- [x] Low-token Weekly Check-In Markdown export (`js/core/coach-sync.js`, `js/ui/coach-view.js`).
- [x] Validated Coach Plan JSON importer (supports fenced JSON blocks, diff preview, non-destructive apply).
- [x] Reusable coaching prompt saved to `docs/coaching-prompt.md`.

## Task 7: Settings (`kg`/`lbs`), PWA icon, GitHub Pages guide & final verification
- [x] `kg`/`lbs` toggle, default rest timer, backup/restore, and 10-day sample data helper.
- [x] `README.md` with local run, GitHub Pages deploy, and iOS/Android Add-to-Home-Screen guide.
- [x] CLI integrity tests (5/5) + browser unit tests (7/7) + mobile viewport E2E verification passing.
