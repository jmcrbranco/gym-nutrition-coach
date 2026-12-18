import {
  applyImportedPlan,
  buildWeeklyCheckInReport,
  parseAndDiffPlanImport,
} from '../core/coach-sync.js';
import { shiftDateKey, toLocalDateKey } from '../core/schema.js';
import { clearWorkoutDraft, parseBackup, resetState, serializeBackup } from '../core/storage.js';

let weeklyNoteDraft = '';
let importRawDraft = '';
let pendingPlanPreview = null;

function buildSampleDemoLogs(state) {
  const today = toLocalDateKey();
  const sampleWeights = [94.8, 94.6, 94.7, 94.4, 94.3, 94.5, 94.1, 94.2, 93.9, 93.8];
  const sampleCals = [2320, 2240, 2410, 2190, 2280, 2580, 2260, 2310, 2220, 2290];
  const sampleProt = [172, 180, 168, 178, 174, 155, 182, 176, 179, 175];
  const sampleSteps = [8900, 9600, 7400, 9200, 8600, 10800, 6900, 9100, 9400, 8800];
  const sampleSleep = [7.5, 6.8, 7.6, 6.9, 7.8, 8.2, 7.9, 7.4, 6.9, 7.6];
  const sampleTT = ['none', 'practice', 'none', 'practice', 'none', 'match', 'none', 'none', 'practice', 'none'];

  for (let i = 0; i < 10; i += 1) {
    const dateKey = shiftDateKey(today, -(9 - i));
    state.dailyLogs[dateKey] = {
      weight: sampleWeights[i],
      calories: sampleCals[i],
      proteinG: sampleProt[i],
      steps: sampleSteps[i],
      sleepHours: sampleSleep[i],
      tableTennis: sampleTT[i],
      energy: sampleSleep[i] < 7 ? 3 : 4,
      note: sampleTT[i] === 'match' ? 'Championship match — felt solid' : '',
      source: 'manual',
    };
  }

  const lowerA = state.plan.workouts[0];
  const upperA = state.plan.workouts[1];
  if (lowerA && upperA) {
    state.workoutLogs = [
      {
        id: `${shiftDateKey(today, -1)}T18:15:00Z`,
        date: shiftDateKey(today, -1),
        workoutId: upperA.id,
        workoutName: upperA.name,
        exercises: upperA.exercises.slice(0, 4).map((ex, idx) => ({
          exerciseId: ex.id,
          name: ex.name,
          sets: [
            { weight: 50 + idx * 10, reps: 10, done: true },
            { weight: 50 + idx * 10, reps: 10, done: true },
            { weight: 50 + idx * 10, reps: 9, done: true },
          ],
          note: idx === 0 ? 'Smooth Panatta feel, ready for +2.5kg' : '',
        })),
      },
      {
        id: `${shiftDateKey(today, -3)}T18:10:00Z`,
        date: shiftDateKey(today, -3),
        workoutId: lowerA.id,
        workoutName: lowerA.name,
        exercises: lowerA.exercises.slice(0, 4).map((ex, idx) => ({
          exerciseId: ex.id,
          name: ex.name,
          sets: [
            { weight: 100 - idx * 20, reps: 10, done: true },
            { weight: 100 - idx * 20, reps: 10, done: true },
            { weight: 100 - idx * 20, reps: 9, done: true },
          ],
          note: idx === 0 ? 'Zero lower back discomfort' : '',
        })),
      },
      {
        id: `${shiftDateKey(today, -8)}T18:05:00Z`,
        date: shiftDateKey(today, -8),
        workoutId: upperA.id,
        workoutName: upperA.name,
        exercises: upperA.exercises.slice(0, 4).map((ex, idx) => ({
          exerciseId: ex.id,
          name: ex.name,
          sets: [
            { weight: 47.5 + idx * 10, reps: 10, done: true },
            { weight: 47.5 + idx * 10, reps: 9, done: true },
            { weight: 47.5 + idx * 10, reps: 8, done: true },
          ],
          note: '',
        })),
      },
    ];
  }
}

