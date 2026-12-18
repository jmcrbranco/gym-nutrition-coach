import {
  SCHEMA_VERSION,
  createDefaultState,
  shiftDateKey,
  validateAppState,
  validatePlan,
} from '../js/core/schema.js';
import {
  clearWorkoutDraft,
  loadState,
  loadWorkoutDraft,
  parseBackup,
  saveState,
  saveWorkoutDraft,
  serializeBackup,
} from '../js/core/storage.js';
import {
  addExerciseToDraft,
  buildWorkoutDraft,
  calculateWorkoutStats,
  removeExerciseFromDraft,
  stepWeight,
  suggestNextWorkoutId,
  swapExerciseInDraft,
} from '../js/core/workout-helpers.js';
import {
  averageNumbers,
  computeLiftProgression,
  computeWeeklyComparison,
  computeWeightSeries,
} from '../js/core/analytics.js';
import {
  applyImportedPlan,
  buildWeeklyCheckInReport,
  extractJsonBlock,
  parseAndDiffPlanImport,
} from '../js/core/coach-sync.js';
import {
  computeDefaultPlanTotals,
  logPlannedMealToDate,
  undoLoggedMealFromDate,
} from '../js/core/meal-helpers.js';

const tests = [];

function test(name, fn) {
  tests.push({ name, fn });
}

function assert(condition, message) {
  if (!condition) {
    throw new Error(message || 'Assertion failed');
  }
}

