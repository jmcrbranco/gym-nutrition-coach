import { shiftDateKey, toLocalDateKey } from './schema.js';

/**
 * Arithmetic mean over finite numbers, rounded to 1 decimal.
 * @param {Array<number|null|undefined>} values
 * @returns {number|null}
 */
export function averageNumbers(values) {
  const valid = values.filter((v) => typeof v === 'number' && Number.isFinite(v));
  if (valid.length === 0) return null;
  const sum = valid.reduce((acc, v) => acc + v, 0);
  return Math.round((sum / valid.length) * 10) / 10;
}

/**
 * Generates an ordered array of YYYY-MM-DD keys ending at endDateKey (inclusive).
 * @param {number} days
 * @param {string} [endDateKey]
 * @returns {string[]}
 */
export function getDateRangeKeys(days, endDateKey = toLocalDateKey()) {
  const keys = [];
  for (let i = days - 1; i >= 0; i -= 1) {
    keys.push(shiftDateKey(endDateKey, -i));
  }
  return keys;
}

/**
 * Computes daily weight points + 7-day rolling average for a date window.
 * @param {Record<string, object>} dailyLogs
 * @param {number} days
 * @param {string} [endDateKey]
 */
export function computeWeightSeries(dailyLogs, days = 14, endDateKey = toLocalDateKey()) {
  const keys = getDateRangeKeys(days, endDateKey);
  return keys.map((date) => {
    const entry = dailyLogs?.[date];
    const weight = typeof entry?.weight === 'number' && Number.isFinite(entry.weight) ? entry.weight : null;

    // 7-day window ending on `date`
    const windowKeys = getDateRangeKeys(7, date);
    const windowWeights = windowKeys.map((k) => dailyLogs?.[k]?.weight);
    const rollingAvg = averageNumbers(windowWeights);

    return { date, weight, rollingAvg };
  });
}

/**
 * Computes daily calorie & protein adherence series for a date window.
 * @param {Record<string, object>} dailyLogs
 * @param {number} days
 * @param {string} [endDateKey]
 */
export function computeNutritionSeries(dailyLogs, days = 14, endDateKey = toLocalDateKey()) {
  const keys = getDateRangeKeys(days, endDateKey);
  return keys.map((date) => {
    const entry = dailyLogs?.[date];
    return {
      date,
      calories: typeof entry?.calories === 'number' ? entry.calories : null,
      proteinG: typeof entry?.proteinG === 'number' ? entry.proteinG : null,
      steps: typeof entry?.steps === 'number' ? entry.steps : null,
      sleepHours: typeof entry?.sleepHours === 'number' ? entry.sleepHours : null,
      tableTennis: entry?.tableTennis || 'none',
    };
  });
}

/**
 * Summarizes a 7-day window ending at endDateKey.
 * @param {object} state
 * @param {string} endDateKey
 */
export function summarizeWindow(state, endDateKey) {
  const keys = getDateRangeKeys(7, endDateKey);
  const keySet = new Set(keys);
  const logs = keys.map((k) => state.dailyLogs?.[k]).filter(Boolean);

  const weights = logs.map((l) => l.weight);
  const calories = logs.map((l) => l.calories);
  const protein = logs.map((l) => l.proteinG);
  const steps = logs.map((l) => l.steps);
  const sleep = logs.map((l) => l.sleepHours);
  const energy = logs.map((l) => l.energy);

  const ttPractices = logs.filter((l) => l.tableTennis === 'practice').length;
  const ttMatches = logs.filter((l) => l.tableTennis === 'match').length;

  const supplementCounts = {};
  for (const s of state.plan?.supplements || []) {
    supplementCounts[s.name] = logs.filter((l) => l.supplements?.[s.id] === true).length;
  }

  const workouts = (state.workoutLogs || []).filter((w) => keySet.has(w.date));

  const loggedDays = keys.filter((k) => {
    const l = state.dailyLogs?.[k];
    if (!l) return false;
    return (
      l.weight !== null ||
      l.calories !== null ||
      l.proteinG !== null ||
      l.steps !== null ||
      l.sleepHours !== null
    );
  }).length;

  return {
    startDate: keys[0],
    endDate: keys[keys.length - 1],
    loggedDays,
    avgWeight: averageNumbers(weights),
    avgCalories: averageNumbers(calories),
    avgProteinG: averageNumbers(protein),
    avgSteps: averageNumbers(steps),
    avgSleepHours: averageNumbers(sleep),
    avgEnergy: averageNumbers(energy),
    ttPractices,
    ttMatches,
    supplementCounts,
    workouts,
  };
}

/**
 * Computes current 7-day vs. previous 7-day comparison summary.
 * @param {object} state
 * @param {string} [endDateKey]
 */
export function computeWeeklyComparison(state, endDateKey = toLocalDateKey()) {
  const current = summarizeWindow(state, endDateKey);
  const prevEnd = shiftDateKey(endDateKey, -7);
  const previous = summarizeWindow(state, prevEnd);

  const weightDelta =
    current.avgWeight !== null && previous.avgWeight !== null
      ? Math.round((current.avgWeight - previous.avgWeight) * 10) / 10
      : null;

  return { current, previous, weightDelta };
}

/**
 * Returns unique exercises that appear in plan or workoutLogs.
 * @param {object} state
 */
export function getTrackedExercises(state) {
  const map = new Map();
  for (const w of state.plan?.workouts || []) {
    for (const ex of w.exercises || []) {
      map.set(ex.id, ex.name);
    }
  }
  for (const log of state.workoutLogs || []) {
    for (const ex of log.exercises || []) {
      if (!map.has(ex.exerciseId)) {
        map.set(ex.exerciseId, ex.name);
      }
    }
  }
  return Array.from(map.entries()).map(([id, name]) => ({ id, name }));
}

/**
 * Computes chronological progression (top weight & Epley est. 1RM) for one exercise.
 * @param {string} exerciseId
 * @param {Array<object>} workoutLogs
 */
export function computeLiftProgression(exerciseId, workoutLogs) {
  const sessions = [...(workoutLogs || [])]
    .filter((w) => (w.exercises || []).some((e) => e.exerciseId === exerciseId))
    .sort((a, b) => String(a.date).localeCompare(String(b.date)));

  const points = [];
  for (const session of sessions) {
    const ex = session.exercises.find((e) => e.exerciseId === exerciseId);
    const validSets = (ex?.sets || []).filter(
      (s) => s.done !== false && typeof s.weight === 'number' && s.weight > 0 && typeof s.reps === 'number' && s.reps > 0
    );
    if (validSets.length === 0) continue;

    let topWeight = 0;
    let bestE1rm = 0;
    for (const s of validSets) {
      if (s.weight > topWeight) topWeight = s.weight;
      const e1rm = s.reps === 1 ? s.weight : s.weight * (1 + s.reps / 30);
      if (e1rm > bestE1rm) bestE1rm = e1rm;
    }

    points.push({
      date: session.date,
      topWeight: Math.round(topWeight * 10) / 10,
      est1rm: Math.round(bestE1rm * 10) / 10,
    });
  }
  return points;
}
