import {
  computeDefaultPlanTotals,
  logPlannedMealToDate,
  undoLoggedMealFromDate,
} from '../core/meal-helpers.js';
import { createStarterMealPlan, toLocalDateKey } from '../core/schema.js';

let activeMealsSubTab = 'plan'; // 'plan' | 'shopping'
let showTableTennisTip = false;

export function renderMealsView(container, { ctx, persist, rerender, setTab }) {
  const { state } = ctx;
  const todayKey = toLocalDateKey();
  const targets = state.plan.targets;
  const mealPlan = state.plan.mealPlan || createStarterMealPlan();
  const todayLog = state.dailyLogs[todayKey];
  const loggedMeals = Array.isArray(todayLog?.loggedMeals) ? todayLog.loggedMeals : [];
  const planTotals = computeDefaultPlanTotals(mealPlan);

  // 1. Header summary + Plan / Shopping switcher
  const headerCard = document.createElement('section');
  headerCard.className = 'card';

  const headRow = document.createElement('div');
  headRow.className = 'card-header';
  const titleWrap = document.createElement('div');
  const title = document.createElement('h2');
  title.className = 'card-title';
  title.textContent = 'Meal Plan & Groceries';
  const sub = document.createElement('p');
  sub.className = 'card-subtitle tabular';
  const curCals = todayLog?.calories ?? 0;
  const curProt = todayLog?.proteinG ?? 0;
  sub.textContent = `Today: ${curCals} / ${targets.calories} kcal · ${curProt} / ${targets.proteinG}g protein`;
  titleWrap.append(title, sub);

  const todayLink = document.createElement('button');
  todayLink.type = 'button';
  todayLink.className = 'btn btn-ghost btn-sm';
  todayLink.textContent = 'Today →';
  todayLink.addEventListener('click', () => setTab('today'));
  headRow.append(titleWrap, todayLink);

  const subSeg = document.createElement('div');
  subSeg.className = 'segmented segmented-2';
  [
    { id: 'plan', label: 'Daily Meals (4)' },
    { id: 'shopping', label: 'Aldi & Continente List' },
  ].forEach((tab) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'seg-btn is-accent';
    btn.textContent = tab.label;
    btn.setAttribute('aria-pressed', String(activeMealsSubTab === tab.id));
    btn.addEventListener('click', () => {
      activeMealsSubTab = tab.id;
      rerender();
    });
    subSeg.appendChild(btn);
  });

  headerCard.append(headRow, subSeg);
  container.appendChild(headerCard);

  if (activeMealsSubTab === 'shopping') {
    renderShoppingList(container, { state, mealPlan, persist, rerender });
    return;
  }

  // 2. Plan Notes & Table Tennis Night Timing Toggle
  const infoCard = document.createElement('section');
  infoCard.className = 'card';

  const planNote = document.createElement('p');
  planNote.className = 'card-subtitle';
  planNote.textContent =
    mealPlan.notes ||
    `4 daily meals averaging ~${planTotals.calories} kcal & ~${planTotals.proteinG}g protein. Pick 1 option per slot and tap "+ Log" to add directly to Today.`;
  infoCard.appendChild(planNote);

  if (mealPlan.tableTennisTimingTip) {
    const ttBtn = document.createElement('button');
    ttBtn.type = 'button';
    ttBtn.className = 'btn btn-secondary btn-sm';
    ttBtn.textContent = showTableTennisTip
      ? 'Hide Table Tennis Timing Tip'
      : 'Table Tennis Timing Tip (Tue/Thu 21:00)';
    ttBtn.addEventListener('click', () => {
      showTableTennisTip = !showTableTennisTip;
      rerender();
    });
    infoCard.appendChild(ttBtn);

    if (showTableTennisTip) {
      const tipBox = document.createElement('div');
      tipBox.className = 'notice is-warn';
      tipBox.textContent = mealPlan.tableTennisTimingTip;
      infoCard.appendChild(tipBox);
    }
  }
  container.appendChild(infoCard);

  // 3. Meal Slots
  (mealPlan.slots || []).forEach((slot) => {
    const slotCard = document.createElement('section');
    slotCard.className = 'card';

    const slotHead = document.createElement('div');
    slotHead.className = 'card-header';
    const slotTitle = document.createElement('h2');
    slotTitle.className = 'card-title';
    slotTitle.textContent = slot.name;
    const slotHint = document.createElement('span');
    slotHint.className = 'card-subtitle tabular';
    slotHint.textContent = slot.targetHint || '';
    slotHead.append(slotTitle, slotHint);
    slotCard.appendChild(slotHead);

    const optList = document.createElement('div');
    optList.className = 'meal-option-list';

    (slot.options || []).forEach((opt) => {
      const loggedCount = loggedMeals.filter((m) => m.optionId === opt.id).length;

      const optCard = document.createElement('article');
      optCard.className = `meal-option ${loggedCount > 0 ? 'is-logged' : ''}`.trim();

      const optTop = document.createElement('div');
      optTop.className = 'meal-option-top';

      const optLeft = document.createElement('div');
      const optName = document.createElement('h3');
      optName.className = 'meal-option-name';
      optName.textContent = opt.name;

      const metaRow = document.createElement('div');
      metaRow.className = 'meal-meta-row';
      if (opt.store) {
        const storePill = document.createElement('span');
        storePill.className = 'pill-subtle';
        storePill.textContent = opt.store;
        metaRow.appendChild(storePill);
      }
      if (opt.prepNote) {
        const prepSpan = document.createElement('span');
        prepSpan.className = 'card-subtitle';
        prepSpan.textContent = opt.prepNote;
        metaRow.appendChild(prepSpan);
      }
      optLeft.append(optName, metaRow);

      const macroBadge = document.createElement('div');
      macroBadge.className = 'meal-macro-badge tabular';
      const kcalStrong = document.createElement('strong');
      kcalStrong.textContent = `${opt.calories} kcal`;
      const protSpan = document.createElement('span');
      protSpan.textContent = `${opt.proteinG}g protein`;
      macroBadge.append(kcalStrong, protSpan);

      optTop.append(optLeft, macroBadge);
      optCard.appendChild(optTop);

      if (Array.isArray(opt.ingredients) && opt.ingredients.length > 0) {
        const ul = document.createElement('ul');
        ul.className = 'meal-ingredients';
        opt.ingredients.forEach((ing) => {
          const li = document.createElement('li');
          li.textContent = ing;
          ul.appendChild(li);
        });
        optCard.appendChild(ul);
      }

      const actions = document.createElement('div');
      actions.className = 'row-actions';

      const logBtn = document.createElement('button');
      logBtn.type = 'button';
      logBtn.className = loggedCount > 0 ? 'btn btn-secondary btn-sm' : 'btn btn-primary btn-sm';
      logBtn.textContent =
        loggedCount > 0 ? `✓ Logged Today (${loggedCount}) · +1` : '+ Log to Today';
      logBtn.addEventListener('click', () => {
        logPlannedMealToDate(state, todayKey, slot.id, opt);
        persist(`+${opt.calories} kcal logged`);
        rerender();
      });
      actions.appendChild(logBtn);

      if (loggedCount > 0) {
        const undoBtn = document.createElement('button');
        undoBtn.type = 'button';
        undoBtn.className = 'btn btn-ghost btn-sm';
        undoBtn.textContent = 'Undo';
        undoBtn.addEventListener('click', () => {
          undoLoggedMealFromDate(state, todayKey, opt.id);
          persist('Meal undone');
          rerender();
        });
        actions.appendChild(undoBtn);
      }

      optCard.appendChild(actions);
      optList.appendChild(optCard);
    });

    slotCard.appendChild(optList);
    container.appendChild(slotCard);
  });
}