function assertEqual(actual, expected, message) {
  if (actual !== expected) {
    throw new Error(`${message || 'Values not equal'}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
  }
}

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem(k) {
      return map.has(k) ? map.get(k) : null;
    },
    setItem(k, v) {
      map.set(k, String(v));
    },
    removeItem(k) {
      map.delete(k);
    },
  };
}

test('createDefaultState builds valid V1 state with 4-day Upper/Lower Panatta starter split', () => {
  const state = createDefaultState();
  assertEqual(state.schemaVersion, SCHEMA_VERSION, 'schemaVersion');
  assertEqual(state.settings.weightUnit, 'kg', 'default unit');
  assertEqual(state.plan.targets.calories, 2300, 'starter calories');
  assertEqual(state.plan.targets.proteinG, 175, 'starter protein');
  assertEqual(state.plan.workouts.length, 4, '4-day split');
  const check = validateAppState(state);
  assert(check.ok, `Expected valid state, got errors: ${check.errors.join(', ')}`);
});

test('shiftDateKey shifts dates cleanly across month and year boundaries', () => {
  assertEqual(shiftDateKey('2026-12-31', 1), '2027-01-01', 'forward across year');
  assertEqual(shiftDateKey('2026-03-01', -1), '2026-02-28', 'backward into Feb');
});

test('validatePlan rejects unrealistic targets and empty workouts', () => {
  const bad = validatePlan({
    targets: { calories: 200, proteinG: 10, steps: -5, sleepHours: 2 },
    workouts: [],
  });
  assert(!bad.ok, 'bad plan should fail');
  assert(bad.errors.length >= 4, 'should collect clear errors');
});

test('storage round-trips state and rejects malformed backup JSON safely', () => {
  const mem = createMemoryStorage();
  const state = createDefaultState();
  state.dailyLogs['2026-12-18'] = {
    weight: 94.5,
    calories: 2250,
    proteinG: 180,
    steps: 8900,
    sleepHours: 7.5,
    tableTennis: 'practice',
    energy: 4,
    note: 'Felt good after Panatta session',
    source: 'manual',
  };
  saveState(state, mem);
  const loaded = loadState(mem);
  assertEqual(loaded.dailyLogs['2026-12-18'].weight, 94.5, 'persisted weight');
  assertEqual(loaded.dailyLogs['2026-12-18'].tableTennis, 'practice', 'persisted tableTennis');

  const backupJson = serializeBackup(loaded);
  const restored = parseBackup(backupJson);
  assert(restored.ok, 'backup restore should succeed');
  assertEqual(restored.state.dailyLogs['2026-12-18'].proteinG, 180, 'restored protein');

  const badRestore = parseBackup('{not valid json');
  assert(!badRestore.ok, 'corrupt JSON must be rejected');
});

test('workout helpers rotate split, pre-fill last weights/reps, and compute volume', () => {
  const state = createDefaultState();
  assertEqual(suggestNextWorkoutId(state.plan, []), 'lower-a', 'first suggested workout');

  state.workoutLogs.push({
    id: '2026-12-16T18:00:00Z',
    date: '2026-12-16',
    workoutId: 'lower-a',
    workoutName: state.plan.workouts[0].name,
    exercises: [
      {
        exerciseId: 'panatta-leg-press',
        name: 'Panatta Leg Press',
        sets: [
          { weight: 120, reps: 10, done: true },
          { weight: 120, reps: 9, done: true },
        ],
        note: 'Zero back pain',
      },
    ],
  });

  assertEqual(suggestNextWorkoutId(state.plan, state.workoutLogs), 'upper-a', 'next rotation workout');

  const draft = buildWorkoutDraft(state.plan.workouts[0], state.workoutLogs, '2026-12-18');
  assertEqual(draft.exercises[0].sets[0].weight, 120, 'pre-filled set 1 weight');
  assertEqual(draft.exercises[0].sets[1].reps, 9, 'pre-filled set 2 reps');
  assertEqual(stepWeight(100, 1, 'kg'), 102.5, 'kg increment');
  assertEqual(stepWeight(0, -1, 'kg'), 0, 'never negative');

  draft.exercises[0].sets[0].done = true;
  draft.exercises[0].sets[1].done = true;
  const stats = calculateWorkoutStats(draft.exercises);
  assertEqual(stats.completedSets, 2, 'completed sets count');
  assertEqual(stats.totalVolume, 120 * 10 + 120 * 9, 'total volume');
});

test('analytics calculates rolling weight avg with missing days, weekly deltas & lift 1RM', () => {
  assertEqual(averageNumbers([94.0, null, 95.0, undefined]), 94.5, 'average ignores nulls');
  assertEqual(averageNumbers([null, undefined]), null, 'empty average returns null');

  const state = createDefaultState();
  state.dailyLogs['2026-12-10'] = { weight: 95.0, calories: 2300, proteinG: 170, steps: 8000, sleepHours: 7.5, tableTennis: 'none', energy: 4, note: '', source: 'manual' };
  state.dailyLogs['2026-12-17'] = { weight: 94.2, calories: 2200, proteinG: 180, steps: 9000, sleepHours: 7.0, tableTennis: 'practice', energy: 4, note: '', source: 'manual' };
  state.dailyLogs['2026-12-18'] = { weight: 94.0, calories: 2250, proteinG: 175, steps: 9200, sleepHours: 8.0, tableTennis: 'match', energy: 5, note: '', source: 'manual' };

  const series = computeWeightSeries(state.dailyLogs, 7, '2026-12-18');
  assertEqual(series.length, 7, '7-day series length');
  assertEqual(series[6].rollingAvg, 94.1, '7-day rolling avg');

  const comp = computeWeeklyComparison(state, '2026-12-18');
  assertEqual(comp.current.avgWeight, 94.1, 'current week avg weight');
  assertEqual(comp.previous.avgWeight, 95.0, 'previous week avg weight');
  assertEqual(comp.weightDelta, -0.9, 'weight delta');
  assertEqual(comp.current.ttPractices, 1, 'table tennis practice count');
  assertEqual(comp.current.ttMatches, 1, 'table tennis match count');

  const prog = computeLiftProgression('panatta-chest-press', [
    {
      date: '2026-12-18',
      exercises: [{ exerciseId: 'panatta-chest-press', sets: [{ weight: 60, reps: 10, done: true }] }],
    },
  ]);
  assertEqual(prog.length, 1, 'one lift point');
  assertEqual(prog[0].topWeight, 60, 'top weight');
  assertEqual(prog[0].est1rm, 80, 'Epley 60*(1+10/30) = 80');
});

test('coach-sync exports compact report and imports fenced JSON plan non-destructively', () => {
  const state = createDefaultState();
  state.dailyLogs['2026-12-18'] = {
    weight: 94.1,
    calories: 2280,
    proteinG: 178,
    steps: 9100,
    sleepHours: 7.5,
    tableTennis: 'practice',
    energy: 4,
    note: 'Lower back felt good',
    source: 'manual',
  };

  const report = buildWeeklyCheckInReport(state, {
    endDateKey: '2026-12-18',
    subjectiveNote: 'Ready for week 2',
  });
  assert(report.includes('# Weekly Coaching Check-In'), 'report title');
  assert(report.includes('94.1 kg'), 'report includes weight');
  assert(report.includes('Ready for week 2'), 'report includes weekly note');
  assert(report.length < 3000, 'report stays compact for low token usage');

  const fenced = '```json\n' + JSON.stringify({
    ...state.plan,
    targets: { calories: 2200, proteinG: 180, steps: 9000, sleepHours: 7.5 },
    coachNotes: 'Drop 100 kcal and keep protein high.',
  }) + '\n```';

  assert(extractJsonBlock(fenced).startsWith('{'), 'extracts JSON from markdown fence');

  const diffRes = parseAndDiffPlanImport(fenced, state.plan);
  assert(diffRes.ok, `Expected valid plan import, got ${diffRes.errors.join(', ')}`);
  assert(diffRes.diffs.some((d) => d.includes('2300 → 2200')), 'preview shows calorie diff');

  const updated = applyImportedPlan(state, diffRes.normalized);
  assertEqual(updated.plan.targets.calories, 2200, 'new calories applied');
  assertEqual(updated.dailyLogs['2026-12-18'].weight, 94.1, 'historical daily log untouched');
  assertEqual(updated.plan.mealPlan.slots.length, 4, 'meal plan preserved across partial plan import');
});

