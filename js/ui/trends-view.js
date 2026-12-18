import {
  computeLiftProgression,
  computeNutritionSeries,
  computeWeeklyComparison,
  computeWeightSeries,
  getTrackedExercises,
} from '../core/analytics.js';

const SVG_NS = 'http://www.w3.org/2000/svg';

function svgEl(tag, attrs = {}) {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    el.setAttribute(k, String(v));
  }
  return el;
}

function shortDate(dateKey) {
  return dateKey.slice(5); // MM-DD
}

/**
 * Renders a crisp dependency-free SVG line chart.
 */
function buildLineChart({ labels, primary, secondary = null, target = null, unit = '', color = '#32d583', secondaryColor = '#5ba4f5' }) {
  const allVals = [
    ...primary.filter((v) => typeof v === 'number'),
    ...(secondary ? secondary.filter((v) => typeof v === 'number') : []),
    ...(typeof target === 'number' ? [target] : []),
  ];

  if (allVals.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'empty-state';
    empty.textContent = 'Log at least 1–2 days to see your trend chart here.';
    return empty;
  }

  const width = 480;
  const height = 200;
  const pad = { top: 24, right: 16, bottom: 28, left: 46 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  let minVal = Math.min(...allVals);
  let maxVal = Math.max(...allVals);
  if (minVal === maxVal) {
    minVal -= 1;
    maxVal += 1;
  } else {
    const margin = (maxVal - minVal) * 0.12;
    minVal -= margin;
    maxVal += margin;
  }

  const xAt = (idx) => {
    if (labels.length <= 1) return pad.left + plotW / 2;
    return pad.left + (idx / (labels.length - 1)) * plotW;
  };
  const yAt = (val) => pad.top + ((maxVal - val) / (maxVal - minVal)) * plotH;

  const svg = svgEl('svg', {
    viewBox: `0 0 ${width} ${height}`,
    class: 'chart-svg',
    role: 'img',
  });

  // Grid lines (3 horizontal ticks)
  [0, 0.5, 1].forEach((frac) => {
    const val = maxVal - frac * (maxVal - minVal);
    const y = pad.top + frac * plotH;
    svg.appendChild(
      svgEl('line', {
        x1: pad.left,
        x2: width - pad.right,
        y1: y,
        y2: y,
        stroke: '#26303a',
        'stroke-width': 1,
      })
    );
    const tick = svgEl('text', {
      x: pad.left - 8,
      y: y + 4,
      'text-anchor': 'end',
      fill: '#707e8c',
      'font-size': 11,
    });
    tick.textContent = `${Math.round(val * 10) / 10}`;
    svg.appendChild(tick);
  });

  // Target dashed line
  if (typeof target === 'number') {
    const ty = yAt(target);
    svg.appendChild(
      svgEl('line', {
        x1: pad.left,
        x2: width - pad.right,
        y1: ty,
        y2: ty,
        stroke: '#f5b041',
        'stroke-width': 1.25,
        'stroke-dasharray': '5 4',
      })
    );
    const tLbl = svgEl('text', {
      x: width - pad.right,
      y: 12,
      'text-anchor': 'end',
      fill: '#f5b041',
      'font-size': 11,
      'font-weight': 600,
    });
    tLbl.textContent = `Target: ${target}${unit ? ` ${unit}` : ''}`;
    svg.appendChild(tLbl);
  }

  function drawSeries(values, strokeColor, dashed = false, showDots = true) {
    let pathD = '';
    values.forEach((v, i) => {
      if (typeof v !== 'number') return;
      const cmd = pathD === '' ? 'M' : 'L';
      pathD += `${cmd}${xAt(i).toFixed(1)},${yAt(v).toFixed(1)} `;
    });
    if (pathD) {
      const attrs = {
        d: pathD.trim(),
        fill: 'none',
        stroke: strokeColor,
        'stroke-width': dashed ? 2.2 : 2,
        'stroke-linecap': 'round',
        'stroke-linejoin': 'round',
      };
      if (dashed) attrs['stroke-dasharray'] = '4 3';
      svg.appendChild(svgEl('path', attrs));
    }
    if (showDots) {
      values.forEach((v, i) => {
        if (typeof v !== 'number') return;
        svg.appendChild(
          svgEl('circle', {
            cx: xAt(i).toFixed(1),
            cy: yAt(v).toFixed(1),
            r: 3.5,
            fill: strokeColor,
          })
        );
      });
    }
  }

  drawSeries(primary, color, false, true);
  if (secondary) {
    drawSeries(secondary, secondaryColor, false, false);
  }

  // X-axis labels (first, middle, last)
  const labelIndices =
    labels.length <= 2
      ? labels.map((_, i) => i)
      : [0, Math.floor((labels.length - 1) / 2), labels.length - 1];
  labelIndices.forEach((idx) => {
    const lbl = svgEl('text', {
      x: xAt(idx),
      y: height - 8,
      'text-anchor': idx === 0 ? 'start' : idx === labels.length - 1 ? 'end' : 'middle',
      fill: '#707e8c',
      'font-size': 11,
    });
    lbl.textContent = shortDate(labels[idx]);
    svg.appendChild(lbl);
  });

  const wrap = document.createElement('div');
  wrap.className = 'chart-wrap';
  wrap.appendChild(svg);
  return wrap;
}

let selectedRange = 14;
let selectedExerciseId = null;

export function renderTrendsView(container, { ctx, rerender }) {
  const { state } = ctx;
  const unit = state.settings.weightUnit;
  const targets = state.plan.targets;

  // 1. Weekly Snapshot Tiles
  const { current, weightDelta } = computeWeeklyComparison(state);

  const summaryCard = document.createElement('section');
  summaryCard.className = 'card';
  const sumHead = document.createElement('div');
  sumHead.className = 'card-header';
  const sumTitle = document.createElement('h2');
  sumTitle.className = 'card-title';
  sumTitle.textContent = 'Last 7 Days';

  // Range Toggle (7d / 14d / 30d)
  const rangeSeg = document.createElement('div');
  rangeSeg.className = 'segmented';
  rangeSeg.style.width = '156px';
  [7, 14, 30].forEach((days) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'seg-btn is-accent tabular';
    btn.style.minHeight = '32px';
    btn.textContent = `${days}d`;
    btn.setAttribute('aria-pressed', String(selectedRange === days));
    btn.addEventListener('click', () => {
      selectedRange = days;
      rerender();
    });
    rangeSeg.appendChild(btn);
  });
  sumHead.append(sumTitle, rangeSeg);

  const statGrid = document.createElement('div');
  statGrid.className = 'stat-grid';

  const tiles = [
    {
      label: `7d Avg Weight`,
      value: current.avgWeight !== null ? `${current.avgWeight} ${unit}` : '—',
      delta:
        weightDelta !== null
          ? `${weightDelta > 0 ? '+' : ''}${weightDelta} ${unit} vs prev 7d`
          : `${current.loggedDays}/7 days logged`,
    },
    {
      label: '7d Avg Calories',
      value: current.avgCalories !== null ? `${Math.round(current.avgCalories)} kcal` : '—',
      delta: `Target: ${targets.calories} kcal`,
    },
    {
      label: '7d Avg Protein',
      value: current.avgProteinG !== null ? `${Math.round(current.avgProteinG)} g` : '—',
      delta: `Target: ${targets.proteinG} g`,
    },
    {
      label: 'Sessions (7d)',
      value: `${current.workouts.length} Gym`,
      delta: `Table Tennis: ${current.ttPractices}P / ${current.ttMatches}M`,
    },
  ];

  tiles.forEach((t) => {
    const tile = document.createElement('div');
    tile.className = 'stat-tile tabular';
    const l = document.createElement('span');
    l.className = 'stat-tile-label';
    l.textContent = t.label;
    const v = document.createElement('span');
    v.className = 'stat-tile-value';
    v.textContent = t.value;
    const d = document.createElement('span');
    d.className = 'stat-tile-delta';
    d.textContent = t.delta;
    tile.append(l, v, d);
    statGrid.appendChild(tile);
  });

  summaryCard.append(sumHead, statGrid);
  container.appendChild(summaryCard);

  // 2. Body Weight + 7d Rolling Avg Chart
  const weightSeries = computeWeightSeries(state.dailyLogs, selectedRange);
  const weightCard = document.createElement('section');
  weightCard.className = 'card';
  const wTitle = document.createElement('h2');
  wTitle.className = 'card-title';
  wTitle.textContent = `Body Weight (${unit}) · Green: Daily · Blue: 7d Avg`;
  weightCard.append(
    wTitle,
    buildLineChart({
      labels: weightSeries.map((p) => p.date),
      primary: weightSeries.map((p) => p.weight),
      secondary: weightSeries.map((p) => p.rollingAvg),
      unit,
      color: '#32d583',
      secondaryColor: '#5ba4f5',
    })
  );
  container.appendChild(weightCard);

  // 3. Calories & Protein Charts
  const nutSeries = computeNutritionSeries(state.dailyLogs, selectedRange);
  const calCard = document.createElement('section');
  calCard.className = 'card';
  const cTitle = document.createElement('h2');
  cTitle.className = 'card-title';
  cTitle.textContent = 'Daily Calories vs. Target';
  calCard.append(
    cTitle,
    buildLineChart({
      labels: nutSeries.map((p) => p.date),
      primary: nutSeries.map((p) => p.calories),
      target: targets.calories,
      unit: 'kcal',
      color: '#32d583',
    })
  );
  container.appendChild(calCard);

  const protCard = document.createElement('section');
  protCard.className = 'card';
  const pTitle = document.createElement('h2');
  pTitle.className = 'card-title';
  pTitle.textContent = 'Daily Protein (g) vs. Target';
  protCard.append(
    pTitle,
    buildLineChart({
      labels: nutSeries.map((p) => p.date),
      primary: nutSeries.map((p) => p.proteinG),
      target: targets.proteinG,
      unit: 'g',
      color: '#5ba4f5',
    })
  );
  container.appendChild(protCard);

  // 4. Lift Progression Chart
  const exercises = getTrackedExercises(state);
  const liftCard = document.createElement('section');
  liftCard.className = 'card';
  const liftTitle = document.createElement('h2');
  liftTitle.className = 'card-title';
  liftTitle.textContent = 'Lift Progression';
  liftCard.appendChild(liftTitle);

  if (exercises.length > 0) {
    if (!selectedExerciseId || !exercises.some((e) => e.id === selectedExerciseId)) {
      selectedExerciseId = exercises[0].id;
    }
    const select = document.createElement('select');
    select.className = 'select';
    select.setAttribute('aria-label', 'Select exercise for lift progression');
    exercises.forEach((ex) => {
      const opt = document.createElement('option');
      opt.value = ex.id;
      opt.textContent = ex.name;
      if (ex.id === selectedExerciseId) opt.selected = true;
      select.appendChild(opt);
    });
    select.addEventListener('change', () => {
      selectedExerciseId = select.value;
      rerender();
    });
    liftCard.appendChild(select);

    const prog = computeLiftProgression(selectedExerciseId, state.workoutLogs);
    if (prog.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'empty-state';
      empty.textContent = 'Complete a workout with this exercise to chart top weight & estimated 1RM.';
      liftCard.appendChild(empty);
    } else {
      const sub = document.createElement('p');
      sub.className = 'card-subtitle';
      sub.textContent = `Green: Top Weight (${unit}) · Blue: Est. 1RM (${unit})`;
      liftCard.append(
        sub,
        buildLineChart({
          labels: prog.map((p) => p.date),
          primary: prog.map((p) => p.topWeight),
          secondary: prog.map((p) => p.est1rm),
          unit,
          color: '#32d583',
          secondaryColor: '#5ba4f5',
        })
      );
    }
  }

  container.appendChild(liftCard);
}