function renderShoppingList(container, { state, mealPlan, persist, rerender }) {
  if (!state.shoppingChecked || typeof state.shoppingChecked !== 'object') {
    state.shoppingChecked = {};
  }

  const items = mealPlan.shoppingList || [];
  if (items.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'empty-state';
    empty.textContent = 'No shopping list items in the active plan yet.';
    container.appendChild(empty);
    return;
  }

  // Group items by store name preserving order
  const groups = new Map();
  items.forEach((item) => {
    const store = item.store || 'Groceries';
    if (!groups.has(store)) groups.set(store, []);
    groups.get(store).push(item);
  });

  const checkedCount = items.filter((i) => state.shoppingChecked[i.id]).length;

  const barCard = document.createElement('section');
  barCard.className = 'card';
  const barRow = document.createElement('div');
  barRow.className = 'card-header';
  const countLbl = document.createElement('span');
  countLbl.className = 'card-subtitle tabular';
  countLbl.textContent = `${checkedCount} / ${items.length} items ticked`;

  const clearBtn = document.createElement('button');
  clearBtn.type = 'button';
  clearBtn.className = 'btn btn-ghost btn-sm';
  clearBtn.textContent = 'Clear Checked';
  clearBtn.disabled = checkedCount === 0;
  clearBtn.addEventListener('click', () => {
    state.shoppingChecked = {};
    persist('Shopping list cleared');
    rerender();
  });

  barRow.append(countLbl, clearBtn);
  barCard.appendChild(barRow);
  container.appendChild(barCard);

  for (const [storeName, storeItems] of groups.entries()) {
    const card = document.createElement('section');
    card.className = 'card';

    const title = document.createElement('h2');
    title.className = 'card-title';
    title.textContent =
      storeName === 'Continente'
        ? 'Continente (Weekly Main Shop)'
        : storeName === 'Aldi'
          ? 'Aldi (2-Min Walk Quick Grabs)'
          : storeName;
    card.appendChild(title);

    const list = document.createElement('div');
    list.className = 'shop-list';

    storeItems.forEach((entry) => {
      const isChecked = Boolean(state.shoppingChecked[entry.id]);
      const row = document.createElement('button');
      row.type = 'button';
      row.className = `shop-item ${isChecked ? 'is-checked' : ''}`.trim();
      row.setAttribute('aria-pressed', String(isChecked));

      const box = document.createElement('span');
      box.className = 'shop-check';
      box.setAttribute('aria-hidden', 'true');
      box.textContent = isChecked ? '✓' : '';

      const txt = document.createElement('span');
      txt.className = 'shop-text';
      txt.textContent = entry.item;

      row.append(box, txt);
      row.addEventListener('click', () => {
        if (state.shoppingChecked[entry.id]) {
          delete state.shoppingChecked[entry.id];
        } else {
          state.shoppingChecked[entry.id] = true;
        }
        persist('List updated');
        rerender();
      });

      list.appendChild(row);
    });

    card.appendChild(list);
    container.appendChild(card);
  }
}
