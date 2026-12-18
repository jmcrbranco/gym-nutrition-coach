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