test('meal plan hits ~2300 kcal & 175g+ protein and supports 1-tap log + undo cleanly', () => {
  const state = createDefaultState();
  const totals = computeDefaultPlanTotals(state.plan.mealPlan);
  assert(totals.calories >= 2250 && totals.calories <= 2350, `Expected ~2300 kcal, got ${totals.calories}`);
  assert(totals.proteinG >= 170, `Expected >=170g protein, got ${totals.proteinG}`);

  const breakfast = state.plan.mealPlan.slots[0].options[0];
  logPlannedMealToDate(state, '2026-12-18', 'breakfast', breakfast);
  assertEqual(state.dailyLogs['2026-12-18'].calories, breakfast.calories, 'logged calories');
  assertEqual(state.dailyLogs['2026-12-18'].proteinG, breakfast.proteinG, 'logged protein');

  const undone = undoLoggedMealFromDate(state, '2026-12-18', breakfast.id);
  assert(undone, 'undo should succeed');
  assertEqual(state.dailyLogs['2026-12-18'].calories, null, 'calories cleared after undoing only meal');

  // Backwards compatibility: old backup without mealPlan still validates cleanly
  const legacyBackup = JSON.parse(JSON.stringify(state));
  delete legacyBackup.plan.mealPlan;
  delete legacyBackup.plan.supplements;
  delete legacyBackup.shoppingChecked;
  const legacyCheck = validateAppState(legacyBackup);
  assert(legacyCheck.ok, `Legacy backup should load cleanly, got ${legacyCheck.errors.join(', ')}`);
  assertEqual(legacyCheck.state.plan.mealPlan.slots.length, 4, 'legacy backup gets default mealPlan');
  assertEqual(legacyCheck.state.plan.supplements.length, 4, 'legacy backup gets 4 starter supplements');
});

