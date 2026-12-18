import { toLocalDateKey } from './core/schema.js';
import { loadState, loadWorkoutDraft, saveState } from './core/storage.js';
import { renderTodayView } from './ui/today-view.js';
import { renderMealsView } from './ui/meals-view.js';
import { renderWorkoutView } from './ui/workout-view.js';
import { renderTrendsView } from './ui/trends-view.js';
import { renderCoachView } from './ui/coach-view.js';

const VALID_TABS = ['today', 'meals', 'workout', 'trends', 'coach'];

const appCtx = {
  state: loadState(),
  activeTab: 'today',
  selectedDate: toLocalDateKey(),
  activeWorkoutDraft: loadWorkoutDraft(),
  statusTimer: null,
};

const mainEl = document.getElementById('app-main');
const statusEl = document.getElementById('save-status');
const navButtons = Array.from(document.querySelectorAll('.nav-btn'));

function flashStatus(text) {
  if (!statusEl) return;
  statusEl.textContent = text;
  if (appCtx.statusTimer) clearTimeout(appCtx.statusTimer);
  appCtx.statusTimer = setTimeout(() => {
    statusEl.textContent = 'Saved locally';
  }, 1800);
}

function persist(message = 'Saved') {
  saveState(appCtx.state);
  flashStatus(message);
}

function setTab(tab) {
  if (!VALID_TABS.includes(tab)) return;
  appCtx.activeTab = tab;
  navButtons.forEach((btn) => {
    if (btn.dataset.tab === tab) {
      btn.setAttribute('aria-current', 'page');
    } else {
      btn.removeAttribute('aria-current');
    }
  });
  render();
}

function render() {
  if (!mainEl) return;
  mainEl.replaceChildren();

  const shared = {
    ctx: appCtx,
    persist,
    rerender: render,
    setTab,
    flashStatus,
  };

  if (appCtx.activeTab === 'today') {
    renderTodayView(mainEl, shared);
  } else if (appCtx.activeTab === 'meals') {
    renderMealsView(mainEl, shared);
  } else if (appCtx.activeTab === 'workout') {
    renderWorkoutView(mainEl, shared);
  } else if (appCtx.activeTab === 'trends') {
    renderTrendsView(mainEl, shared);
  } else if (appCtx.activeTab === 'coach') {
    renderCoachView(mainEl, shared);
  }
}

navButtons.forEach((btn) => {
  btn.addEventListener('click', () => setTab(btn.dataset.tab));
});

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}

render();
