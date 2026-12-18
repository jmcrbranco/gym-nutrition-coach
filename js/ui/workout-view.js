import { toLocalDateKey } from '../core/schema.js';
import { clearWorkoutDraft, saveWorkoutDraft } from '../core/storage.js';
import {
  addExerciseToDraft,
  buildWorkoutDraft,
  calculateWorkoutStats,
  removeExerciseFromDraft,
  stepWeight,
  suggestNextWorkoutId,
  swapExerciseInDraft,
} from '../core/workout-helpers.js';

let restInterval = null;
let restEndTime = 0;
let restRunning = false;
let audioCtx = null;
let swapOpenIndex = null;
let addExerciseOpen = false;

const QUICK_SWAP_IDEAS = [
  'Dumbbell Bench Press',
  'Cable Chest Fly',
  'Seated Cable Row',
  'Dumbbell Shoulder Press',
  'Goblet Squat',
  'Leg Press Machine',
  'Romanian DB Deadlift (Light)',
  'Hammer Curl',
];

function formatClock(sec) {
  const safe = Math.max(0, Math.ceil(sec));
  const mins = Math.floor(safe / 60);
  const rem = safe % 60;
  return `${mins}:${String(rem).padStart(2, '0')}`;
}

function parseNullableNumber(val) {
  const cleaned = String(val ?? '').trim().replace(',', '.');
  if (!cleaned) return null;
  const num = Number(cleaned);
  return Number.isFinite(num) && num >= 0 ? num : null;
}

function unlockAudio() {
  try {
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return;
    if (!audioCtx) audioCtx = new AudioCtor();
    if (audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
  } catch {
    // Audio optional
  }
}

function triggerRestDoneAlert(soundEnabled) {
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try {
      navigator.vibrate([180, 80, 180]);
    } catch {
      // Vibration optional
    }
  }
  if (!soundEnabled) return;
  try {
    unlockAudio();
    if (!audioCtx) return;
    const now = audioCtx.currentTime;
    const notes = [880, 1174.66]; // Crisp two-tone A5 -> D6 chime
    notes.forEach((freq, idx) => {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.16);
      gain.gain.setValueAtTime(0.001, now + idx * 0.16);
      gain.gain.exponentialRampToValueAtTime(0.16, now + idx * 0.16 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.16 + 0.22);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now + idx * 0.16);
      osc.stop(now + idx * 0.16 + 0.24);
    });
  } catch {
    // Audio optional
  }
}

