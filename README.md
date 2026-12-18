# Gym & Nutrition Coach / Log (V1)

A fast, offline-capable, mobile-first Progressive Web App (PWA) designed to replace a clunky phone spreadsheet during workouts and pair seamlessly with weekly Antigravity AI coaching check-ins at **$0/month**.

## Features
- **Today tab:** Auto-saving inputs for morning weight, calories, protein, steps (Garmin/phone), sleep, Table Tennis (`None` / `Practice` / `Match`), energy (1–5), and daily notes — with calm, guilt-free target progress bars.
- **Meals tab:** Personalized **4-meal Continente & Aldi plan** (~2,300 kcal · ~175g+ protein) built around your rice cooker, batch chicken, double-portion dinners, zero-prep veggie shortcuts, and Tue/Thu table tennis timing — with **1-tap `+ Log to Today`** (auto-adds calories & protein) and a checkable **Continente & Aldi Shopping List**.
- **Workout tab:** Pre-loaded with a lower-back-friendly **4-day Upper/Lower (Panatta)** split, automatic next-workout suggestion, last-session weight/rep pre-fill, big `+`/`−` steppers, one-tap set checkoffs, and a built-in rest timer (`60s` / `90s` / `120s` / `180s`).
- **Trends tab:** Lightweight, dependency-free SVG charts for body weight (+ 7-day rolling average), calories/protein vs. target, and lift progression (top weight & estimated 1RM).
- **Coach tab:**
  - **1-Tap Copy Weekly Check-In:** Exports a compact, low-token Markdown report comparing this week vs. last week.
  - **1-Tap Import Updated Coach Plan:** Paste Antigravity's updated `plan` JSON block → preview exact target/workout changes → apply without touching past logs.
  - **Settings & Full Backup:** `kg`/`lbs` toggle, default rest timer, and full `.json` backup/restore.

---

## Run Locally (Windows PowerShell)

From this project folder:

```powershell
py -m http.server 8000
```

- Open the app: `http://localhost:8000/`
- Run browser unit tests: `http://localhost:8000/tests/runner.html`
- Run CLI integrity tests:
  ```powershell
  py -m unittest discover -s tests -p "test_*.py" -v
  ```

---

## Deploy Free to Your Phone via GitHub Pages (~3 Minutes)

1. Create a new repository on [github.com/new](https://github.com/new) (e.g. `gym-nutrition-coach`).
   - *Note:* Free GitHub accounts require a **Public** repository for GitHub Pages. That is safe here because **zero personal logs are stored in the repo** — all your weigh-ins, meals, and workouts live privately inside your phone's local storage.
2. Push this folder to GitHub:
   ```powershell
   git remote add origin https://github.com/<your-username>/gym-nutrition-coach.git
   git push -u origin main
   ```
3. In your GitHub repo, go to **Settings → Pages → Build and deployment**:
   - **Source:** `Deploy from a branch`
   - **Branch:** `main` / `/ (root)` → click **Save**.
4. After ~60 seconds, open `https://<your-username>.github.io/gym-nutrition-coach/` on your phone!

### Install on Your Phone Home Screen (Feels Like a Native App + Works Offline)
- **Android (Chrome):** Open your GitHub Pages link → tap the `⋮` menu → **Add to Home screen** / **Install app**.
- **iPhone (Safari):** Open your GitHub Pages link → tap the **Share** icon → **Add to Home Screen**.

---

## Weekly Antigravity Coaching Routine (Every Sunday)
1. Open the **Coach** tab on your phone → add an optional 1-line weekly note → tap **Copy Weekly Check-In for Antigravity**.
2. Send it to yourself (WhatsApp/Notes/email) or open Antigravity and paste it using the template in `docs/coaching-prompt.md`.
3. If Antigravity suggests new calorie/protein targets or workout adjustments, copy the returned `plan` JSON block → paste it into **Import Updated Coach Plan** → preview & apply!
4. Once a month (or before switching phones), tap **Download Full Backup (.json)** to keep a safe copy of your history.