test('supplements track daily adherence and appear in weekly check-in report', () => {
  const state = createDefaultState();
  assertEqual(state.plan.supplements.length, 4, '4 default supplements');
  assert(
    state.plan.mealPlan.slots[0].options[0].name.toLowerCase().includes('whey'),
    'breakfast option 1 includes whey'
  );
  state.dailyLogs['2026-12-18'] = {
    weight: 94.5,
    calories: 2300,
    proteinG: 180,
    steps: 8600,
    sleepHours: 7.5,
    tableTennis: 'practice',
    energy: 4,
    note: '',
    source: 'manual',
    loggedMeals: [],
    supplements: { creatine: true, magnesium: true },
  };
  const report = buildWeeklyCheckInReport(state, { endDateKey: '2026-12-18' });
  assert(report.includes('Creatine 5g 1/7'), 'report summarizes creatine adherence');
  assert(report.includes('Magnesium Bisglycinate 1/7'), 'report summarizes magnesium adherence');
});

test('active workout draft auto-saves to storage and supports swap/add/remove exercise', () => {
  const mem = createMemoryStorage();
  const state = createDefaultState();
  state.workoutLogs.push({
    id: '2026-12-15T18:00:00Z',
    date: '2026-12-15',
    workoutId: 'upper-a',
    workoutName: 'Upper A',
    exercises: [
      {
        exerciseId: 'dumbbell-bench-press',
        name: 'Dumbbell Bench Press',
        sets: [{ weight: 28, reps: 10, done: true }],
        note: '',
      },
    ],
  });

  const draft = buildWorkoutDraft(state.plan.workouts[1], state.workoutLogs, '2026-12-18');
  assert(swapExerciseInDraft(draft, 0, 'Dumbbell Bench Press', state.workoutLogs), 'swap succeeds');
  assertEqual(draft.exercises[0].name, 'Dumbbell Bench Press', 'swapped name');
  assertEqual(draft.exercises[0].sets[0].weight, 28, 'swapped exercise pre-fills past weight');

  const beforeLen = draft.exercises.length;
  assert(addExerciseToDraft(draft, 'Cable Biceps Curl', 3, '12-15', state.workoutLogs), 'add succeeds');
  assertEqual(draft.exercises.length, beforeLen + 1, 'added exercise count');

  saveWorkoutDraft(draft, mem);
  const restoredDraft = loadWorkoutDraft(mem);
  assertEqual(restoredDraft.exercises[0].name, 'Dumbbell Bench Press', 'draft persisted across reload');
  assertEqual(restoredDraft.exercises.length, beforeLen + 1, 'added exercise persisted');

  assert(removeExerciseFromDraft(restoredDraft, restoredDraft.exercises.length - 1), 'remove succeeds');
  assertEqual(restoredDraft.exercises.length, beforeLen, 'removed exercise count');

  clearWorkoutDraft(mem);
  assertEqual(loadWorkoutDraft(mem), null, 'draft cleared cleanly');
});

async function runAll() {
  const summaryEl = document.getElementById('summary');
  const resultsEl = document.getElementById('results');
  let passed = 0;

  for (const t of tests) {
    const li = document.createElement('li');
    try {
      await t.fn();
      passed += 1;
      li.className = 'ok';
      li.textContent = `PASS — ${t.name}`;
    } catch (err) {
      li.className = 'err';
      li.textContent = `FAIL — ${t.name}`;
      const pre = document.createElement('pre');
      pre.textContent = err.stack || err.message;
      li.appendChild(pre);
    }
    resultsEl.appendChild(li);
  }

  const allOk = passed === tests.length;
  summaryEl.className = allOk ? 'pass' : 'fail';
  summaryEl.textContent = `${passed} / ${tests.length} tests passed`;
  window.__TEST_RESULTS__ = { passed, total: tests.length, ok: allOk };
}

runAll();
