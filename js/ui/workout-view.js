import { toLocalDateKey } from '../core/schema.js';
import {
  buildWorkoutDraft,
  calculateWorkoutStats,
  stepWeight,
  suggestNextWorkoutId,
} from '../core/workout-helpers.js';

let restInterval = null;
let restRemaining = 0;
let restRunning = false;

function formatClock(sec) {
  const mins = Math.floor(sec / 60);
  const rem = sec % 60;
  return `${mins}:${String(rem).padStart(2, '0')}`;
}

function parseNullableNumber(val) {
  const cleaned = String(val ?? '').trim().replace(',', '.');
  if (!cleaned) return null;
  const num = Number(cleaned);
  return Number.isFinite(num) && num >= 0 ? num : null;
}

export function renderWorkoutView(container, { ctx, persist, rerender }) {
  const { state } = ctx;
  const unit = state.settings.weightUnit;
  const workouts = state.plan.workouts || [];
  const suggestedId = suggestNextWorkoutId(state.plan, state.workoutLogs);

  if (workouts.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'empty-state';
    empty.textContent = 'No workouts in your active plan yet. Import a plan in the Coach tab.';
    container.appendChild(empty);
    return;
  }

  // Ensure an active draft exists
  if (
    !ctx.activeWorkoutDraft ||
    !workouts.some((w) => w.id === ctx.activeWorkoutDraft.workoutId)
  ) {
    const template = workouts.find((w) => w.id === suggestedId) || workouts[0];
    ctx.activeWorkoutDraft = buildWorkoutDraft(template, state.workoutLogs, toLocalDateKey());
  }

  const draft = ctx.activeWorkoutDraft;

  // 1. Split Picker
  const pickerCard = document.createElement('section');
  pickerCard.className = 'card';
  const pickerHead = document.createElement('div');
  pickerHead.className = 'card-header';
  const pickerTitle = document.createElement('h2');
  pickerTitle.className = 'card-title';
  pickerTitle.textContent = 'Select Workout';
  const pickerSub = document.createElement('span');
  pickerSub.className = 'card-subtitle';
  pickerSub.textContent = '4-Day Upper / Lower Split';
  pickerHead.append(pickerTitle, pickerSub);

  const pickerGrid = document.createElement('div');
  pickerGrid.className = 'workout-picker';

  workouts.forEach((w) => {
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = 'workout-chip';
    chip.setAttribute('aria-pressed', String(draft.workoutId === w.id));

    const nameEl = document.createElement('strong');
    nameEl.textContent = w.name.split(' (')[0];
    const hintEl = document.createElement('span');
    hintEl.textContent = w.id === suggestedId ? 'Suggested next' : `${w.exercises.length} exercises`;

    chip.append(nameEl, hintEl);
    chip.addEventListener('click', () => {
      if (draft.workoutId === w.id) return;
      ctx.activeWorkoutDraft = buildWorkoutDraft(w, state.workoutLogs, toLocalDateKey());
      rerender();
    });
    pickerGrid.appendChild(chip);
  });

  pickerCard.append(pickerHead, pickerGrid);

  if (draft.scheduleHint) {
    const hintNote = document.createElement('p');
    hintNote.className = 'card-subtitle';
    hintNote.textContent = draft.scheduleHint;
    pickerCard.appendChild(hintNote);
  }
  container.appendChild(pickerCard);

  // 2. Rest Timer Bar
  const restBar = document.createElement('section');
  restBar.className = 'rest-bar';
  restBar.setAttribute('aria-label', 'Rest timer');

  const clockEl = document.createElement('span');
  clockEl.className = 'rest-clock tabular';

  const startRest = (seconds) => {
    if (restInterval) clearInterval(restInterval);
    restRemaining = seconds;
    restRunning = true;
    clockEl.textContent = formatClock(restRemaining);
    restInterval = setInterval(() => {
      restRemaining = Math.max(0, restRemaining - 1);
      clockEl.textContent = restRemaining === 0 ? 'GO!' : formatClock(restRemaining);
      if (restRemaining === 0) {
        clearInterval(restInterval);
        restInterval = null;
        restRunning = false;
      }
    }, 1000);
  };

  clockEl.textContent = restRunning
    ? formatClock(restRemaining)
    : formatClock(state.settings.defaultRestSeconds || 90);

  const presetWrap = document.createElement('div');
  presetWrap.className = 'rest-presets';
  [60, 90, 120, 180].forEach((sec) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'btn btn-secondary btn-sm tabular';
    btn.textContent = `${sec}s`;
    btn.addEventListener('click', () => startRest(sec));
    presetWrap.appendChild(btn);
  });

  const stopBtn = document.createElement('button');
  stopBtn.type = 'button';
  stopBtn.className = 'btn btn-ghost btn-sm';
  stopBtn.textContent = 'Reset';
  stopBtn.addEventListener('click', () => {
    if (restInterval) clearInterval(restInterval);
    restInterval = null;
    restRunning = false;
    restRemaining = state.settings.defaultRestSeconds || 90;
    clockEl.textContent = formatClock(restRemaining);
  });
  presetWrap.appendChild(stopBtn);

  restBar.append(clockEl, presetWrap);
  container.appendChild(restBar);

  // 3. Exercise Cards
  const footerSummaryEl = document.createElement('p');
  footerSummaryEl.className = 'card-subtitle tabular';

  function refreshFooterSummary() {
    const stats = calculateWorkoutStats(draft.exercises);
    footerSummaryEl.textContent = `${stats.completedSets} / ${stats.totalSets} sets checked · Volume: ${stats.totalVolume.toLocaleString()} ${unit}`;
  }

  draft.exercises.forEach((ex, exIdx) => {
    const card = document.createElement('section');
    card.className = 'exercise-card';

    const head = document.createElement('div');
    head.className = 'exercise-head';

    const titleWrap = document.createElement('div');
    const title = document.createElement('h3');
    title.textContent = ex.name;
    titleWrap.appendChild(title);

    if (ex.prevSummary) {
      const prevEl = document.createElement('span');
      prevEl.className = 'card-subtitle tabular';
      prevEl.textContent = ex.prevSummary;
      titleWrap.appendChild(prevEl);
    }

    const targetEl = document.createElement('span');
    targetEl.className = 'exercise-target tabular';
    targetEl.textContent = `${ex.targetSets} × ${ex.repRange}`;
    head.append(titleWrap, targetEl);
    card.appendChild(head);

    // Column Header
    const colHead = document.createElement('div');
    colHead.className = 'set-row';
    colHead.style.borderTop = 'none';
    colHead.style.padding = '0';
    ['#', `Weight (${unit})`, 'Reps', 'Done'].forEach((lbl) => {
      const sp = document.createElement('span');
      sp.className = 'set-num';
      sp.textContent = lbl;
      colHead.appendChild(sp);
    });
    card.appendChild(colHead);

    ex.sets.forEach((setObj, sIdx) => {
      const row = document.createElement('div');
      row.className = `set-row ${setObj.done ? 'is-done' : ''}`.trim();

      const numEl = document.createElement('span');
      numEl.className = 'set-num tabular';
      numEl.textContent = String(sIdx + 1);

      // Weight Stepper
      const weightStep = document.createElement('div');
      weightStep.className = 'stepper';
      const wMinus = document.createElement('button');
      wMinus.type = 'button';
      wMinus.setAttribute('aria-label', `Decrease weight for ${ex.name} set ${sIdx + 1}`);
      wMinus.textContent = '−';

      const wInput = document.createElement('input');
      wInput.type = 'text';
      wInput.inputMode = 'decimal';
      wInput.className = 'tabular';
      wInput.setAttribute('aria-label', `${ex.name} set ${sIdx + 1} weight in ${unit}`);
      wInput.placeholder = unit;
      wInput.value = setObj.weight !== null ? String(setObj.weight) : '';

      const wPlus = document.createElement('button');
      wPlus.type = 'button';
      wPlus.setAttribute('aria-label', `Increase weight for ${ex.name} set ${sIdx + 1}`);
      wPlus.textContent = '+';

      wMinus.addEventListener('click', () => {
        setObj.weight = stepWeight(setObj.weight, -1, unit);
        wInput.value = String(setObj.weight);
        refreshFooterSummary();
      });
      wPlus.addEventListener('click', () => {
        setObj.weight = stepWeight(setObj.weight, 1, unit);
        wInput.value = String(setObj.weight);
        refreshFooterSummary();
      });
      wInput.addEventListener('input', () => {
        setObj.weight = parseNullableNumber(wInput.value);
        refreshFooterSummary();
      });
      weightStep.append(wMinus, wInput, wPlus);

      // Reps Stepper
      const repsStep = document.createElement('div');
      repsStep.className = 'stepper';
      const rMinus = document.createElement('button');
      rMinus.type = 'button';
      rMinus.setAttribute('aria-label', `Decrease reps for ${ex.name} set ${sIdx + 1}`);
      rMinus.textContent = '−';

      const rInput = document.createElement('input');
      rInput.type = 'text';
      rInput.inputMode = 'numeric';
      rInput.className = 'tabular';
      rInput.setAttribute('aria-label', `${ex.name} set ${sIdx + 1} reps`);
      rInput.placeholder = 'reps';
      rInput.value = setObj.reps !== null ? String(setObj.reps) : '';

      const rPlus = document.createElement('button');
      rPlus.type = 'button';
      rPlus.setAttribute('aria-label', `Increase reps for ${ex.name} set ${sIdx + 1}`);
      rPlus.textContent = '+';

      rMinus.addEventListener('click', () => {
        const cur = typeof setObj.reps === 'number' ? setObj.reps : 10;
        setObj.reps = Math.max(0, cur - 1);
        rInput.value = String(setObj.reps);
        refreshFooterSummary();
      });
      rPlus.addEventListener('click', () => {
        const cur = typeof setObj.reps === 'number' ? setObj.reps : 9;
        setObj.reps = cur + 1;
        rInput.value = String(setObj.reps);
        refreshFooterSummary();
      });
      rInput.addEventListener('input', () => {
        setObj.reps = parseNullableNumber(rInput.value);
        refreshFooterSummary();
      });
      repsStep.append(rMinus, rInput, rPlus);

      // Check Button
      const checkBtn = document.createElement('button');
      checkBtn.type = 'button';
      checkBtn.className = 'set-check';
      checkBtn.setAttribute('aria-pressed', String(Boolean(setObj.done)));
      checkBtn.setAttribute('aria-label', `Mark ${ex.name} set ${sIdx + 1} complete`);
      checkBtn.textContent = '✓';
      checkBtn.addEventListener('click', () => {
        setObj.done = !setObj.done;
        checkBtn.setAttribute('aria-pressed', String(setObj.done));
        row.classList.toggle('is-done', setObj.done);
        if (setObj.done) {
          startRest(state.settings.defaultRestSeconds || 90);
        }
        refreshFooterSummary();
      });

      row.append(numEl, weightStep, repsStep, checkBtn);
      card.appendChild(row);
    });

    // Add/Remove Set + Exercise Note
    const exActions = document.createElement('div');
    exActions.className = 'row-actions';

    const addSetBtn = document.createElement('button');
    addSetBtn.type = 'button';
    addSetBtn.className = 'btn btn-ghost btn-sm';
    addSetBtn.textContent = '+ Set';
    addSetBtn.addEventListener('click', () => {
      const last = ex.sets[ex.sets.length - 1] || { weight: null, reps: 10 };
      ex.sets.push({ weight: last.weight, reps: last.reps, done: false });
      rerender();
    });

    exActions.appendChild(addSetBtn);

    if (ex.sets.length > 1) {
      const rmSetBtn = document.createElement('button');
      rmSetBtn.type = 'button';
      rmSetBtn.className = 'btn btn-ghost btn-sm';
      rmSetBtn.textContent = '− Set';
      rmSetBtn.addEventListener('click', () => {
        ex.sets.pop();
        rerender();
      });
      exActions.appendChild(rmSetBtn);
    }

    const noteInput = document.createElement('input');
    noteInput.type = 'text';
    noteInput.className = 'input';
    noteInput.style.minHeight = '38px';
    noteInput.style.fontSize = '0.85rem';
    noteInput.setAttribute('aria-label', `Notes for ${ex.name}`);
    noteInput.placeholder = 'Optional note (e.g. smooth reps, bump +2.5kg next week)';
    noteInput.value = ex.note || '';
    noteInput.addEventListener('input', () => {
      draft.exercises[exIdx].note = noteInput.value;
    });

    card.append(exActions, noteInput);
    container.appendChild(card);
  });

  // 4. Finish & Save Card
  const finishCard = document.createElement('section');
  finishCard.className = 'card';
  refreshFooterSummary();

  const feedbackEl = document.createElement('div');

  const saveBtn = document.createElement('button');
  saveBtn.type = 'button';
  saveBtn.className = 'btn btn-primary btn-block';
  saveBtn.textContent = `Finish & Save ${draft.workoutName.split(' (')[0]}`;
  saveBtn.addEventListener('click', () => {
    const stats = calculateWorkoutStats(draft.exercises);
    if (stats.completedSets === 0) {
      feedbackEl.className = 'notice is-warn';
      feedbackEl.textContent = 'Tap ✓ on at least one completed set before saving your workout.';
      return;
    }

    const record = {
      id: new Date().toISOString(),
      date: toLocalDateKey(),
      workoutId: draft.workoutId,
      workoutName: draft.workoutName,
      exercises: draft.exercises.map((ex) => ({
        exerciseId: ex.exerciseId,
        name: ex.name,
        sets: ex.sets
          .filter((s) => s.done)
          .map((s) => ({
            weight: s.weight,
            reps: s.reps,
            done: true,
          })),
        note: (ex.note || '').trim(),
      })).filter((ex) => ex.sets.length > 0),
    };

    state.workoutLogs.unshift(record);
    persist('Workout saved!');

    const nextId = suggestNextWorkoutId(state.plan, state.workoutLogs);
    const nextTemplate = workouts.find((w) => w.id === nextId) || workouts[0];
    ctx.activeWorkoutDraft = buildWorkoutDraft(nextTemplate, state.workoutLogs, toLocalDateKey());
    rerender();
  });

  finishCard.append(footerSummaryEl, feedbackEl, saveBtn);
  container.appendChild(finishCard);

  // 5. Recent Workout History
  const histCard = document.createElement('section');
  histCard.className = 'card';
  const histTitle = document.createElement('h2');
  histTitle.className = 'card-title';
  histTitle.textContent = 'Recent Workouts';
  histCard.appendChild(histTitle);

  if (state.workoutLogs.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'empty-state';
    empty.textContent = 'No completed workouts yet. Check off your sets above and tap Finish to log your first session!';
    histCard.appendChild(empty);
  } else {
    const list = document.createElement('div');
    list.className = 'history-list';
    state.workoutLogs.slice(0, 6).forEach((w) => {
      const stats = calculateWorkoutStats(w.exercises);
      const item = document.createElement('div');
      item.className = 'history-item';

      const info = document.createElement('div');
      const strong = document.createElement('strong');
      strong.textContent = `${w.date} · ${w.workoutName.split(' (')[0]}`;
      const sub = document.createElement('div');
      sub.className = 'card-subtitle tabular';
      sub.textContent = `${stats.completedSets} sets · ${stats.totalVolume.toLocaleString()} ${unit} vol`;
      info.append(strong, sub);

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'btn btn-ghost btn-sm';
      delBtn.setAttribute('aria-label', `Delete workout from ${w.date}`);
      delBtn.textContent = 'Delete';
      delBtn.addEventListener('click', () => {
        state.workoutLogs = state.workoutLogs.filter((entry) => entry.id !== w.id);
        persist('Workout removed');
        rerender();
      });

      item.append(info, delBtn);
      list.appendChild(item);
    });
    histCard.appendChild(list);
  }

  container.appendChild(histCard);
}
