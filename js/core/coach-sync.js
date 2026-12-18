import { computeWeeklyComparison } from './analytics.js';
import { toLocalDateKey, validatePlan } from './schema.js';

function fmt(val, suffix = '') {
  return val !== null && val !== undefined ? `${val}${suffix}` : 'n/a';
}

function fmtDelta(cur, prev, suffix = '') {
  if (cur === null || prev === null) return '';
  const diff = Math.round((cur - prev) * 10) / 10;
  const sign = diff > 0 ? '+' : '';
  return ` (${sign}${diff}${suffix})`;
}

/**
 * Generates a compact, low-token Markdown weekly check-in report for Antigravity.
 * @param {object} state
 * @param {{ endDateKey?: string, subjectiveNote?: string }} [options]
 * @returns {string}
 */
export function buildWeeklyCheckInReport(state, options = {}) {
  const endDateKey = options.endDateKey || toLocalDateKey();
  const unit = state.settings?.weightUnit || 'kg';
  const targets = state.plan.targets;
  const { current, previous } = computeWeeklyComparison(state, endDateKey);

  const lines = [
    `# Weekly Coaching Check-In (${current.startDate} to ${current.endDate})`,
    `Units: ${unit} | Targets: ${targets.calories} kcal, ${targets.proteinG}g protein, ${targets.steps} steps, ${targets.sleepHours}h sleep`,
    '',
    '## 7-Day Averages (vs. Prev 7d)',
    `- Days logged: ${current.loggedDays}/7 (prev: ${previous.loggedDays}/7)`,
    `- Morning Weight: ${fmt(current.avgWeight, ` ${unit}`)}${fmtDelta(current.avgWeight, previous.avgWeight, ` ${unit}`)}`,
    `- Calories: ${fmt(current.avgCalories, ' kcal')}${fmtDelta(current.avgCalories, previous.avgCalories)}`,
    `- Protein: ${fmt(current.avgProteinG, 'g')}${fmtDelta(current.avgProteinG, previous.avgProteinG, 'g')}`,
    `- Steps: ${fmt(current.avgSteps)}${fmtDelta(current.avgSteps, previous.avgSteps)}`,
    `- Sleep: ${fmt(current.avgSleepHours, 'h')}${fmtDelta(current.avgSleepHours, previous.avgSleepHours, 'h')}`,
    `- Energy (1-5): ${fmt(current.avgEnergy)} | Table Tennis: ${current.ttPractices} practice, ${current.ttMatches} match`,
    ...(Object.keys(current.supplementCounts || {}).length > 0
      ? [
          `- Supplements (7d): ${Object.entries(current.supplementCounts)
            .map(([name, cnt]) => `${name} ${cnt}/7`)
            .join(', ')}`,
        ]
      : []),
    '',
    `## Gym Sessions Completed (${current.workouts.length})`,
  ];

  if (current.workouts.length === 0) {
    lines.push('- None logged this week.');
  } else {
    current.workouts.forEach((w) => {
      lines.push(`### ${w.date} — ${w.workoutName}`);
      (w.exercises || []).forEach((ex) => {
        const setStr = (ex.sets || [])
          .map((s) => `${s.weight ?? '?'}x${s.reps ?? '?'}`)
          .join(', ');
        const noteStr = ex.note ? ` [${ex.note}]` : '';
        lines.push(`- ${ex.name}: ${setStr}${noteStr}`);
      });
    });
  }

  // Include notable daily notes from the week
  const weekNotes = [];
  const start = current.startDate;
  const end = current.endDate;
  for (const [date, entry] of Object.entries(state.dailyLogs || {}).sort()) {
    if (date >= start && date <= end && entry.note && entry.note.trim()) {
      weekNotes.push(`- ${date}: ${entry.note.trim()}`);
    }
  }
  if (weekNotes.length > 0) {
    lines.push('', '## Daily Notes', ...weekNotes);
  }

  if (options.subjectiveNote && options.subjectiveNote.trim()) {
    lines.push('', '## Weekly Check-In Note', options.subjectiveNote.trim());
  }

  lines.push(
    '',
    '---',
    'Coach request: Review my week using docs/profile.md (remember: fight all-or-nothing mindset, protect lower back, respect Tue/Thu 21:00-23:00 table tennis & Sat matches, Aldi/Continente shortcuts). Give concise feedback + an updated `plan` JSON block I can paste into Coach Sync.'
  );

  return lines.join('\n');
}