export function renderCoachView(container, { ctx, persist, rerender, flashStatus }) {
  const { state } = ctx;

  // 1. Weekly AI Check-In Export
  const exportCard = document.createElement('section');
  exportCard.className = 'card';
  const exTitle = document.createElement('h2');
  exTitle.className = 'card-title';
  exTitle.textContent = '1. Weekly AI Check-In Export';
  const exSub = document.createElement('p');
  exSub.className = 'card-subtitle';
  exSub.textContent =
    'Copy this compact summary once a week and paste it into Antigravity for feedback and plan updates (minimal tokens, $0 extra API cost).';

  const noteField = document.createElement('div');
  noteField.className = 'field';
  const noteLabel = document.createElement('label');
  noteLabel.htmlFor = 'coach-weekly-note';
  noteLabel.textContent = 'Optional Weekly Note (hunger, lower back, schedule next week)';
  const noteInput = document.createElement('textarea');
  noteInput.id = 'coach-weekly-note';
  noteInput.className = 'textarea';
  noteInput.placeholder = 'e.g. Back felt great, missed Friday gym because of work, ready for next week.';
  noteInput.value = weeklyNoteDraft;

  const previewBox = document.createElement('pre');
  previewBox.className = 'mono-box';
  const updatePreview = () => {
    previewBox.textContent = buildWeeklyCheckInReport(state, { subjectiveNote: weeklyNoteDraft });
  };
  updatePreview();

  noteInput.addEventListener('input', () => {
    weeklyNoteDraft = noteInput.value;
    updatePreview();
  });
  noteField.append(noteLabel, noteInput);

  const copyStatus = document.createElement('div');
  const copyBtn = document.createElement('button');
  copyBtn.type = 'button';
  copyBtn.className = 'btn btn-primary btn-block';
  copyBtn.textContent = 'Copy Weekly Check-In for Antigravity';
  copyBtn.addEventListener('click', async () => {
    const text = buildWeeklyCheckInReport(state, { subjectiveNote: weeklyNoteDraft });
    try {
      await navigator.clipboard.writeText(text);
      copyStatus.className = 'notice is-ok';
      copyStatus.textContent = 'Copied! Paste it into your Antigravity chat for your weekly coaching check-in.';
      flashStatus('Copied!');
    } catch {
      copyStatus.className = 'notice is-warn';
      copyStatus.textContent = 'Clipboard blocked — select and copy the text box above directly.';
    }
  });

  exportCard.append(exTitle, exSub, noteField, previewBox, copyBtn, copyStatus);
  container.appendChild(exportCard);

  // 2. Import Updated Coach Plan
  const importCard = document.createElement('section');
  importCard.className = 'card';
  const imTitle = document.createElement('h2');
  imTitle.className = 'card-title';
  imTitle.textContent = '2. Import Updated Coach Plan';
  const imSub = document.createElement('p');
  imSub.className = 'card-subtitle';
  imSub.textContent =
    'Paste the updated plan JSON from Antigravity below. Your past daily logs and workouts are never touched.';

  const imField = document.createElement('div');
  imField.className = 'field';
  const imLabel = document.createElement('label');
  imLabel.htmlFor = 'coach-plan-json';
  imLabel.textContent = 'Coach Plan JSON';
  const imArea = document.createElement('textarea');
  imArea.id = 'coach-plan-json';
  imArea.className = 'textarea';
  imArea.style.fontFamily = 'var(--font-mono)';
  imArea.style.fontSize = '0.8rem';
  imArea.placeholder = '{ "targets": { "calories": 2250, "proteinG": 175, ... }, "workouts": [...] }';
  imArea.value = importRawDraft;
  imArea.addEventListener('input', () => {
    importRawDraft = imArea.value;
    pendingPlanPreview = null;
  });
  imField.append(imLabel, imArea);

  const imFeedback = document.createElement('div');

  const previewBtn = document.createElement('button');
  previewBtn.type = 'button';
  previewBtn.className = 'btn btn-secondary btn-block';
  previewBtn.textContent = 'Validate & Preview Changes';

  const applyBtn = document.createElement('button');
  applyBtn.type = 'button';
  applyBtn.className = 'btn btn-primary btn-block';
  applyBtn.textContent = 'Apply Updated Plan';
  applyBtn.hidden = !pendingPlanPreview;

  function renderImportPreview() {
    imFeedback.replaceChildren();
    imFeedback.className = '';
    if (!pendingPlanPreview) {
      applyBtn.hidden = true;
      return;
    }
    if (!pendingPlanPreview.ok) {
      imFeedback.className = 'notice is-err';
      const ul = document.createElement('ul');
      ul.className = 'diff-list';
      pendingPlanPreview.errors.forEach((err) => {
        const li = document.createElement('li');
        li.textContent = err;
        ul.appendChild(li);
      });
      imFeedback.appendChild(ul);
      applyBtn.hidden = true;
      return;
    }

    imFeedback.className = 'notice is-ok';
    const title = document.createElement('strong');
    title.textContent = 'Valid plan — changes to apply:';
    const ul = document.createElement('ul');
    ul.className = 'diff-list';
    pendingPlanPreview.diffs.forEach((d) => {
      const li = document.createElement('li');
      li.textContent = d;
      ul.appendChild(li);
    });
    imFeedback.append(title, ul);
    applyBtn.hidden = false;
  }

  previewBtn.addEventListener('click', () => {
    pendingPlanPreview = parseAndDiffPlanImport(importRawDraft, state.plan);
    renderImportPreview();
  });

  applyBtn.addEventListener('click', () => {
    if (!pendingPlanPreview?.ok || !pendingPlanPreview.normalized) return;
    ctx.state = applyImportedPlan(ctx.state, pendingPlanPreview.normalized);
    ctx.activeWorkoutDraft = null;
    clearWorkoutDraft();
    importRawDraft = '';
    pendingPlanPreview = null;
    persist('Plan updated!');
    rerender();
  });

  renderImportPreview();
  importCard.append(imTitle, imSub, imField, previewBtn, imFeedback, applyBtn);
  container.appendChild(importCard);

  // 3. Settings & Full Backup
  const settingsCard = document.createElement('section');
  settingsCard.className = 'card';
  const setTitle = document.createElement('h2');
  setTitle.className = 'card-title';
  setTitle.textContent = 'Settings & Backup';

  // Weight Unit Toggle
  const unitField = document.createElement('div');
  unitField.className = 'field';
  const unitLabel = document.createElement('label');
  unitLabel.textContent = 'Weight Unit';
  const unitSeg = document.createElement('div');
  unitSeg.className = 'segmented segmented-2';
  ['kg', 'lbs'].forEach((u) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'seg-btn is-accent';
    btn.textContent = u.toUpperCase();
    btn.setAttribute('aria-pressed', String(state.settings.weightUnit === u));
    btn.addEventListener('click', () => {
      state.settings.weightUnit = u;
      persist(`Unit: ${u}`);
      rerender();
    });
    unitSeg.appendChild(btn);
  });
  unitField.append(unitLabel, unitSeg);

  // Default Rest Timer
  const restField = document.createElement('div');
  restField.className = 'field';
  const restLabel = document.createElement('label');
  restLabel.textContent = 'Default Gym Rest Timer';
  const restSeg = document.createElement('div');
  restSeg.className = 'segmented';
  restSeg.style.gridTemplateColumns = 'repeat(4, 1fr)';
  [60, 90, 120, 180].forEach((sec) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'seg-btn is-amber tabular';
    btn.textContent = `${sec}s`;
    btn.setAttribute('aria-pressed', String(state.settings.defaultRestSeconds === sec));
    btn.addEventListener('click', () => {
      state.settings.defaultRestSeconds = sec;
      persist(`Rest: ${sec}s`);
      rerender();
    });
    restSeg.appendChild(btn);
  });
  restField.append(restLabel, restSeg);

  // Full Backup / Restore
  const backupStatus = document.createElement('div');
  const backupRow = document.createElement('div');
  backupRow.className = 'row-actions';

  const dlBtn = document.createElement('button');
  dlBtn.type = 'button';
  dlBtn.className = 'btn btn-secondary btn-sm';
  dlBtn.textContent = 'Download Full Backup (.json)';
  dlBtn.addEventListener('click', () => {
    const blob = new Blob([serializeBackup(state)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `gym-coach-backup-${toLocalDateKey()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    backupStatus.className = 'notice is-ok';
    backupStatus.textContent = 'Backup downloaded. Keep a copy before clearing browser history.';
  });

  const fileInput = document.createElement('input');
  fileInput.type = 'file';
  fileInput.accept = 'application/json,.json';
  fileInput.className = 'sr-only';
  fileInput.id = 'restore-backup-input';
  fileInput.addEventListener('change', async () => {
    const file = fileInput.files?.[0];
    if (!file) return;
    const text = await file.text();
    const res = parseBackup(text);
    if (!res.ok) {
      backupStatus.className = 'notice is-err';
      backupStatus.textContent = `Restore failed: ${res.errors.join(' ')}`;
      return;
    }
    ctx.state = res.state;
    ctx.activeWorkoutDraft = null;
    persist('Backup restored!');
    rerender();
  });

  const restoreBtn = document.createElement('button');
  restoreBtn.type = 'button';
  restoreBtn.className = 'btn btn-secondary btn-sm';
  restoreBtn.textContent = 'Restore Backup (.json)';
  restoreBtn.addEventListener('click', () => fileInput.click());

  const demoBtn = document.createElement('button');
  demoBtn.type = 'button';
  demoBtn.className = 'btn btn-ghost btn-sm';
  demoBtn.textContent = 'Load 10-Day Sample Data';
  demoBtn.addEventListener('click', () => {
    buildSampleDemoLogs(ctx.state);
    ctx.activeWorkoutDraft = null;
    persist('Sample data loaded');
    rerender();
  });

  const resetBtn = document.createElement('button');
  resetBtn.type = 'button';
  resetBtn.className = 'btn btn-danger btn-sm';
  resetBtn.textContent = 'Reset All Data';
  resetBtn.addEventListener('click', () => {
    if (!window.confirm('Reset all logs and restore the default starter plan? Download a backup first if needed.')) {
      return;
    }
    ctx.state = resetState();
    ctx.activeWorkoutDraft = null;
    flashStatus('Reset complete');
    rerender();
  });

  backupRow.append(dlBtn, restoreBtn, fileInput, demoBtn, resetBtn);
  settingsCard.append(setTitle, unitField, restField, backupRow, backupStatus);
  container.appendChild(settingsCard);
}