export function renderWorkoutView(container, { ctx, persist, rerender, flashStatus }) {
  const { state } = ctx;
  const unit = state.settings.weightUnit;
  const soundEnabled = state.settings.soundEnabled !== false;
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
    !Array.isArray(ctx.activeWorkoutDraft.exercises) ||
    ctx.activeWorkoutDraft.exercises.length === 0
  ) {
    const template = workouts.find((w) => w.id === suggestedId) || workouts[0];
    ctx.activeWorkoutDraft = buildWorkoutDraft(template, state.workoutLogs, toLocalDateKey());
    saveWorkoutDraft(ctx.activeWorkoutDraft);
  }

  const draft = ctx.activeWorkoutDraft;
  const persistDraft = (msg = 'Draft saved') => {
    saveWorkoutDraft(draft);
    if (flashStatus) flashStatus(msg);
  };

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
      const stats = calculateWorkoutStats(draft.exercises);
      if (
        stats.completedSets > 0 &&
        !window.confirm(`Switch to ${w.name.split(' (')[0]}? Your ${stats.completedSets} checked set(s) in this unsaved draft will be replaced.`)
      ) {
        return;
      }
      swapOpenIndex = null;
      addExerciseOpen = false;
      ctx.activeWorkoutDraft = buildWorkoutDraft(w, state.workoutLogs, toLocalDateKey());
      saveWorkoutDraft(ctx.activeWorkoutDraft);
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

  // 2. Wall-Clock Rest Timer Bar + Sound/Vibration Toggle
  const restBar = document.createElement('section');
  restBar.className = 'rest-bar';
  restBar.setAttribute('aria-label', 'Rest timer');

  const clockEl = document.createElement('span');
  clockEl.className = 'rest-clock tabular';

  const updateClockDisplay = () => {
    if (!restRunning) {
      clockEl.textContent = formatClock(state.settings.defaultRestSeconds || 90);
      return;
    }
    const remainingSec = Math.ceil((restEndTime - Date.now()) / 1000);
    if (remainingSec <= 0) {
      clearInterval(restInterval);
      restInterval = null;
      restRunning = false;
      clockEl.textContent = 'GO!';
      triggerRestDoneAlert(state.settings.soundEnabled !== false);
    } else {
      clockEl.textContent = formatClock(remainingSec);
    }
  };

  const startRest = (seconds) => {
    unlockAudio();
    if (restInterval) clearInterval(restInterval);
    restEndTime = Date.now() + seconds * 1000;
    restRunning = true;
    updateClockDisplay();
    restInterval = setInterval(updateClockDisplay, 500);
  };

  if (restRunning) {
    if (restInterval) clearInterval(restInterval);
    updateClockDisplay();
    if (restRunning) {
      restInterval = setInterval(updateClockDisplay, 500);
    }
  } else {
    clockEl.textContent = formatClock(state.settings.defaultRestSeconds || 90);
  }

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

  const soundBtn = document.createElement('button');
  soundBtn.type = 'button';
  soundBtn.className = `btn btn-sm ${soundEnabled ? 'btn-secondary' : 'btn-ghost'}`;
  soundBtn.setAttribute('aria-pressed', String(soundEnabled));
  soundBtn.setAttribute('aria-label', soundEnabled ? 'Mute rest timer chime' : 'Enable rest timer chime');
  soundBtn.textContent = soundEnabled ? '🔔' : '🔇';
  soundBtn.addEventListener('click', () => {
    state.settings.soundEnabled = !(state.settings.soundEnabled !== false);
    if (state.settings.soundEnabled) unlockAudio();
    persist(state.settings.soundEnabled ? 'Timer chime on' : 'Timer muted');
    rerender();
  });
  presetWrap.appendChild(soundBtn);

  const stopBtn = document.createElement('button');
  stopBtn.type = 'button';
  stopBtn.className = 'btn btn-ghost btn-sm';
  stopBtn.textContent = 'Reset';
  stopBtn.addEventListener('click', () => {
    if (restInterval) clearInterval(restInterval);
    restInterval = null;
    restRunning = false;
    restEndTime = 0;
    clockEl.textContent = formatClock(state.settings.defaultRestSeconds || 90);
  });
  presetWrap.appendChild(stopBtn);

  restBar.append(clockEl, presetWrap);
  container.appendChild(restBar);

  // 3. Exercise Cards
  const footerSummaryEl = document.createElement('p');
  footerSummaryEl.className = 'card-subtitle tabular';

  function refreshFooterSummary() {
    const stats = calculateWorkoutStats(draft.exercises);
    const savedHint = stats.completedSets > 0 ? ' · Draft auto-saved' : '';
    footerSummaryEl.textContent = `${stats.completedSets} / ${stats.totalSets} sets checked · Volume: ${stats.totalVolume.toLocaleString()} ${unit}${savedHint}`;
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

    const headRight = document.createElement('div');
    headRight.className = 'exercise-head-right';
    const targetEl = document.createElement('span');
    targetEl.className = 'exercise-target tabular';
    targetEl.textContent = `${ex.targetSets} × ${ex.repRange}`;

    const swapToggleBtn = document.createElement('button');
    swapToggleBtn.type = 'button';
    swapToggleBtn.className = 'btn btn-ghost btn-xs';
    swapToggleBtn.textContent = swapOpenIndex === exIdx ? 'Close' : 'Swap';
    swapToggleBtn.setAttribute('aria-expanded', String(swapOpenIndex === exIdx));
    swapToggleBtn.addEventListener('click', () => {
      swapOpenIndex = swapOpenIndex === exIdx ? null : exIdx;
      rerender();
    });

    headRight.append(targetEl, swapToggleBtn);
    head.append(titleWrap, headRight);
    card.appendChild(head);

    // Inline Swap Drawer (when machine is taken!)
    if (swapOpenIndex === exIdx) {
      const swapBox = document.createElement('div');
      swapBox.className = 'swap-box';

      const swapLabel = document.createElement('label');
      swapLabel.htmlFor = `swap-input-${exIdx}`;
      swapLabel.textContent = 'Machine taken? Swap for this session:';

      const swapInput = document.createElement('input');
      swapInput.id = `swap-input-${exIdx}`;
      swapInput.type = 'text';
      swapInput.className = 'input';
      swapInput.placeholder = 'Type replacement exercise (e.g. Dumbbell Bench Press)';

      const quickRow = document.createElement('div');
      quickRow.className = 'quick-swap-row';
      QUICK_SWAP_IDEAS.slice(0, 4).forEach((idea) => {
        const pill = document.createElement('button');
        pill.type = 'button';
        pill.className = 'pill-btn';
        pill.textContent = idea;
        pill.addEventListener('click', () => {
          swapInput.value = idea;
        });
        quickRow.appendChild(pill);
      });

      const swapActions = document.createElement('div');
      swapActions.className = 'row-actions';

      const applySwapBtn = document.createElement('button');
      applySwapBtn.type = 'button';
      applySwapBtn.className = 'btn btn-primary btn-sm';
      applySwapBtn.textContent = 'Apply Swap';
      applySwapBtn.addEventListener('click', () => {
        if (!swapInput.value.trim()) return;
        swapExerciseInDraft(draft, exIdx, swapInput.value, state.workoutLogs);
        swapOpenIndex = null;
        persistDraft('Exercise swapped');
        rerender();
      });
      swapActions.appendChild(applySwapBtn);

      if (draft.exercises.length > 1) {
        const removeExBtn = document.createElement('button');
        removeExBtn.type = 'button';
        removeExBtn.className = 'btn btn-danger btn-sm';
        removeExBtn.textContent = 'Remove Exercise';
        removeExBtn.addEventListener('click', () => {
          removeExerciseFromDraft(draft, exIdx);
          swapOpenIndex = null;
          persistDraft('Exercise removed');
          rerender();
        });
        swapActions.appendChild(removeExBtn);
      }

      swapBox.append(swapLabel, swapInput, quickRow, swapActions);
      card.appendChild(swapBox);
    }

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
        persistDraft();
        refreshFooterSummary();
      });
      wPlus.addEventListener('click', () => {
        setObj.weight = stepWeight(setObj.weight, 1, unit);
        wInput.value = String(setObj.weight);
        persistDraft();
        refreshFooterSummary();
      });
      wInput.addEventListener('input', () => {
        setObj.weight = parseNullableNumber(wInput.value);
        persistDraft();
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
        persistDraft();
        refreshFooterSummary();
      });
      rPlus.addEventListener('click', () => {
        const cur = typeof setObj.reps === 'number' ? setObj.reps : 9;
        setObj.reps = cur + 1;
        rInput.value = String(setObj.reps);
        persistDraft();
        refreshFooterSummary();
      });
      rInput.addEventListener('input', () => {
        setObj.reps = parseNullableNumber(rInput.value);
        persistDraft();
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
        persistDraft();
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
      persistDraft();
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
        persistDraft();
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
      persistDraft();
    });

    card.append(exActions, noteInput);
    container.appendChild(card);
  });

  // 4. Add Exercise On-The-Fly Card
  const addCard = document.createElement('section');
  addCard.className = 'card';
  if (!addExerciseOpen) {
    const openAddBtn = document.createElement('button');
    openAddBtn.type = 'button';
    openAddBtn.className = 'btn btn-secondary btn-block';
    openAddBtn.textContent = '+ Add Exercise to This Session';
    openAddBtn.addEventListener('click', () => {
      addExerciseOpen = true;
      rerender();
    });
    addCard.appendChild(openAddBtn);
  } else {
    const addTitle = document.createElement('h2');
    addTitle.className = 'card-title';
    addTitle.textContent = 'Add Extra Exercise';

    const addGrid = document.createElement('div');
    addGrid.className = 'field-grid';

    const nameField = document.createElement('div');
    nameField.className = 'field field-full';
    const nameLbl = document.createElement('label');
    nameLbl.htmlFor = 'add-ex-name';
    nameLbl.textContent = 'Exercise Name';
    const nameIn = document.createElement('input');
    nameIn.id = 'add-ex-name';
    nameIn.type = 'text';
    nameIn.className = 'input';
    nameIn.placeholder = 'e.g. Cable Biceps Curl or Back Extension';
    nameField.append(nameLbl, nameIn);

    const setsField = document.createElement('div');
    setsField.className = 'field';
    const setsLbl = document.createElement('label');
    setsLbl.htmlFor = 'add-ex-sets';
    setsLbl.textContent = 'Sets';
    const setsIn = document.createElement('input');
    setsIn.id = 'add-ex-sets';
    setsIn.type = 'text';
    setsIn.inputMode = 'numeric';
    setsIn.className = 'input tabular';
    setsIn.value = '3';
    setsField.append(setsLbl, setsIn);

    const repField = document.createElement('div');
    repField.className = 'field';
    const repLbl = document.createElement('label');
    repLbl.htmlFor = 'add-ex-reps';
    repLbl.textContent = 'Rep Range';
    const repIn = document.createElement('input');
    repIn.id = 'add-ex-reps';
    repIn.type = 'text';
    repIn.className = 'input';
    repIn.value = '10-12';
    repField.append(repLbl, repIn);

    addGrid.append(nameField, setsField, repField);

    const addRow = document.createElement('div');
    addRow.className = 'row-actions';
    const confirmAdd = document.createElement('button');
    confirmAdd.type = 'button';
    confirmAdd.className = 'btn btn-primary btn-sm';
    confirmAdd.textContent = 'Add Exercise';
    confirmAdd.addEventListener('click', () => {
      if (!nameIn.value.trim()) return;
      addExerciseToDraft(draft, nameIn.value, setsIn.value, repIn.value, state.workoutLogs);
      addExerciseOpen = false;
      persistDraft('Exercise added');
      rerender();
    });
    const cancelAdd = document.createElement('button');
    cancelAdd.type = 'button';
    cancelAdd.className = 'btn btn-ghost btn-sm';
    cancelAdd.textContent = 'Cancel';
    cancelAdd.addEventListener('click', () => {
      addExerciseOpen = false;
      rerender();
    });
    addRow.append(confirmAdd, cancelAdd);
    addCard.append(addTitle, addGrid, addRow);
  }
  container.appendChild(addCard);

  // 5. Finish & Save Card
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
      exercises: draft.exercises
        .map((ex) => ({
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
        }))
        .filter((ex) => ex.sets.length > 0),
    };

    state.workoutLogs.unshift(record);
    clearWorkoutDraft();
    persist('Workout saved!');

    const nextId = suggestNextWorkoutId(state.plan, state.workoutLogs);
    const nextTemplate = workouts.find((w) => w.id === nextId) || workouts[0];
    swapOpenIndex = null;
    addExerciseOpen = false;
    ctx.activeWorkoutDraft = buildWorkoutDraft(nextTemplate, state.workoutLogs, toLocalDateKey());
    saveWorkoutDraft(ctx.activeWorkoutDraft);
    rerender();
  });

  finishCard.append(footerSummaryEl, feedbackEl, saveBtn);
  container.appendChild(finishCard);

  // 6. Recent Workout History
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
