# Spec Delta: Personalized Meal Plan & Aldi/Continente Shopping List

Status: implemented

## Objective

Add a dedicated **Meals** experience inside the app so the user has an actionable, personalized meal plan built around their exact variables (`2,300 kcal`, `175 g protein`, Continente weekly shop + Aldi quick grabs, cooking from scratch, zero-prep veggie shortcuts, and Tue/Thu 21:00–23:00 table tennis recovery), rather than only abstract calorie/protein targets.

## Current Behavior

In [SPEC.md](./SPEC.md) (V1):
- The app stores `plan.targets` (`calories`, `proteinG`, `steps`, `sleepHours`) and `plan.workouts`, rendered across 4 tabs (`Today`, `Workout`, `Trends`, `Coach`).
- The **Today** tab lets the user enter daily calorie and protein totals manually, with no structured meal plan, meal swaps, or shopping list.

## New Behavior

1. **Dedicated `Meals` Tab (5-tab mobile bottom nav: `Today`, `Meals`, `Workout`, `Trends`, `Coach`):**
   - Displays the active daily nutrition targets (`2,300 kcal · 175 g protein`) plus a quick toggle between **Normal / Gym Day** and **Table Tennis Night (Tue/Thu 21:00–23:00)** meal timing tips.
   - Displays **4 structured meal slots** (`Breakfast`, `Lunch`, `Afternoon / Pre-Gym Snack`, `Dinner`) totaling ~`2,300 kcal` and ~`175 g protein`.
   - Each meal slot includes **2–3 realistic Portuguese / Continente & Aldi meal options** (cooking from scratch, minimal prep, zero-prep veggie shortcuts like pre-washed salad bags, steam-in-bag frozen veggies, cherry tomatoes, or *creme de legumes*) showing:
     - Exact ingredient portions (in grams / units)
     - Calories (`kcal`) and Protein (`g`)
     - Quick prep note + store tag (`Continente` / `Aldi`)
   - **1-Tap `+ Log to Today` button** on any meal option:
     - Adds that meal's `calories` and `proteinG` directly onto `dailyLogs[today]` (and marks the meal checked off for today, with a 1-tap undo if tapped twice by mistake).
     - Still lets the user freely edit their Today calories/protein manually (fighting the all-or-nothing trap if they eat something off-plan).
   - **Checkable Weekly Shopping List** (collapsible or tabbed inside **Meals**), grouped into:
     - **Continente (Weekly Main Shop)** — meats/fish, carbs, frozen veggies, dairy
     - **Aldi (2-Min Walk Quick Grabs)** — fresh fruit, pre-washed salads, skyr/protein puddings, eggs, bread
     - Persists checked state locally with a 1-tap **Clear Checked** button for next week's shop.

2. **Schema & Coach Sync Compatibility (Non-Breaking):**
   - Extend `state.plan` with an optional `mealPlan` object (`notes`, `tableTennisTimingTip`, `slots[]`, `shoppingList[]`).
   - Add `loggedMeals` (array of `{ slotId, optionId, name, calories, proteinG }`) optionally on `dailyLogs[date]` so the user can see which planned meals they already tapped today and undo cleanly.
   - Keep `schemaVersion: 1` backwards-compatible: older V1 backups or Coach Plan JSON imports without `mealPlan` automatically preserve the existing `mealPlan` (or default starter `mealPlan`), while Coach Plan imports *with* `mealPlan` validate, preview diffs, and update it cleanly.

3. **Weekly Check-In Integration:**
   - Update `docs/coaching-prompt.md` so weekly Antigravity check-ins can also suggest portion tweaks or swap meal options in `plan.mealPlan` when calories/protein change.

## Success Criteria

- [ ] **Meals** tab loads cleanly at `390×844` mobile viewport with zero horizontal overflow and ≥44px tap targets across all 5 bottom nav tabs.
- [ ] Starter meal plan sums accurately to ~`2,300 kcal` (±50 kcal) and ~`175 g protein` (±10 g) using realistic Continente & Aldi Portugal staples and zero-prep vegetable shortcuts.
- [ ] Tapping **+ Log to Today** on a meal option increments Today's calories and protein, persists across reload, and can be undone cleanly in one tap.
- [ ] Shopping list checkboxes persist locally across reloads and reset cleanly with **Clear Checked**.
- [ ] Existing V1 backups and Coach Plan JSON without `mealPlan` continue to load/import with zero errors; Coach Plan JSON *with* `mealPlan` validates, previews changes, and updates cleanly.
- [ ] All CLI integrity tests (`py -m unittest`) and browser unit tests (`tests/runner.html`) pass.

## Boundaries

- Inherits all boundaries from [SPEC.md](./SPEC.md).
- **Delta boundary (Never):** Do not turn the Meals tab into a bloated barcode scanner or open-ended food database; keep it focused on your curated, repeatable meal plan + swaps + 1-tap logging.

## Resolved Decisions (Approved)

1. **Meal frequency:** **4 eating moments/day** (Breakfast, Lunch, Afternoon/Pre-Workout Snack, Dinner — plus a Table Tennis Night timing guide for Tue/Thu 21:00–23:00).
2. **Cooking style:** **Double-portion dinner → next day's lunch** plus **batch-prepping rice (rice cooker) & chicken** so daily kitchen time stays tiny.
