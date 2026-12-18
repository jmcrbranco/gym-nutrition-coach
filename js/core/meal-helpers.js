import { createEmptyDailyLog } from './schema.js';

/**
 * Adds a planned meal option's calories & protein into dailyLogs[dateKey] and records it for 1-tap undo.
 * @param {object} state
 * @param {string} dateKey
 * @param {string} slotId
 * @param {{ id: string, name: string, calories: number, proteinG: number }} option
 */
export function logPlannedMealToDate(state, dateKey, slotId, option) {
  if (!state.dailyLogs[dateKey]) {
    state.dailyLogs[dateKey] = createEmptyDailyLog();
  }
  const entry = state.dailyLogs[dateKey];
  if (!Array.isArray(entry.loggedMeals)) {
    entry.loggedMeals = [];
  }

  const prevCals = typeof entry.calories === 'number' ? entry.calories : 0;
  const prevProt = typeof entry.proteinG === 'number' ? entry.proteinG : 0;

  entry.calories = Math.round(prevCals + option.calories);
  entry.proteinG = Math.round(prevProt + option.proteinG);
  entry.loggedMeals.push({
    slotId,
    optionId: option.id,
    name: option.name,
    calories: option.calories,
    proteinG: option.proteinG,
  });

  return entry;
}

/**
 * Undoes the most recent logged occurrence of optionId on dateKey without dropping totals below 0.
 * @param {object} state
 * @param {string} dateKey
 * @param {string} optionId
 * @returns {boolean} true if an entry was removed
 */
export function undoLoggedMealFromDate(state, dateKey, optionId) {
  const entry = state.dailyLogs?.[dateKey];
  if (!entry || !Array.isArray(entry.loggedMeals)) return false;

  let idx = -1;
  for (let i = entry.loggedMeals.length - 1; i >= 0; i -= 1) {
    if (entry.loggedMeals[i].optionId === optionId) {
      idx = i;
      break;
    }
  }
  if (idx === -1) return false;

  const [removed] = entry.loggedMeals.splice(idx, 1);
  if (typeof entry.calories === 'number') {
    const nextCals = Math.max(0, Math.round(entry.calories - removed.calories));
    entry.calories = nextCals === 0 && entry.loggedMeals.length === 0 ? null : nextCals;
  }
  if (typeof entry.proteinG === 'number') {
    const nextProt = Math.max(0, Math.round(entry.proteinG - removed.proteinG));
    entry.proteinG = nextProt === 0 && entry.loggedMeals.length === 0 ? null : nextProt;
  }
  return true;
}

/**
 * Computes the default plan total (using option #1 from every meal slot).
 * @param {object} mealPlan
 */
export function computeDefaultPlanTotals(mealPlan) {
  let calories = 0;
  let proteinG = 0;
  for (const slot of mealPlan?.slots || []) {
    const first = slot.options?.[0];
    if (first) {
      calories += first.calories || 0;
      proteinG += first.proteinG || 0;
    }
  }
  return { calories: Math.round(calories), proteinG: Math.round(proteinG) };
}
