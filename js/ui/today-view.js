import {
  TABLE_TENNIS_OPTIONS,
  createEmptyDailyLog,
  createStarterSupplements,
  shiftDateKey,
  toLocalDateKey,
} from '../core/schema.js';

function formatReadableDate(dateKey) {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(y, m - 1, d, 12, 0, 0);
  const weekday = dt.toLocaleDateString(undefined, { weekday: 'short' });
  const monthDay = dt.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  return `${weekday}, ${monthDay}`;
}

function parseNumericInput(rawValue) {
  const trimmed = String(rawValue ?? '').trim().replace(',', '.');
  if (!trimmed) return null;
  const num = Number(trimmed);
  return Number.isFinite(num) && num >= 0 ? num : null;
}

function createProgressRow(label, current, target, unit, colorClass = '') {
  const item = document.createElement('div');
  item.className = 'progress-item';

  const meta = document.createElement('div');
  meta.className = 'progress-meta tabular';

  const left = document.createElement('span');
  left.textContent = label;

  const right = document.createElement('span');
  if (current === null || current === undefined) {
    right.textContent = `— / ${target} ${unit}`;
  } else {
    const diff = Math.round((current - target) * 10) / 10;
    const diffText = diff > 0 ? ` (+${diff})` : '';
    right.textContent = `${current} / ${target} ${unit}${diffText}`;
  }

  meta.append(left, right);

  const track = document.createElement('div');
  track.className = 'progress-track';
  const fill = document.createElement('div');
  fill.className = `progress-fill ${colorClass}`.trim();
  const pct =
    current !== null && current !== undefined && target > 0
      ? Math.min(100, Math.max(0, (current / target) * 100))
      : 0;
  fill.style.width = `${pct}%`;
  track.appendChild(fill);

  item.append(meta, track);
  return item;
}

