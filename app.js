// ── State ──────────────────────────────────────────────────────────────────
let currentDate = todayKey();
let goals = loadGoals();
let log = loadLog();

// ── Helpers ────────────────────────────────────────────────────────────────
function todayKey() {
  return new Date().toISOString().slice(0, 10); // "YYYY-MM-DD"
}

function formatDisplay(dateKey) {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  const today = new Date();
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);

  if (dateKey === todayKey()) return 'Today';
  if (dateKey === yesterday.toISOString().slice(0, 10)) return 'Yesterday';
  return dt.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

function num(id) {
  return parseFloat(document.getElementById(id).value) || 0;
}

function pct(value, goal) {
  if (!goal) return 0;
  return Math.min((value / goal) * 100, 100);
}

// ── Persistence ────────────────────────────────────────────────────────────
function loadGoals() {
  const saved = localStorage.getItem('macro-goals');
  return saved ? JSON.parse(saved) : { calories: 2000, protein: 150, carbs: 200, fat: 65 };
}

function saveGoals() {
  localStorage.setItem('macro-goals', JSON.stringify(goals));
}

function loadLog() {
  const saved = localStorage.getItem('macro-log');
  return saved ? JSON.parse(saved) : {};
}

function saveLog() {
  localStorage.setItem('macro-log', JSON.stringify(log));
}

function getEntries() {
  return log[currentDate] || [];
}

function setEntries(entries) {
  log[currentDate] = entries;
  saveLog();
}

// ── Render ─────────────────────────────────────────────────────────────────
function render() {
  const entries = getEntries();

  // Date label
  document.getElementById('current-date').textContent = formatDisplay(currentDate);

  // Totals
  const totals = entries.reduce(
    (acc, e) => {
      acc.calories += e.calories;
      acc.protein  += e.protein;
      acc.carbs    += e.carbs;
      acc.fat      += e.fat;
      return acc;
    },
    { calories: 0, protein: 0, carbs: 0, fat: 0 }
  );

  const macros = ['calories', 'protein', 'carbs', 'fat'];
  macros.forEach(m => {
    const totalEl = document.getElementById(`total-${m}`);
    const val = Math.round(totals[m] * 10) / 10;
    totalEl.textContent = val;
    totalEl.classList.toggle('over', totals[m] > goals[m]);

    document.getElementById(`goal-${m}`).textContent = goals[m];
    document.getElementById(`bar-${m}`).style.width = pct(totals[m], goals[m]) + '%';
  });

  // Food list
  const listEl = document.getElementById('food-list');
  if (entries.length === 0) {
    listEl.innerHTML = '<p class="empty-state">No entries yet. Add your first meal above.</p>';
    return;
  }

  listEl.innerHTML = entries
    .map((e, i) => `
      <div class="food-entry">
        <div class="entry-info">
          <div class="entry-name">${escHtml(e.name)}</div>
          <div class="entry-macros">
            <span class="cal">${e.calories} kcal</span>
            <span>P: ${e.protein}g</span>
            <span>C: ${e.carbs}g</span>
            <span>F: ${e.fat}g</span>
          </div>
        </div>
        <button class="btn-delete" data-index="${i}" aria-label="Delete ${escHtml(e.name)}">Remove</button>
      </div>
    `)
    .join('');

  listEl.querySelectorAll('.btn-delete').forEach(btn => {
    btn.addEventListener('click', () => deleteEntry(Number(btn.dataset.index)));
  });
}

function escHtml(str) {
  return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

// ── Actions ────────────────────────────────────────────────────────────────
function addEntry(entry) {
  const entries = getEntries();
  entries.push(entry);
  setEntries(entries);
  render();
}

function deleteEntry(index) {
  const entries = getEntries();
  entries.splice(index, 1);
  setEntries(entries);
  render();
}

// ── Goals modal ────────────────────────────────────────────────────────────
function openGoalsModal() {
  document.getElementById('g-calories').value = goals.calories;
  document.getElementById('g-protein').value  = goals.protein;
  document.getElementById('g-carbs').value    = goals.carbs;
  document.getElementById('g-fat').value      = goals.fat;
  document.getElementById('goals-modal').hidden = false;
}

function closeGoalsModal() {
  document.getElementById('goals-modal').hidden = true;
}

// ── Event Listeners ────────────────────────────────────────────────────────
document.getElementById('food-form').addEventListener('submit', e => {
  e.preventDefault();
  const name = document.getElementById('food-name').value.trim();
  if (!name) return;

  addEntry({
    name,
    calories: num('food-calories'),
    protein:  Math.round(num('food-protein') * 10) / 10,
    carbs:    Math.round(num('food-carbs')   * 10) / 10,
    fat:      Math.round(num('food-fat')     * 10) / 10,
  });

  e.target.reset();
  document.getElementById('food-name').focus();
});

document.getElementById('goals-form').addEventListener('submit', e => {
  e.preventDefault();
  goals = {
    calories: Math.round(num('g-calories')),
    protein:  Math.round(num('g-protein') * 10) / 10,
    carbs:    Math.round(num('g-carbs')   * 10) / 10,
    fat:      Math.round(num('g-fat')     * 10) / 10,
  };
  saveGoals();
  closeGoalsModal();
  render();
});

document.getElementById('open-goals').addEventListener('click', openGoalsModal);
document.getElementById('close-goals').addEventListener('click', closeGoalsModal);

// Close modal on overlay click
document.getElementById('goals-modal').addEventListener('click', e => {
  if (e.target === e.currentTarget) closeGoalsModal();
});

// Date navigation
document.getElementById('prev-day').addEventListener('click', () => {
  const [y, m, d] = currentDate.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() - 1);
  currentDate = dt.toISOString().slice(0, 10);
  render();
});

document.getElementById('next-day').addEventListener('click', () => {
  const [y, m, d] = currentDate.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + 1);
  // Don't navigate past today
  if (currentDate < todayKey()) {
    currentDate = dt.toISOString().slice(0, 10);
    render();
  }
});

// ── Init ───────────────────────────────────────────────────────────────────
render();
