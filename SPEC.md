# Spec: Gym & Nutrition Coach / Log — V1

## Objective

Build a fast, mobile-first Progressive Web App (PWA) that replaces a clunky coaching spreadsheet on your phone and pairs cleanly with weekly AI coaching check-ins in Antigravity.

**Core Weekly Coaching Loop:**
1. **Follow your current plan** — See today's calorie & protein targets and scheduled workout directly in the app.
2. **Log effortlessly on your phone** — Tap through sets during workouts (with last session's weight/reps pre-filled) and enter daily variables (morning weight, calories, protein, steps, sleep, optional notes) in under 30 seconds.
3. **Run your weekly AI check-in** — Tap **Copy Weekly Check-In** to export a compact, token-efficient summary of the last 7–14 days (averages, weight trend, workout progression, adherence) and paste it into Antigravity.
4. **Apply coach adjustments in one tap** — Paste the updated plan JSON returned by Antigravity into **Import Coach Plan** so next week's calorie/protein targets and workout weights/exercises update automatically.

**User:** Personal single-user tool (phone during gym/day, Antigravity for weekly coaching reviews).

---

## Tech Stack

Zero-build, zero-cost, offline-capable static web app (chosen because it works immediately with your installed Python 3.12 + Git, hosts free on GitHub Pages / Cloudflare Pages, and works offline inside gyms with poor signal):

- **Frontend:** Semantic HTML5, Modern CSS (CSS variables, Flexbox/Grid, mobile-first dark theme), Vanilla JavaScript (ES2022 Modules, strict mode).
- **Offline / Installable:** Web App Manifest (`manifest.webmanifest`) + Service Worker (`sw.js`) so you can **Add to Home Screen** on iOS or Android and use it offline.
- **Persistence:** Browser `localStorage` under a single versioned JSON schema (`gym_coach_v1`), with full JSON backup/restore so data is never trapped on one device.
- **Local Dev Server:** Python 3.12 built-in HTTP server (`py -m http.server`).
- **Automated Testing:** Zero-dependency Node-free test harness (ES module unit tests runnable in-browser at `/tests/runner.html`, plus Python schema/export verification tests via `py -m unittest` so tests run cleanly from PowerShell).
- **Hosting (V1):** Free static hosting via **GitHub Pages** ($0/month, HTTPS included for PWA installation). All asset paths, manifest URLs, and Service Worker caches must use relative paths (`./`) so the app works identically at `http://localhost:8000/` and at a GitHub Pages subpath (`https://<user>.github.io/<repo>/`).

---

## Commands

All commands run from the project root (`C:\Users\VOS-User\.gemini\antigravity\scratch\gym-nutrition-coach`) in Windows PowerShell:

```powershell
# Local development server (serves app at http://localhost:8000)
py -m http.server 8000

# Run automated unit & contract tests (Python test suite for schemas/exports/fixtures)
py -m unittest discover -s tests -p "test_*.py" -v

# Run browser unit tests (start dev server, then open in browser)
# http://localhost:8000/tests/runner.html

# Build step
# None required (zero-build static ES modules; deploy repository root or dist/ directly)
```

---

## Project Structure

```text
gym-nutrition-coach/
├── index.html                  # App shell + 4-tab mobile navigation
├── manifest.webmanifest        # PWA metadata ("Add to Home Screen")
├── sw.js                       # Service worker for offline gym caching
├── SPEC.md                     # This specification (living source of truth)
├── css/
│   ├── tokens.css              # Colors, spacing, typography, touch-target sizes
│   └── app.css                 # Mobile-first layout and component styles
├── js/
│   ├── main.js                 # App bootstrap, tab router, service worker registration
│   ├── core/
│   │   ├── schema.js           # Data model defaults, versioning, and strict validators
│   │   ├── storage.js          # localStorage read/write, full backup export/import
│   │   ├── analytics.js        # 7-day rolling averages, weight trend, workout progression
│   │   └── coach-sync.js       # Compact weekly check-in export & coach plan JSON importer
│   └── ui/
│       ├── today-view.js       # Daily variables logging + target progress bars
│       ├── workout-view.js     # Active gym logger (pre-filled sets, steppers, rest timer)
│       ├── trends-view.js      # Lightweight SVG charts (weight, calories/protein, volume)
│       └── coach-view.js       # 1-tap weekly export, plan import, and JSON backup/restore
├── tests/
│   ├── runner.html             # Browser-native ES module unit test runner
│   ├── core.test.js            # Unit tests for schema, analytics, and coach-sync
│   └── test_static_integrity.py # File/manifest/schema smoke tests runnable from CLI
└── docs/
    ├── intent/
    │   └── gym-nutrition-coach.md
    └── coaching-prompt.md      # Reusable low-token weekly check-in prompt template
```

---

## Screens & Mobile UX

Four bottom-navigation tabs designed for one-handed phone use (minimum `44px × 44px` tap targets, large numeric inputs with `inputmode="decimal"` / `"numeric"`):

1. **Today (Daily Variables)**
   - Date switcher (defaults to today; easy back-arrow to fill yesterday).
   - Fast inputs for: **Morning Weight**, **Calories**, **Protein (g)**, **Steps**, **Sleep (hrs)**, **Table Tennis** (`None` / `Practice` / `Match` toggle), and optional **Daily Note / Energy (1–5)**.
   - Live progress bars comparing today's Calories & Protein against your active Coach Plan targets (neutral, non-judgmental styling — no harsh "failed" alerts or streak-shaming that trigger all-or-nothing quitting).
   - Auto-saves immediately on change (no "lost data" if you lock your phone).

2. **Workout (Gym Logger)**
   - Shows today's scheduled workout from your active split (or lets you pick any workout day in your split).
   - Displays each exercise with target sets × rep range, plus **last session's weight & reps pre-filled** as defaults.
   - One tap to mark a set done, `+`/`-` quick steppers for weight/reps, optional exercise note (e.g., *"felt heavy, keep weight next week"*).
   - Optional lightweight **Rest Timer** (e.g., 60s / 90s / 120s / 180s) in the header so you don't have to switch apps between sets.
   - **Finish Workout** saves the session with total volume and highlights any personal bests / weight increases.

3. **Trends (Progress at a Glance)**
   - Clean, dependency-free SVG charts (no heavy chart libraries):
     - **Body Weight:** Daily points + 7-day rolling average line (smooths out water fluctuations).
     - **Nutrition Adherence:** Daily Calories & Protein vs. target line over the last 7 / 14 / 30 days.
     - **Key Lifts:** Weight/estimated-1RM trend per exercise over time.

4. **Coach Sync (Weekly Check-In & Backup)**
   - **Copy Weekly Check-In (1-Tap):** Generates a compact, token-efficient Markdown report (~300–600 tokens) covering:
     - Active plan targets & goal
     - Current week vs. previous week averages (body weight, calories, protein, steps, sleep, logging adherence)
     - Workouts completed with exercise-by-exercise set summaries & notes
     - Your brief weekly subjective note (hunger, recovery, sore joints, schedule changes)
   - **Import Updated Plan (1-Tap):** Paste the JSON block from Antigravity's weekly coaching reply → validates it → previews exact changes (e.g., *"Calories: 2200 → 2100 kcal; Bench Press target: 70 → 72.5 kg"*) → applies cleanly while keeping all past logs intact.
   - **Full Backup / Restore:** Download or import a single `.json` file containing your entire history.

---

## Data Model & Coach Sync Contract

All data is stored cleanly in a flat, human-readable JSON structure designed so V2 Garmin imports drop in cleanly without breaking existing records:

```json
{
  "schemaVersion": 1,
  "settings": {
    "weightUnit": "kg",
    "defaultRestSeconds": 90
  },
  "plan": {
    "updatedAt": "2026-12-18",
    "coachNotes": "Maintain protein >= 160g; progress bench by +2.5kg when hitting 3x10.",
    "targets": {
      "calories": 2300,
      "proteinG": 175,
      "steps": 8500,
      "sleepHours": 7.5
    },
    "workouts": [
      {
        "id": "upper-a",
        "name": "Upper A",
        "exercises": [
          { "id": "bench-press", "name": "Barbell Bench Press", "sets": 3, "repRange": "8-10" }
        ]
      }
    ]
  },
  "dailyLogs": {
    "2026-12-18": {
      "weight": 82.4,
      "calories": 2150,
      "proteinG": 170,
      "steps": 9400,
      "sleepHours": 7.5,
      "tableTennis": "none",
      "energy": 4,
      "note": "",
      "source": "manual"
    }
  },
  "workoutLogs": [
    {
      "id": "2026-12-18T18:00:00Z",
      "date": "2026-12-18",
      "workoutId": "upper-a",
      "workoutName": "Upper A",
      "exercises": [
        {
          "exerciseId": "bench-press",
          "name": "Barbell Bench Press",
          "sets": [
            { "weight": 70, "reps": 10, "done": true }
          ],
          "note": ""
        }
      ]
    }
  ]
}
```

> Notice `"source": "manual"` on `dailyLogs` entries — this leaves a clean seam for V2 `"garmin"` imports without changing the schema.

---

## Code Style

- **Pure core modules (`js/core/`):** Zero DOM calls, pure functions taking state/inputs and returning validated objects or strings. This makes analytics, weekly export, and plan import 100% unit-testable.
- **UI modules (`js/ui/`):** Clean ES modules rendering explicit DOM nodes (use `textContent` / safe DOM builders; never inject untrusted user input via raw `innerHTML`).
- **Naming:** `kebab-case` filenames, `camelCase` variables/functions, `UPPER_SNAKE_CASE` constants.

Example pure core function (`js/core/analytics.js`):

```javascript
/**
 * Computes arithmetic mean over numeric entries, ignoring null/undefined/NaN.
 * @param {Array<number|null|undefined>} values
 * @returns {number|null}
 */
export function averageNumbers(values) {
  const valid = values.filter((v) => typeof v === 'number' && Number.isFinite(v));
  if (valid.length === 0) return null;
  const sum = valid.reduce((acc, v) => acc + v, 0);
  return Math.round((sum / valid.length) * 10) / 10;
}
```

---

## Testing Strategy

1. **Pure Logic Unit Tests (`tests/core.test.js` via `/tests/runner.html`):**
   - Schema validation & malformed JSON rejection on Coach Plan import.
   - 7-day rolling averages and week-over-week delta calculations (including missing days).
   - Weekly Check-In Markdown export formatting & token compactness.
   - Storage round-trip & full backup restore preserving historical logs.
2. **CLI Integrity Tests (`tests/test_static_integrity.py` via `py -m unittest`):**
   - Verifies all referenced JS/CSS/manifest assets exist, `manifest.webmanifest` is valid JSON, and sample coach plan fixtures match the schema contract.
3. **Manual / Mobile Browser Verification:**
   - Verify mobile viewport (`390×844`), offline caching via Service Worker, pre-filled set logging, 1-tap copy of weekly check-in, and 1-tap plan import preview/apply.

---

## Boundaries

- **Always:**
  - Keep `js/core/` free of DOM dependencies so logic stays testable and modular.
  - Validate imported Coach Plan JSON before mutating stored state, and never overwrite/delete historical `dailyLogs` or `workoutLogs` when updating `plan`.
  - Keep touch targets ≥44px and ensure core logging works offline.
  - Run automated tests and verify in a mobile-sized browser viewport before marking tasks done.
- **Ask first:**
  - Adding external npm packages, frameworks, or third-party CDNs.
  - Changing the `schemaVersion` or breaking the Weekly Check-In export/import contract.
  - Adding any paid hosting, backend database, or external API key.
- **Never:**
  - Commit API keys, secrets, or personal health data into git.
  - Send user health/workout data to any third-party analytics or tracking service.
  - Silently discard user input on validation failure (always show a clear inline message).

---

## Success Criteria

- [ ] App opens cleanly on a mobile viewport (`390×844`) and installs via PWA manifest + works offline after first load.
- [ ] User can log all daily variables (morning weight, calories, protein, steps, sleep, optional energy/note) in under 30 seconds, with automatic persistence across reloads.
- [ ] User can complete a full gym workout with previous session's weight/reps pre-filled, quick `+`/`-` adjustments, set checkoffs, and an optional rest timer.
- [ ] Trends tab displays accurate 7-day rolling weight average, calorie/protein adherence vs. targets, and exercise progression.
- [ ] **Copy Weekly Check-In** produces a clean, readable, low-token (< 800 tokens typical) summary comparing the current week to the previous week.
- [ ] **Import Updated Plan** validates pasted JSON from Antigravity, previews exact target/workout changes, and updates the active plan without touching historical logs.
- [ ] Full JSON backup export and restore reproduces the exact app state.
- [ ] All unit tests (`tests/core.test.js`) and CLI integrity tests (`py -m unittest`) pass with zero errors.

---

## Out of Scope (Deferred — V2 Backlog)

- **Garmin Watch Sync (V2):** Importing Garmin steps/sleep/workouts via CSV export upload or an automated helper script (`python-garminconnect`). Deferred so V1 stays rock-solid without fragile unofficial API auth.
- **Barcode Scanner & Food Database (V2):** Deferred to avoid bloated UI; V1 logs daily calorie & protein totals (or quick notes).
- **Cloud Multi-Device Sync (V2):** Free Supabase/GitHub Gist sync across phone and desktop. Deferred because V1's 1-tap Copy Weekly Check-In + JSON backup already keeps cost at $0 with zero login setup.
- **Progress Photos & Body Measurements (V2):** Waist/chest measurements and local photo comparisons.
- **In-App Live AI Chat (V2):** Direct Gemini API calls inside the app; deferred to keep token spend near $0 by using Antigravity for weekly check-ins.

---

## Resolved Decisions (Approved V1)

1. **Architecture:** Zero-build static PWA (HTML5, CSS, ES2022 JS modules, `localStorage` + Service Worker).
2. **Units:** Default to **kg** for body weight and lifts (with a Settings toggle to switch between `kg` and `lbs` anytime).
3. **Hosting:** **GitHub Pages** ($0/month, relative paths `./` throughout so subpath hosting works cleanly).
4. **Starter Plan:** Pre-loaded with a customizable, lower-back-friendly **4-day Upper / Lower** split tailored to Panatta machines and scheduled around Tue/Thu 21:00–23:00 table tennis + Saturday matches (`Lower A`, `Upper A`, `Lower B`, `Upper B`), with starting targets (`2,300 kcal`, `175 g protein`, `8,500 steps`, `7.5 h sleep`). Local private athlete context lives in `docs/profile.md` (gitignored).

## Open Questions

None — all V1 specification decisions are resolved.