export function renderTodayView(container, { ctx, persist, rerender, setTab }) {
  const { state, selectedDate } = ctx;
  const todayKey = toLocalDateKey();
  const isToday = selectedDate === todayKey;
  const unit = state.settings.weightUnit;
  const targets = state.plan.targets;

  const currentLog = state.dailyLogs[selectedDate] || createEmptyDailyLog();

  function updateField(field, value) {
    if (!state.dailyLogs[selectedDate]) {
      state.dailyLogs[selectedDate] = createEmptyDailyLog();
    }
    state.dailyLogs[selectedDate][field] = value;
    persist('Saved');
    refreshProgressCard();
  }

  // 1. Date Switcher
  const dateBar = document.createElement('div');
  dateBar.className = 'date-bar';

  const prevBtn = document.createElement('button');
  prevBtn.type = 'button';
  prevBtn.className = 'date-nav-btn';
  prevBtn.setAttribute('aria-label', 'Previous day');
  prevBtn.textContent = '‹';
  prevBtn.addEventListener('click', () => {
    ctx.selectedDate = shiftDateKey(selectedDate, -1);
    rerender();
  });

  const dateLabel = document.createElement('div');
  dateLabel.className = 'date-label';
  const strongDate = document.createElement('strong');
  strongDate.textContent = formatReadableDate(selectedDate);
  const subDate = document.createElement('span');
  subDate.textContent = isToday ? 'Today · Auto-saved as you type' : `${selectedDate} · Tap → for today`;
  dateLabel.append(strongDate, subDate);

  const nextBtn = document.createElement('button');
  nextBtn.type = 'button';
  nextBtn.className = 'date-nav-btn';
  nextBtn.setAttribute('aria-label', 'Next day');
  nextBtn.textContent = '›';
  nextBtn.addEventListener('click', () => {
    ctx.selectedDate = shiftDateKey(selectedDate, 1);
    rerender();
  });

  dateBar.append(prevBtn, dateLabel, nextBtn);
  container.appendChild(dateBar);

  if (!isToday) {
    const jumpBtn = document.createElement('button');
    jumpBtn.type = 'button';
    jumpBtn.className = 'btn btn-ghost btn-sm';
    jumpBtn.textContent = 'Jump back to Today';
    jumpBtn.addEventListener('click', () => {
      ctx.selectedDate = todayKey;
      rerender();
    });
    container.appendChild(jumpBtn);
  }

  // 2. Coach Note Banner
  if (state.plan.coachNotes) {
    const banner = document.createElement('div');
    banner.className = 'coach-banner';
    banner.textContent = state.plan.coachNotes;
    container.appendChild(banner);
  }

  // 3. Target Progress Card (updated live without losing input focus)
  const progressCard = document.createElement('section');
  progressCard.className = 'card';
  const progressTitle = document.createElement('h2');
  progressTitle.className = 'card-title';
  progressTitle.textContent = 'Daily Targets';
  const progressList = document.createElement('div');
  progressList.className = 'progress-list';
  progressCard.append(progressTitle, progressList);

  function refreshProgressCard() {
    const entry = state.dailyLogs[selectedDate] || createEmptyDailyLog();
    progressList.replaceChildren(
      createProgressRow(
        'Calories',
        entry.calories,
        targets.calories,
        'kcal',
        entry.calories !== null && entry.calories > targets.calories + 150 ? 'is-amber' : ''
      ),
      createProgressRow('Protein', entry.proteinG, targets.proteinG, 'g', 'is-blue'),
      createProgressRow('Steps', entry.steps, targets.steps, 'steps', ''),
      createProgressRow('Sleep', entry.sleepHours, targets.sleepHours, 'h', 'is-blue')
    );
  }
  refreshProgressCard();
  container.appendChild(progressCard);

  // 4. Daily Variables Form
  const formCard = document.createElement('section');
  formCard.className = 'card';

  const formHeader = document.createElement('div');
  formHeader.className = 'card-header';
  const formTitle = document.createElement('h2');
  formTitle.className = 'card-title';
  formTitle.textContent = 'Daily Variables';
  const formHint = document.createElement('span');
  formHint.className = 'card-subtitle';
  formHint.textContent = 'Any entry counts';
  formHeader.append(formTitle, formHint);

  const grid = document.createElement('div');
  grid.className = 'field-grid';

  const numericFields = [
    {
      id: 'field-weight',
      key: 'weight',
      label: `Morning Weight (${unit})`,
      placeholder: unit === 'kg' ? '85.0' : '185.0',
      inputMode: 'decimal',
    },
    {
      id: 'field-calories',
      key: 'calories',
      label: 'Calories (kcal)',
      placeholder: String(targets.calories),
      inputMode: 'numeric',
    },
    {
      id: 'field-protein',
      key: 'proteinG',
      label: 'Protein (g)',
      placeholder: String(targets.proteinG),
      inputMode: 'numeric',
    },
    {
      id: 'field-steps',
      key: 'steps',
      label: 'Steps (Garmin / Phone)',
      placeholder: String(targets.steps),
      inputMode: 'numeric',
    },
    {
      id: 'field-sleep',
      key: 'sleepHours',
      label: 'Sleep (hours)',
      placeholder: String(targets.sleepHours),
      inputMode: 'decimal',
    },
  ];

  numericFields.forEach((f) => {
    const wrap = document.createElement('div');
    wrap.className = 'field';
    const label = document.createElement('label');
    label.htmlFor = f.id;
    label.textContent = f.label;

    const input = document.createElement('input');
    input.id = f.id;
    input.type = 'text';
    input.inputMode = f.inputMode;
    input.className = 'input tabular';
    input.placeholder = f.placeholder;
    input.value = currentLog[f.key] !== null && currentLog[f.key] !== undefined ? String(currentLog[f.key]) : '';

    input.addEventListener('input', () => {
      updateField(f.key, parseNumericInput(input.value));
    });

    wrap.append(label, input);
    grid.appendChild(wrap);
  });

  // Table Tennis Toggle
  const ttField = document.createElement('div');
  ttField.className = 'field field-full';
  const ttLabel = document.createElement('label');
  ttLabel.textContent = 'Table Tennis';
  const ttSeg = document.createElement('div');
  ttSeg.className = 'segmented';
  ttSeg.setAttribute('role', 'group');
  ttSeg.setAttribute('aria-label', 'Table Tennis session');

  const ttLabels = { none: 'None', practice: 'Practice', match: 'Match' };
  TABLE_TENNIS_OPTIONS.forEach((opt) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `seg-btn ${opt === 'match' ? 'is-amber' : opt === 'practice' ? 'is-accent' : ''}`.trim();
    btn.textContent = ttLabels[opt];
    btn.setAttribute('aria-pressed', String((currentLog.tableTennis || 'none') === opt));
    btn.addEventListener('click', () => {
      updateField('tableTennis', opt);
      ttSeg.querySelectorAll('button').forEach((b, idx) => {
        b.setAttribute('aria-pressed', String(TABLE_TENNIS_OPTIONS[idx] === opt));
      });
    });
    ttSeg.appendChild(btn);
  });
  ttField.append(ttLabel, ttSeg);
  grid.appendChild(ttField);

  // Daily Supplements (1-tap checklist)
  const suppList = Array.isArray(state.plan.supplements) && state.plan.supplements.length > 0
    ? state.plan.supplements
    : createStarterSupplements();
  const suppField = document.createElement('div');
  suppField.className = 'field field-full';
  const suppLabel = document.createElement('label');
  suppLabel.textContent = 'Daily Supplements (1-tap)';
  const suppGrid = document.createElement('div');
  suppGrid.className = 'supp-grid';
  suppGrid.setAttribute('role', 'group');
  suppGrid.setAttribute('aria-label', 'Daily supplements checklist');

  const activeSupps = { ...(currentLog.supplements || {}) };
  suppList.forEach((supp) => {
    const isTaken = Boolean(activeSupps[supp.id]);
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'supp-chip';
    btn.setAttribute('aria-pressed', String(isTaken));

    const nameEl = document.createElement('strong');
    nameEl.textContent = isTaken ? `✓ ${supp.name}` : supp.name;
    const timingEl = document.createElement('span');
    timingEl.textContent = supp.timing || '';
    btn.append(nameEl, timingEl);

    btn.addEventListener('click', () => {
      const nextTaken = !activeSupps[supp.id];
      if (nextTaken) {
        activeSupps[supp.id] = true;
      } else {
        delete activeSupps[supp.id];
      }
      btn.setAttribute('aria-pressed', String(nextTaken));
      nameEl.textContent = nextTaken ? `✓ ${supp.name}` : supp.name;
      updateField('supplements', { ...activeSupps });
    });
    suppGrid.appendChild(btn);
  });
  suppField.append(suppLabel, suppGrid);
  grid.appendChild(suppField);

  // Energy 1–5
  const energyField = document.createElement('div');
  energyField.className = 'field field-full';
  const energyLabel = document.createElement('label');
  energyLabel.textContent = 'Energy / Recovery (1 low · 5 great)';
  const energySeg = document.createElement('div');
  energySeg.className = 'segmented segmented-5';
  energySeg.setAttribute('role', 'group');
  energySeg.setAttribute('aria-label', 'Energy level 1 to 5');

  [1, 2, 3, 4, 5].forEach((val) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'seg-btn is-accent tabular';
    btn.textContent = String(val);
    btn.setAttribute('aria-pressed', String(currentLog.energy === val));
    btn.addEventListener('click', () => {
      const nextVal = (state.dailyLogs[selectedDate]?.energy ?? null) === val ? null : val;
      updateField('energy', nextVal);
      energySeg.querySelectorAll('button').forEach((b, idx) => {
        b.setAttribute('aria-pressed', String(idx + 1 === nextVal));
      });
    });
    energySeg.appendChild(btn);
  });
  energyField.append(energyLabel, energySeg);
  grid.appendChild(energyField);

  // Daily Note
  const noteField = document.createElement('div');
  noteField.className = 'field field-full';
  const noteLabel = document.createElement('label');
  noteLabel.htmlFor = 'field-daily-note';
  noteLabel.textContent = 'Daily Note (optional)';
  const noteArea = document.createElement('textarea');
  noteArea.id = 'field-daily-note';
  noteArea.className = 'textarea';
  noteArea.placeholder = 'Lower back feel, late dinner after 23:00 practice, hunger, restaurant meal...';
  noteArea.value = currentLog.note || '';
  noteArea.addEventListener('input', () => {
    updateField('note', noteArea.value);
  });
  noteField.append(noteLabel, noteArea);
  grid.appendChild(noteField);

  formCard.append(formHeader, grid);
  container.appendChild(formCard);

  // 5. Quick shortcut to Workout tab
  const loggedTodayWorkouts = state.workoutLogs.filter((w) => w.date === selectedDate);
  const gymCard = document.createElement('section');
  gymCard.className = 'card';
  const gymHead = document.createElement('div');
  gymHead.className = 'card-header';
  const gymTitle = document.createElement('h2');
  gymTitle.className = 'card-title';
  gymTitle.textContent = 'Gym Session';
  const gymSub = document.createElement('span');
  gymSub.className = 'card-subtitle';
  gymSub.textContent =
    loggedTodayWorkouts.length > 0
      ? `Logged: ${loggedTodayWorkouts.map((w) => w.workoutName).join(', ')}`
      : 'Not logged yet for this day';
  gymHead.append(gymTitle, gymSub);

  const goWorkoutBtn = document.createElement('button');
  goWorkoutBtn.type = 'button';
  goWorkoutBtn.className = 'btn btn-secondary btn-block';
  goWorkoutBtn.textContent = loggedTodayWorkouts.length > 0 ? 'Open Workout Tab' : 'Start / Log Workout →';
  goWorkoutBtn.addEventListener('click', () => setTab('workout'));

  gymCard.append(gymHead, goWorkoutBtn);
  container.appendChild(gymCard);
}
