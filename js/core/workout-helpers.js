/**
 * Suggests the next workout in rotation based on the most recently logged workout.
 * @param {object} plan
 * @param {Array<object>} workoutLogs
 * @returns {string | null}
 */
export function suggestNextWorkoutId(plan, workoutLogs) {
  const workouts = plan?.workouts || [];
  if (workouts.length === 0) return null;
  if (!Array.isArray(workoutLogs) || workoutLogs.length === 0) {
    return workouts[0].id;
  }

  const sorted = [...workoutLogs].sort((a, b) => String(b.id || b.date).localeCompare(String(a.id || a.date)));
  const lastId = sorted[0]?.workoutId;
  const idx = workouts.findIndex((w) => w.id === lastId);
  if (idx === -1) return workouts[0].id;
  return workouts[(idx + 1) % workouts.length].id;
}

/**
 * Finds the most recent completed sets for a specific exerciseId.
 * @param {string} exerciseId
 * @param {Array<object>} workoutLogs
 * @returns {Array<{ weight: number|null, reps: number|null, done: boolean }> | null}
 */
export function findLastExerciseSets(exerciseId, workoutLogs) {
  if (!Array.isArray(workoutLogs) || workoutLogs.length === 0) return null;
  const sorted = [...workoutLogs].sort((a, b) => String(b.id || b.date).localeCompare(String(a.id || a.date)));

  for (const session of sorted) {
    const found = (session.exercises || []).find((ex) => ex.exerciseId === exerciseId);
    if (found && Array.isArray(found.sets) && found.sets.length > 0) {
      return found.sets;
    }
  }
  return null;
}

function parseDefaultReps(repRange) {
  const match = String(repRange || '').match(/\d+/);
  return match ? Number(match[0]) : 10;
}

/**
 * Builds an editable workout draft pre-filled with last session's weights/reps.
 * @param {object} workoutTemplate
 * @param {Array<object>} workoutLogs
 * @param {string} dateKey
 */
export function buildWorkoutDraft(workoutTemplate, workoutLogs, dateKey) {
  return {
    date: dateKey,
    workoutId: workoutTemplate.id,
    workoutName: workoutTemplate.name,
    scheduleHint: workoutTemplate.scheduleHint || '',
    exercises: workoutTemplate.exercises.map((ex) => {
      const prevSets = findLastExerciseSets(ex.id, workoutLogs);
      const fallbackReps = parseDefaultReps(ex.repRange);
      const sets = [];
      for (let i = 0; i < ex.sets; i += 1) {
        const prev = prevSets?.[i] || prevSets?.[prevSets.length - 1] || null;
        sets.push({
          weight: prev && typeof prev.weight === 'number' ? prev.weight : null,
          reps: prev && typeof prev.reps === 'number' ? prev.reps : fallbackReps,
          done: false,
        });
      }
      return {
        exerciseId: ex.id,
        name: ex.name,
        targetSets: ex.sets,
        repRange: ex.repRange,
        prevSummary: formatPreviousSummary(prevSets),
        sets,
        note: '',
      };
    }),
  };
}

/**
 * Summarizes previous session sets cleanly (e.g. "Last: 70×10, 70×9, 70×8").
 * @param {Array<object>|null} sets
 * @returns {string}
 */
export function formatPreviousSummary(sets) {
  if (!Array.isArray(sets) || sets.length === 0) return '';
  const completed = sets.filter((s) => s.done !== false && (s.weight !== null || s.reps !== null));
  if (completed.length === 0) return '';
  const parts = completed.slice(0, 4).map((s) => `${s.weight ?? '—'}×${s.reps ?? '—'}`);
  return `Last: ${parts.join(', ')}`;
}

/**
 * Computes set completion count and total working volume (weight * reps) for completed sets.
 * @param {Array<object>} exercises
 */
export function calculateWorkoutStats(exercises) {
  let completedSets = 0;
  let totalSets = 0;
  let totalVolume = 0;

  for (const ex of exercises || []) {
    for (const s of ex.sets || []) {
      totalSets += 1;
      if (s.done) {
        completedSets += 1;
        if (typeof s.weight === 'number' && typeof s.reps === 'number') {
          totalVolume += s.weight * s.reps;
        }
      }
    }
  }

  return {
    completedSets,
    totalSets,
    totalVolume: Math.round(totalVolume),
  };
}

