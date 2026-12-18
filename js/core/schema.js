export const SCHEMA_VERSION = 1;
export const STORAGE_KEY = 'gym_coach_v1';

export const TABLE_TENNIS_OPTIONS = ['none', 'practice', 'match'];

/**
 * Formats a local Date object into YYYY-MM-DD.
 * @param {Date} [date]
 * @returns {string}
 */
export function toLocalDateKey(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Shifts a YYYY-MM-DD date string by deltaDays using local noon to avoid DST drift.
 * @param {string} dateKey
 * @param {number} deltaDays
 * @returns {string}
 */
export function shiftDateKey(dateKey, deltaDays) {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(y, m - 1, d, 12, 0, 0);
  dt.setDate(dt.getDate() + deltaDays);
  return toLocalDateKey(dt);
}

export function createStarterSupplements() {
  return [
    { id: 'creatine', name: 'Creatine 5g', timing: 'Daily (any time)' },
    { id: 'omega3', name: 'Omega-3', timing: 'With meal' },
    { id: 'vitd', name: 'Vitamin D3', timing: 'With meal' },
    { id: 'magnesium', name: 'Magnesium Bisglycinate', timing: 'Before bed' },
  ];
}

/**
 * Returns the default personalized Continente + Aldi starter meal plan (~2300 kcal, ~175-184g protein).
 */
export function createStarterMealPlan() {
  return {
    notes:
      '4 eating moments/day built around your whey protein at home, rice cooker, batch chicken, double-portion dinners (cook once, eat dinner + tomorrow lunch), and zero-prep Continente/Aldi veggie shortcuts.',
    tableTennisTimingTip:
      'Tue & Thu (21:00–23:00 practice): Eat a lighter carb-focused meal around 19:00–19:30 (e.g. Afternoon Snack or half your dinner rice + chicken) so you feel light on the table. At 23:15, grab a 1-min Whey Shake + Banana (or the second half of dinner) + Magnesium Bisglycinate and head straight to sleep.',
    slots: [
      {
        id: 'breakfast',
        name: 'Breakfast',
        targetHint: '~490 kcal · ~40g protein',
        options: [
          {
            id: 'bf-whey-proats',
            name: 'Whey & Skyr Proats Bowl',
            store: 'Home Whey + Aldi',
            prepNote: '3 min · zero cooking · cheap & high protein',
            calories: 495,
            proteinG: 44,
            ingredients: [
              '1 scoop (30g) Whey Protein (mixed into oats or Skyr)',
              '150g Natural Skyr or Queijo Fresco Batido 0% (or 200ml Milk)',
              '55g Rolled Oats (Aveia) + 1 medium Banana + cinnamon',
            ],
          },
          {
            id: 'bf-eggs-toast',
            name: 'Scrambled Eggs, Egg Whites & Toast',
            store: 'Continente / Aldi',
            prepNote: '7 min · pan',
            calories: 505,
            proteinG: 37,
            ingredients: [
              '3 whole Eggs + 100g Liquid Egg Whites (Claras)',
              '2 slices Wholegrain / Dark Bread',
              '1 Apple or Orange',
            ],
          },
          {
            id: 'bf-whey-toast',
            name: '2-Min Whey Shake & Peanut Butter Toast',
            store: 'Home Whey + Aldi',
            prepNote: '2 min · busy mornings',
            calories: 490,
            proteinG: 38,
            ingredients: [
              '1 scoop (30g) Whey Protein + 250ml Semi-Skimmed Milk',
              '2 slices Wholegrain Bread + 15g Peanut Butter',
            ],
          },
        ],
      },
      {
        id: 'lunch',
        name: 'Lunch',
        targetHint: '~670 kcal · ~52g protein · Batch / Leftovers',
        options: [
          {
            id: 'ln-chicken-rice',
            name: 'Rice Cooker Chicken & Veggie Bowl',
            store: 'Continente',
            prepNote: 'Reheat 3 min · from batch chicken & rice cooker',
            calories: 670,
            proteinG: 54,
            ingredients: [
              '200g raw (≈150g cooked) Batch Chicken Breast (Peito de Frango)',
              '250g cooked White/Basmati Rice (Rice Cooker)',
              '150g Steam-in-Bag Frozen Veggies (microwave 4 min)',
              '1 tsp Olive Oil (Azeite) + spices / soy sauce',
            ],
          },
          {
            id: 'ln-turkey-potato',
            name: 'Turkey Breast, Potatoes & Pre-Washed Salad',
            store: 'Continente / Aldi',
            prepNote: 'Double-portion dinner leftover',
            calories: 660,
            proteinG: 54,
            ingredients: [
              '200g raw Turkey Breast (Peito de Peru)',
              '350g Boiled or Air-Fried Potatoes',
              '1 big handful Pre-Washed Salad Bag + Cherry Tomatoes',
              '1 tbsp Olive Oil + vinegar',
            ],
          },
          {
            id: 'ln-beef-rice-soup',
            name: 'Lean Beef, Rice & Creme de Legumes',
            store: 'Continente',
            prepNote: 'Batch-friendly · zero veggie chopping',
            calories: 690,
            proteinG: 49,
            ingredients: [
              '180g raw Lean Minced Beef (Carne Picada Magra 5–7%)',
              '230g cooked Rice (Rice Cooker)',
              '1 bowl Ready-Made Creme de Legumes soup',
              '1 tsp Olive Oil + garlic/paprika',
            ],
          },
        ],
      },
      {
        id: 'snack',
        name: 'Afternoon / Pre-Gym Snack',
        targetHint: '~425 kcal · ~36g protein · Great pre-gym or 23:15 post-TT',
        options: [
          {
            id: 'sn-whey-shake-banana',
            name: '1-Min Whey Shake, Banana & Rice Cakes',
            store: 'Home Whey + Aldi',
            prepNote: '1 min · ideal pre-workout or 23:15 post-Table Tennis recovery',
            calories: 425,
            proteinG: 36,
            ingredients: [
              '1 scoop (30g) Whey Protein + 250ml Milk (or water + 100g Skyr)',
              '1 medium Banana + 3 Rice/Corn Cakes (Tortitas)',
              'Optional: mix your daily 5g Creatine right in',
            ],
          },
          {
            id: 'sn-tuna-wrap',
            name: 'Tuna (or Batch Chicken) Wrap + Fruit',
            store: 'Aldi / Continente',
            prepNote: '4 min · zero cooking',
            calories: 440,
            proteinG: 39,
            ingredients: [
              '2 cans Tuna in Water (Atum ao Natural, drained) or 120g cooked chicken',
              '1 Large Tortilla Wrap + 50g Queijo Fresco Light',
              'Cherry tomatoes + 1 Apple or Orange',
            ],
          },
          {
            id: 'sn-turkey-sandwich',
            name: 'Roast Turkey Sandwich + Protein Yogurt',
            store: 'Aldi',
            prepNote: '3 min · grab-and-go',
            calories: 400,
            proteinG: 42,
            ingredients: [
              '100g Roast Turkey Slices (Fiambre de Peru Extra)',
              '2 slices Wholegrain Bread',
              '1 High-Protein Yogurt (15g protein)',
            ],
          },
        ],
      },
      {
        id: 'dinner',
        name: 'Dinner',
        targetHint: '~705 kcal · ~54g protein · Cook 2× for tomorrow lunch',
        options: [
          {
            id: 'dn-batch-chicken-rice',
            name: 'Garlic Herb Chicken & Rice (Cook Double!)',
            store: 'Continente',
            prepNote: '15 min · cook 400g chicken + rice cooker → save half for lunch',
            calories: 710,
            proteinG: 55,
            ingredients: [
              '200g raw Chicken Breast (cook 400g, box half for tomorrow)',
              '250g cooked Rice (Rice Cooker)',
              '150g Frozen Broccoli / Green Beans (microwave 4 min)',
              '1 tbsp Olive Oil (Azeite) + garlic & herbs',
            ],
          },
          {
            id: 'dn-salmon-potato',
            name: 'Baked Salmon, Potatoes & Salad Bag',
            store: 'Continente / Aldi',
            prepNote: '15 min · oven or air fryer · omega-3 boost',
            calories: 705,
            proteinG: 54,
            ingredients: [
              '180g raw Salmon Fillet (Salmão)',
              '280g Boiled/Roasted Potatoes',
              'Pre-Washed Salad Bag + Cherry Tomatoes + lemon',
              '100g Queijo Fresco Batido 0% (or half Protein Pudding) dessert',
            ],
          },
          {
            id: 'dn-hake-cod-soup',
            name: 'Hake / Cod Fillets, Rice & Creme de Legumes',
            store: 'Continente',
            prepNote: '15 min · light on digestion for Tue/Thu nights',
            calories: 700,
            proteinG: 54,
            ingredients: [
              '240g raw Hake or Cod Fillets (Lombos de Pescada / Bacalhau)',
              '250g cooked Rice (or 350g Potatoes)',
              '1 bowl Ready-Made Creme de Legumes + 1 tbsp Olive Oil',
            ],
          },
        ],
      },
    ],
    shoppingList: [
      { id: 'shop-c-chicken', store: 'Continente', item: 'Chicken Breast (Peito de Frango) — 1.5–2 kg for batching' },
      { id: 'shop-c-turkey', store: 'Continente', item: 'Turkey Breast (Peito de Peru) — 600g' },
      { id: 'shop-c-fish', store: 'Continente', item: 'Salmon & Hake/Cod Fillets (Salmão / Pescada) — 600g' },
      { id: 'shop-c-beef', store: 'Continente', item: 'Lean Minced Beef (Carne Picada Magra 5–7%) — 400g' },
      { id: 'shop-c-rice', store: 'Continente', item: 'Basmati / Carolino Rice — 1–2 kg (for rice cooker)' },
      { id: 'shop-c-potato', store: 'Continente', item: 'Potatoes (Batata) — 1.5 kg + Rolled Oats (Aveia)' },
      { id: 'shop-c-whites', store: 'Continente', item: 'Liquid Egg Whites (Claras de Ovo) — 1L carton' },
      { id: 'shop-c-veg', store: 'Continente', item: 'Frozen Steam-in-Bag Veggies (3–4 bags) + Ready Creme de Legumes (2–3)' },
      { id: 'shop-a-skyr', store: 'Aldi', item: 'Natural Skyr / Queijo Fresco Batido 0% — 2–3 tubs + Semi-Skimmed Milk' },
      { id: 'shop-a-pudding', store: 'Aldi', item: 'High-Protein Yogurts / Puddings — 2–3 pots (Whey covers the rest!)' },
      { id: 'shop-a-eggs', store: 'Aldi', item: 'Eggs (1 dozen) + Tuna in Water (4–6 cans)' },
      { id: 'shop-a-bread', store: 'Aldi', item: 'Wholegrain Bread, Tortilla Wraps & Rice/Corn Cakes (Tortitas)' },
      { id: 'shop-a-turkey-slices', store: 'Aldi', item: 'Fiambre de Peru Extra + Queijo Fresco Light' },
      { id: 'shop-a-produce', store: 'Aldi', item: 'Pre-Washed Salad Bags, Cherry Tomatoes, Bananas & Apples/Oranges' },
    ],
  };
}

/**
 * Returns the default personalized starter plan (4-day Upper/Lower Panatta split + Meal Plan).
 */
export function createStarterPlan() {
  return {
    updatedAt: toLocalDateKey(),
    coachNotes:
      'Lower-back-friendly Panatta 4-day Upper/Lower split (3–4x/wk, 60–75 min) + 4-meal plan (~2,300 kcal, 175g+ protein). Keep heavy legs off Friday before Saturday table tennis matches. Logging an imperfect day always beats quitting.',
    targets: {
      calories: 2300,
      proteinG: 175,
      steps: 8500,
      sleepHours: 7.5,
    },
    workouts: [
      {
        id: 'lower-a',
        name: 'Lower A (Quads & Glutes)',
        scheduleHint: 'Mon · 5-min hip/core warm-up first',
        exercises: [
          { id: 'panatta-leg-press', name: 'Panatta Leg Press', sets: 3, repRange: '8-10' },
          { id: 'seated-leg-curl', name: 'Seated Leg Curl (Panatta)', sets: 3, repRange: '10-12' },
          { id: 'split-squat', name: 'Dumbbell / Smith Split Squat', sets: 3, repRange: '8-10' },
          { id: 'leg-extension', name: 'Leg Extension (Panatta)', sets: 3, repRange: '12-15' },
          { id: 'standing-calf-raise', name: 'Standing Calf Raise Machine', sets: 3, repRange: '12-15' },
          { id: 'ab-crunch-deadbug', name: 'Ab Crunch Machine / Dead Bug', sets: 3, repRange: '10-12' },
        ],
      },
      {
        id: 'upper-a',
        name: 'Upper A (Strength Push/Pull)',
        scheduleHint: 'Tue · Pairs well before 21:00 Table Tennis',
        exercises: [
          { id: 'panatta-chest-press', name: 'Panatta Converging Chest Press', sets: 3, repRange: '8-10' },
          { id: 'panatta-chest-row', name: 'Panatta Chest-Supported Row', sets: 3, repRange: '8-10' },
          { id: 'incline-db-press', name: 'Incline Dumbbell Press', sets: 3, repRange: '10-12' },
          { id: 'lat-pulldown', name: 'Lat Pulldown (Neutral/Wide)', sets: 3, repRange: '10-12' },
          { id: 'lateral-raise', name: 'Machine / DB Lateral Raise', sets: 3, repRange: '12-15' },
          { id: 'cable-triceps-pushdown', name: 'Cable Triceps Pushdown', sets: 3, repRange: '10-12' },
        ],
      },
      {
        id: 'lower-b',
        name: 'Lower B (Posterior & Core)',
        scheduleHint: 'Thu or Sun · Spine-friendly posterior focus',
        exercises: [
          { id: 'panatta-hack-squat', name: 'Panatta Hack / Pendulum Squat', sets: 3, repRange: '8-10' },
          { id: 'lying-leg-curl', name: 'Lying Leg Curl (Panatta)', sets: 3, repRange: '10-12' },
          { id: 'hip-thrust-machine', name: 'Hip Thrust / Glute Machine', sets: 3, repRange: '10-12' },
          { id: 'hip-abduction', name: 'Hip Abduction Machine', sets: 3, repRange: '12-15' },
          { id: 'seated-calf-raise', name: 'Seated Calf Raise', sets: 3, repRange: '12-15' },
          { id: 'pallof-press', name: 'Cable Pallof Press (Anti-Rotation)', sets: 3, repRange: '10-12' },
        ],
      },
      {
        id: 'upper-b',
        name: 'Upper B (Back, Shoulders & Arms)',
        scheduleHint: 'Fri · Fresh legs for Saturday match',
        exercises: [
          { id: 'panatta-incline-press', name: 'Panatta Incline Chest Press', sets: 3, repRange: '10-12' },
          { id: 'panatta-high-row', name: 'Panatta High Row / Pulldown', sets: 3, repRange: '10-12' },
          { id: 'machine-shoulder-press', name: 'Seated Machine Shoulder Press', sets: 3, repRange: '8-10' },
          { id: 'cable-face-pull', name: 'Cable Face Pull (Shoulder Health)', sets: 3, repRange: '12-15' },
          { id: 'preacher-db-curl', name: 'Preacher / Incline DB Curl', sets: 3, repRange: '10-12' },
          { id: 'overhead-cable-ext', name: 'Overhead Cable Triceps Ext', sets: 3, repRange: '10-12' },
        ],
      },
    ],
    mealPlan: createStarterMealPlan(),
    supplements: createStarterSupplements(),
  };
}

/**
 * Returns a clean default V1 app state.
 */
export function createDefaultState() {
  return {
    schemaVersion: SCHEMA_VERSION,
    settings: {
      weightUnit: 'kg',
      defaultRestSeconds: 90,
      soundEnabled: true,
    },
    plan: createStarterPlan(),
    dailyLogs: {},
    workoutLogs: [],
    shoppingChecked: {},
  };
}

/**
 * Returns an empty daily log entry structure.
 */
export function createEmptyDailyLog() {
  return {
    weight: null,
    calories: null,
    proteinG: null,
    steps: null,
    sleepHours: null,
    tableTennis: 'none',
    energy: null,
    note: '',
    source: 'manual',
    loggedMeals: [],
    supplements: {},
  };
}

function isFinitePositive(value) {
  return typeof value === 'number' && Number.isFinite(value) && value > 0;
}

function isFiniteNonNegative(value) {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0;
}

/**
 * Validates an optional mealPlan object inside a Coach Plan.
 * @param {unknown} mealPlan
 * @returns {{ ok: boolean, errors: string[], normalized: object | null }}
 */
export function validateMealPlan(mealPlan) {
  const errors = [];
  if (!mealPlan || typeof mealPlan !== 'object' || Array.isArray(mealPlan)) {
    return { ok: false, errors: ['mealPlan must be an object.'], normalized: null };
  }
  if (!Array.isArray(mealPlan.slots) || mealPlan.slots.length === 0) {
    errors.push('mealPlan.slots must be a non-empty array.');
  } else {
    mealPlan.slots.forEach((slot, sIdx) => {
      if (!slot || typeof slot !== 'object') {
        errors.push(`mealPlan slot #${sIdx + 1} must be an object.`);
        return;
      }
      if (typeof slot.id !== 'string' || !slot.id.trim()) {
        errors.push(`mealPlan slot #${sIdx + 1} missing "id".`);
      }
      if (typeof slot.name !== 'string' || !slot.name.trim()) {
        errors.push(`mealPlan slot #${sIdx + 1} missing "name".`);
      }
      if (!Array.isArray(slot.options) || slot.options.length === 0) {
        errors.push(`mealPlan slot "${slot.name || sIdx + 1}" must have at least one meal option.`);
        return;
      }
      slot.options.forEach((opt, oIdx) => {
        if (!opt || typeof opt !== 'object') {
          errors.push(`Meal option #${oIdx + 1} in "${slot.name}" must be an object.`);
          return;
        }
        if (typeof opt.id !== 'string' || !opt.id.trim()) {
          errors.push(`Meal option #${oIdx + 1} in "${slot.name}" missing "id".`);
        }
        if (typeof opt.name !== 'string' || !opt.name.trim()) {
          errors.push(`Meal option #${oIdx + 1} in "${slot.name}" missing "name".`);
        }
        if (!isFinitePositive(opt.calories) || opt.calories > 3000) {
          errors.push(`Meal "${opt.name || oIdx + 1}" calories must be 1–3000.`);
        }
        if (!isFiniteNonNegative(opt.proteinG) || opt.proteinG > 200) {
          errors.push(`Meal "${opt.name || oIdx + 1}" proteinG must be 0–200.`);
        }
      });
    });
  }

  if (errors.length > 0) {
    return { ok: false, errors, normalized: null };
  }

  const shoppingList = Array.isArray(mealPlan.shoppingList)
    ? mealPlan.shoppingList
        .filter((x) => x && typeof x === 'object' && typeof x.item === 'string' && x.item.trim())
        .map((x, idx) => ({
          id: typeof x.id === 'string' && x.id.trim() ? x.id.trim() : `shop-${idx + 1}`,
          store: typeof x.store === 'string' && x.store.trim() ? x.store.trim() : 'Groceries',
          item: x.item.trim(),
        }))
    : [];

  return {
    ok: true,
    errors: [],
    normalized: {
      notes: typeof mealPlan.notes === 'string' ? mealPlan.notes.trim() : '',
      tableTennisTimingTip:
        typeof mealPlan.tableTennisTimingTip === 'string' ? mealPlan.tableTennisTimingTip.trim() : '',
      slots: mealPlan.slots.map((slot) => ({
        id: slot.id.trim(),
        name: slot.name.trim(),
        targetHint: typeof slot.targetHint === 'string' ? slot.targetHint.trim() : '',
        options: slot.options.map((opt) => ({
          id: opt.id.trim(),
          name: opt.name.trim(),
          store: typeof opt.store === 'string' ? opt.store.trim() : '',
          prepNote: typeof opt.prepNote === 'string' ? opt.prepNote.trim() : '',
          calories: Math.round(opt.calories),
          proteinG: Math.round(opt.proteinG),
          ingredients: Array.isArray(opt.ingredients)
            ? opt.ingredients.filter((i) => typeof i === 'string' && i.trim()).map((i) => i.trim())
            : [],
        })),
      })),
      shoppingList,
    },
  };
}

/**
 * Validates a Coach Plan JSON payload before importing.
 * @param {unknown} plan
 * @param {object} [fallbackMealPlan]
 * @returns {{ ok: boolean, errors: string[], normalized: object | null }}
 */
export function validatePlan(plan, fallbackMealPlan = null, fallbackSupplements = null) {
  const errors = [];
  if (!plan || typeof plan !== 'object' || Array.isArray(plan)) {
    return { ok: false, errors: ['Plan must be a JSON object.'], normalized: null };
  }

  const targets = plan.targets;
  if (!targets || typeof targets !== 'object') {
    errors.push('Missing "targets" object.');
  } else {
    if (!isFinitePositive(targets.calories) || targets.calories < 1000 || targets.calories > 6000) {
      errors.push('"targets.calories" must be a realistic number between 1000 and 6000.');
    }
    if (!isFinitePositive(targets.proteinG) || targets.proteinG < 50 || targets.proteinG > 400) {
      errors.push('"targets.proteinG" must be a realistic number between 50 and 400.');
    }
    if (!isFiniteNonNegative(targets.steps) || targets.steps > 50000) {
      errors.push('"targets.steps" must be a number between 0 and 50000.');
    }
    if (!isFinitePositive(targets.sleepHours) || targets.sleepHours < 4 || targets.sleepHours > 12) {
      errors.push('"targets.sleepHours" must be a number between 4 and 12.');
    }
  }

  if (!Array.isArray(plan.workouts) || plan.workouts.length === 0) {
    errors.push('"workouts" must be a non-empty array.');
  } else {
    plan.workouts.forEach((workout, wIdx) => {
      if (!workout || typeof workout !== 'object') {
        errors.push(`Workout #${wIdx + 1} must be an object.`);
        return;
      }
      if (typeof workout.id !== 'string' || !workout.id.trim()) {
        errors.push(`Workout #${wIdx + 1} is missing a non-empty string "id".`);
      }
      if (typeof workout.name !== 'string' || !workout.name.trim()) {
        errors.push(`Workout #${wIdx + 1} is missing a non-empty string "name".`);
      }
      if (!Array.isArray(workout.exercises) || workout.exercises.length === 0) {
        errors.push(`Workout "${workout.name || wIdx + 1}" must have at least one exercise.`);
        return;
      }
      workout.exercises.forEach((ex, eIdx) => {
        if (!ex || typeof ex !== 'object') {
          errors.push(`Exercise #${eIdx + 1} in "${workout.name}" must be an object.`);
          return;
        }
        if (typeof ex.id !== 'string' || !ex.id.trim()) {
          errors.push(`Exercise #${eIdx + 1} in "${workout.name}" is missing "id".`);
        }
        if (typeof ex.name !== 'string' || !ex.name.trim()) {
          errors.push(`Exercise #${eIdx + 1} in "${workout.name}" is missing "name".`);
        }
        if (!Number.isInteger(ex.sets) || ex.sets < 1 || ex.sets > 12) {
          errors.push(`Exercise "${ex.name || eIdx + 1}" sets must be an integer 1–12.`);
        }
        if (typeof ex.repRange !== 'string' || !ex.repRange.trim()) {
          errors.push(`Exercise "${ex.name || eIdx + 1}" must include a "repRange" string (e.g. "8-10").`);
        }
      });
    });
  }

  let normalizedMealPlan = fallbackMealPlan || createStarterMealPlan();
  const isLegacyUnmodifiedMealPlan =
    plan.supplements === undefined &&
    plan.mealPlan?.slots?.[0]?.options?.[0]?.id === 'bf-skyr-oats';

  if (isLegacyUnmodifiedMealPlan) {
    normalizedMealPlan = createStarterMealPlan();
  } else if (plan.mealPlan !== undefined && plan.mealPlan !== null) {
    const mpCheck = validateMealPlan(plan.mealPlan);
    if (!mpCheck.ok) {
      errors.push(...mpCheck.errors);
    } else {
      normalizedMealPlan = mpCheck.normalized;
    }
  }

  let normalizedSupplements = fallbackSupplements || createStarterSupplements();
  if (Array.isArray(plan.supplements)) {
    normalizedSupplements = plan.supplements
      .filter((s) => s && typeof s === 'object' && typeof s.id === 'string' && typeof s.name === 'string')
      .map((s) => ({
        id: s.id.trim(),
        name: s.name.trim(),
        timing: typeof s.timing === 'string' ? s.timing.trim() : '',
      }));
  }

  if (errors.length > 0) {
    return { ok: false, errors, normalized: null };
  }

  const normalized = {
    updatedAt:
      typeof plan.updatedAt === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(plan.updatedAt)
        ? plan.updatedAt
        : toLocalDateKey(),
    coachNotes: typeof plan.coachNotes === 'string' ? plan.coachNotes.trim() : '',
    targets: {
      calories: Math.round(targets.calories),
      proteinG: Math.round(targets.proteinG),
      steps: Math.round(targets.steps),
      sleepHours: Math.round(targets.sleepHours * 10) / 10,
    },
    workouts: plan.workouts.map((w) => ({
      id: w.id.trim(),
      name: w.name.trim(),
      scheduleHint: typeof w.scheduleHint === 'string' ? w.scheduleHint.trim() : '',
      exercises: w.exercises.map((ex) => ({
        id: ex.id.trim(),
        name: ex.name.trim(),
        sets: ex.sets,
        repRange: ex.repRange.trim(),
      })),
    })),
    mealPlan: normalizedMealPlan,
    supplements: normalizedSupplements,
  };

  return { ok: true, errors: [], normalized };
}

/**
 * Validates a full application state object (for storage load & full JSON restore).
 * Backwards-compatible with early V1 backups missing mealPlan or shoppingChecked.
 * @param {unknown} raw
 * @returns {{ ok: boolean, errors: string[], state: object | null }}
 */
export function validateAppState(raw) {
  const errors = [];
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ok: false, errors: ['Backup file must contain a JSON object.'], state: null };
  }

  if (raw.schemaVersion !== SCHEMA_VERSION) {
    errors.push(`Unsupported schemaVersion "${raw.schemaVersion}". Expected ${SCHEMA_VERSION}.`);
  }

  const planCheck = validatePlan(raw.plan);
  if (!planCheck.ok) {
    errors.push(...planCheck.errors.map((e) => `plan: ${e}`));
  }

  if (!raw.dailyLogs || typeof raw.dailyLogs !== 'object' || Array.isArray(raw.dailyLogs)) {
    errors.push('Missing or invalid "dailyLogs" object.');
  }

  if (!Array.isArray(raw.workoutLogs)) {
    errors.push('Missing or invalid "workoutLogs" array.');
  }

  if (errors.length > 0) {
    return { ok: false, errors, state: null };
  }

  const unit = raw.settings?.weightUnit === 'lbs' ? 'lbs' : 'kg';
  const restSec =
    typeof raw.settings?.defaultRestSeconds === 'number' &&
    raw.settings.defaultRestSeconds >= 30 &&
    raw.settings.defaultRestSeconds <= 300
      ? Math.round(raw.settings.defaultRestSeconds)
      : 90;
  const soundEnabled = raw.settings?.soundEnabled !== false;

  const cleanDailyLogs = {};
  for (const [dateKey, entry] of Object.entries(raw.dailyLogs)) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey) || !entry || typeof entry !== 'object') {
      continue;
    }
    const cleanLoggedMeals = Array.isArray(entry.loggedMeals)
      ? entry.loggedMeals.filter(
          (m) => m && typeof m === 'object' && typeof m.optionId === 'string' && typeof m.calories === 'number'
        )
      : [];

    const cleanSupps = {};
    if (entry.supplements && typeof entry.supplements === 'object' && !Array.isArray(entry.supplements)) {
      for (const [sk, sv] of Object.entries(entry.supplements)) {
        if (sv === true) cleanSupps[sk] = true;
      }
    }

    cleanDailyLogs[dateKey] = {
      weight: typeof entry.weight === 'number' && Number.isFinite(entry.weight) ? entry.weight : null,
      calories: typeof entry.calories === 'number' && Number.isFinite(entry.calories) ? entry.calories : null,
      proteinG: typeof entry.proteinG === 'number' && Number.isFinite(entry.proteinG) ? entry.proteinG : null,
      steps: typeof entry.steps === 'number' && Number.isFinite(entry.steps) ? entry.steps : null,
      sleepHours:
        typeof entry.sleepHours === 'number' && Number.isFinite(entry.sleepHours) ? entry.sleepHours : null,
      tableTennis: TABLE_TENNIS_OPTIONS.includes(entry.tableTennis) ? entry.tableTennis : 'none',
      energy:
        typeof entry.energy === 'number' && entry.energy >= 1 && entry.energy <= 5
          ? Math.round(entry.energy)
          : null,
      note: typeof entry.note === 'string' ? entry.note : '',
      source: typeof entry.source === 'string' && entry.source ? entry.source : 'manual',
      loggedMeals: cleanLoggedMeals,
      supplements: cleanSupps,
    };
  }

  const cleanShopping = {};
  if (raw.shoppingChecked && typeof raw.shoppingChecked === 'object' && !Array.isArray(raw.shoppingChecked)) {
    for (const [k, v] of Object.entries(raw.shoppingChecked)) {
      if (v === true) cleanShopping[k] = true;
    }
  }

  return {
    ok: true,
    errors: [],
    state: {
      schemaVersion: SCHEMA_VERSION,
      settings: {
        weightUnit: unit,
        defaultRestSeconds: restSec,
        soundEnabled,
      },
      plan: planCheck.normalized,
      dailyLogs: cleanDailyLogs,
      workoutLogs: raw.workoutLogs.filter((w) => w && typeof w === 'object' && typeof w.date === 'string'),
      shoppingChecked: cleanShopping,
    },
  };
}