/**
 * Extracts raw JSON from plain text or a ```json ... ``` fenced block.
 * @param {string} rawText
 * @returns {string}
 */
export function extractJsonBlock(rawText) {
  const trimmed = String(rawText || '').trim();
  const fenceMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  return fenceMatch ? fenceMatch[1].trim() : trimmed;
}

/**
 * Parses, validates, and diffs a pasted Coach Plan JSON against currentPlan.
 * @param {string} rawText
 * @param {object} currentPlan
 * @returns {{ ok: boolean, errors: string[], normalized: object | null, diffs: string[] }}
 */
export function parseAndDiffPlanImport(rawText, currentPlan) {
  const jsonText = extractJsonBlock(rawText);
  if (!jsonText) {
    return { ok: false, errors: ['Paste a Coach Plan JSON block first.'], normalized: null, diffs: [] };
  }

  let parsed;
  try {
    parsed = JSON.parse(jsonText);
  } catch (err) {
    return { ok: false, errors: [`Could not parse JSON: ${err.message}`], normalized: null, diffs: [] };
  }

  // Allow either bare plan object or { "plan": { ... } } wrapper
  const candidate = parsed && typeof parsed === 'object' && parsed.plan && !parsed.targets ? parsed.plan : parsed;
  const check = validatePlan(candidate, currentPlan?.mealPlan || null, currentPlan?.supplements || null);
  if (!check.ok) {
    return { ok: false, errors: check.errors, normalized: null, diffs: [] };
  }

  const next = check.normalized;
  const diffs = [];

  const curT = currentPlan?.targets || {};
  const nextT = next.targets;
  if (curT.calories !== nextT.calories) {
    diffs.push(`Calories target: ${curT.calories ?? '—'} → ${nextT.calories} kcal`);
  }
  if (curT.proteinG !== nextT.proteinG) {
    diffs.push(`Protein target: ${curT.proteinG ?? '—'} → ${nextT.proteinG} g`);
  }
  if (curT.steps !== nextT.steps) {
    diffs.push(`Steps target: ${curT.steps ?? '—'} → ${nextT.steps}`);
  }
  if (curT.sleepHours !== nextT.sleepHours) {
    diffs.push(`Sleep target: ${curT.sleepHours ?? '—'} → ${nextT.sleepHours} h`);
  }
  if ((currentPlan?.coachNotes || '') !== next.coachNotes) {
    diffs.push(`Coach notes updated`);
  }

  const oldNames = (currentPlan?.workouts || []).map((w) => `${w.name} (${w.exercises.length} ex)`).join(', ');
  const newNames = next.workouts.map((w) => `${w.name} (${w.exercises.length} ex)`).join(', ');
  if (oldNames !== newNames) {
    diffs.push(`Workouts: ${next.workouts.length} sessions (${next.workouts.map((w) => w.name.split(' (')[0]).join(', ')})`);
  }

  if (candidate.mealPlan && JSON.stringify(currentPlan?.mealPlan || null) !== JSON.stringify(next.mealPlan)) {
    diffs.push(`Meal plan updated (${next.mealPlan.slots.length} daily slots, ${next.mealPlan.shoppingList.length} shopping items)`);
  }

  if (diffs.length === 0) {
    diffs.push('Targets and workouts match your current plan (coach notes / metadata refreshed).');
  }

  return { ok: true, errors: [], normalized: next, diffs };
}

/**
 * Applies a validated plan non-destructively — historical dailyLogs & workoutLogs stay untouched.
 * @param {object} state
 * @param {object} normalizedPlan
 */
export function applyImportedPlan(state, normalizedPlan) {
  return {
    ...state,
    plan: normalizedPlan,
  };
}