/**
 * Steps weight cleanly without going below 0.
 * @param {number|null} current
 * @param {number} direction (+1 or -1)
 * @param {'kg'|'lbs'} unit
 */
export function stepWeight(current, direction, unit = 'kg') {
  const increment = unit === 'lbs' ? 5 : 2.5;
  const base = typeof current === 'number' && Number.isFinite(current) ? current : 0;
  const next = Math.max(0, base + direction * increment);
  return Math.round(next * 10) / 10;
}

/**
 * Converts an exercise display name into a stable kebab-case ID.
 * @param {string} name
 * @returns {string}
 */
export function slugifyExerciseId(name) {
  const slug = String(name || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return slug || `exercise-${Date.now()}`;
}

/**
 * Swaps an exercise inside an active workout draft, pre-filling last logged weights if available.
 * @param {object} draft
 * @param {number} exerciseIndex
 * @param {string} newName
 * @param {Array<object>} workoutLogs
 */
export function swapExerciseInDraft(draft, exerciseIndex, newName, workoutLogs = []) {
  const trimmed = String(newName || '').trim();
  if (!trimmed || !draft?.exercises?.[exerciseIndex]) return false;

  const existing = draft.exercises[exerciseIndex];
  const newId = slugifyExerciseId(trimmed);
  const prevSets = findLastExerciseSets(newId, workoutLogs);
  const setCount = existing.sets.length || existing.targetSets || 3;
  const fallbackReps = parseDefaultReps(existing.repRange);

  const nextSets = [];
  for (let i = 0; i < setCount; i += 1) {
    const prev = prevSets?.[i] || prevSets?.[prevSets.length - 1] || null;
    nextSets.push({
      weight: prev && typeof prev.weight === 'number' ? prev.weight : null,
      reps: prev && typeof prev.reps === 'number' ? prev.reps : fallbackReps,
      done: false,
    });
  }

  draft.exercises[exerciseIndex] = {
    ...existing,
    exerciseId: newId,
    name: trimmed,
    prevSummary: formatPreviousSummary(prevSets),
    sets: nextSets,
    note: '',
  };
  return true;
}

/**
 * Adds a custom exercise to the current workout draft, pre-filling previous weights if logged before.
 * @param {object} draft
 * @param {string} name
 * @param {number} setsCount
 * @param {string} repRange
 * @param {Array<object>} workoutLogs
 */
export function addExerciseToDraft(draft, name, setsCount = 3, repRange = '8-12', workoutLogs = []) {
  const trimmed = String(name || '').trim();
  if (!trimmed || !Array.isArray(draft?.exercises)) return false;

  const count = Math.min(10, Math.max(1, Number.parseInt(setsCount, 10) || 3));
  const cleanRange = String(repRange || '8-12').trim() || '8-12';
  const id = slugifyExerciseId(trimmed);
  const prevSets = findLastExerciseSets(id, workoutLogs);
  const fallbackReps = parseDefaultReps(cleanRange);

  const sets = [];
  for (let i = 0; i < count; i += 1) {
    const prev = prevSets?.[i] || prevSets?.[prevSets.length - 1] || null;
    sets.push({
      weight: prev && typeof prev.weight === 'number' ? prev.weight : null,
      reps: prev && typeof prev.reps === 'number' ? prev.reps : fallbackReps,
      done: false,
    });
  }

  draft.exercises.push({
    exerciseId: id,
    name: trimmed,
    targetSets: count,
    repRange: cleanRange,
    prevSummary: formatPreviousSummary(prevSets),
    sets,
    note: '',
  });
  return true;
}

/**
 * Removes an exercise from the active draft (keeps at least 1 exercise).
 * @param {object} draft
 * @param {number} exerciseIndex
 */
export function removeExerciseFromDraft(draft, exerciseIndex) {
  if (!Array.isArray(draft?.exercises) || draft.exercises.length <= 1) return false;
  if (exerciseIndex < 0 || exerciseIndex >= draft.exercises.length) return false;
  draft.exercises.splice(exerciseIndex, 1);
  return true;
}
