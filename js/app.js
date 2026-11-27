// Personal Expense Tracker — application logic

// ─── Storage Module ──────────────────────────────────────────────────────────

const Storage = {
  KEYS: {
    TRANSACTIONS: 'pet_transactions',
    CATEGORIES:   'pet_categories',
    LIMIT:        'pet_spending_limit',
    THEME:        'pet_theme',
  },

  /**
   * Serialize `value` to JSON and persist it under `key` in localStorage.
   * Any error (quota exceeded, private-browsing restriction, etc.) is silently swallowed.
   *
   * @param {string} key
   * @param {*} value
   */
  save(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (_) {
      // silently swallow — storage unavailable or quota exceeded
    }
  },

  /**
   * Retrieve and deserialize the value stored under `key`.
   * Returns `null` when the key is absent, the stored value is not valid JSON,
   * or any other error occurs.
   *
   * @param {string} key
   * @returns {*} parsed value, or null
   */
  load(key) {
    try {
      const raw = localStorage.getItem(key);
      return JSON.parse(raw);
    } catch (_) {
      return null;
    }
  },
};

// ─── In-Memory State ─────────────────────────────────────────────────────────

const state = {
  transactions: [],
  categories: ['Food', 'Transport', 'Fun'],
  settings: { spendingLimit: 0, theme: 'light' },
};

// ─── Pure Business-Logic Functions ───────────────────────────────────────────

/**
 * Returns the numeric sum of all `amount` values across the given transactions.
 * Returns `0` for an empty array.
 *
 * @param {Array<{amount: number}>} transactions
 * @returns {number}
 */
function computeBalance(transactions) {
  return transactions.reduce((sum, tx) => sum + tx.amount, 0);
}

/**
 * Returns a plain object mapping each distinct category string to the sum of
 * its transaction amounts.  Returns `{}` for an empty array.
 *
 * @param {Array<{category: string, amount: number}>} transactions
 * @returns {Object.<string, number>}
 */
function computeCategoryTotals(transactions) {
  return transactions.reduce((totals, tx) => {
    totals[tx.category] = (totals[tx.category] ?? 0) + tx.amount;
    return totals;
  }, {});
}

/**
 * Validates the transaction form inputs.
 * Pure function — has no side effects and does not touch the DOM or state.
 *
 * @param {string} name      - Item name input value
 * @param {*}      amount    - Amount input value (may be a string or number)
 * @param {string} category  - Selected category value
 * @returns {{ valid: boolean, errors: string[] }}
 */
function validateForm(name, amount, category) {
  const errors = [];

  // Validate name: must be a non-empty, non-whitespace-only string
  if (typeof name !== 'string' || name.trim() === '') {
    errors.push('Item name is required.');
  }

  // Validate amount: must be a positive finite number (> 0)
  const parsedAmount = parseFloat(amount);
  if (amount === '' || amount === null || amount === undefined ||
      isNaN(parsedAmount) || !isFinite(parsedAmount) || parsedAmount <= 0) {
    errors.push('Amount must be a positive number.');
  }

  // Validate category: must be a non-empty string
  if (typeof category !== 'string' || category.trim() === '') {
    errors.push('Category is required.');
  }

  return { valid: errors.length === 0, errors };
}

/**
 * Validates a new custom category name against the existing category list.
 * Pure function — has no side effects and does not touch the DOM or state.
 *
 * @param {string}   name     - The proposed category name
 * @param {string[]} existing - The current list of category names
 * @returns {{ valid: boolean, error: string }}
 */
function validateCategory(name, existing) {
  // Reject empty or whitespace-only names
  if (typeof name !== 'string' || name.trim() === '') {
    return { valid: false, error: 'Category name is required.' };
  }

  // Reject duplicates — comparison is case-insensitive
  const normalised = name.trim().toLowerCase();
  const isDuplicate = existing.some(
    (cat) => cat.trim().toLowerCase() === normalised
  );
  if (isDuplicate) {
    return { valid: false, error: 'Category already exists.' };
  }

  return { valid: true, error: '' };
}

// ─── Transaction Mutation Functions ──────────────────────────────────────────

/**
 * Creates a new transaction, appends it to in-memory state, persists to
 * Local Storage, and re-renders the transaction list, balance, and chart.
 *
 * @param {string} name      - Item name
 * @param {number|string} amount - Monetary amount (will be parsed as float)
 * @param {string} category  - Category label
 */
function addTransaction(name, amount, category) {
  const transaction = {
    id:        crypto.randomUUID(),
    name,
    amount:    parseFloat(amount),
    category,
    createdAt: Date.now(),
  };

  state.transactions.push(transaction);
  Storage.save(Storage.KEYS.TRANSACTIONS, state.transactions);

  renderTransactionList(state.transactions);
  renderBalance(state.transactions, state.settings.spendingLimit);
  renderChart(state.transactions);
}

/**
 * Removes the transaction with the given `id` from in-memory state, persists
 * the updated list to Local Storage, and re-renders the transaction list,
 * balance display, and chart.
 *
 * @param {string} id - The `id` of the transaction to remove
 */
function deleteTransaction(id) {
  state.transactions = state.transactions.filter((tx) => tx.id !== id);
  Storage.save(Storage.KEYS.TRANSACTIONS, state.transactions);

  renderTransactionList(state.transactions);
  renderBalance(state.transactions, state.settings.spendingLimit);
  renderChart(state.transactions);
}

// ─── DOM Render Functions ─────────────────────────────────────────────────────

/**
 * Renders the transaction list into `<ul id="transaction-list">`.
 *
 * - Sorts a copy of `transactions` by descending `createdAt` (original array is NOT mutated).
 * - Fully rewrites the `<ul>` inner HTML on every call.
 * - Shows an empty-state message when the array is empty.
 *
 * Each `<li>` contains:
 *   - `data-id` attribute set to the transaction's id
 *   - `.item-name`     — item name
 *   - `.item-category` — category label
 *   - `.item-amount`   — amount formatted to 2 decimal places with a `$` prefix
 *   - `.delete-btn`    — delete button with aria-label "Delete transaction" and text "✕"
 *
 * @param {Array<{id: string, name: string, category: string, amount: number, createdAt: number}>} transactions
 */
function renderTransactionList(transactions) {
  const ul = document.getElementById('transaction-list');
  if (!ul) return;

  if (!transactions || transactions.length === 0) {
    ul.innerHTML = '<li class="empty-state">No expenses added yet.</li>';
    return;
  }

  // Sort a copy in descending createdAt order — do NOT mutate the original array
  const sorted = transactions.slice().sort((a, b) => b.createdAt - a.createdAt);

  ul.innerHTML = sorted
    .map(
      (tx) => `<li data-id="${tx.id}">
  <span class="item-name">${tx.name}</span>
  <span class="item-category">${tx.category}</span>
  <span class="item-amount">$${tx.amount.toFixed(2)}</span>
  <button class="delete-btn" aria-label="Delete transaction">✕</button>
</li>`
    )
    .join('');
}

/**
 * Updates `#balance-display` to show the current total balance.
 *
 * - Sets the element's text content to `Total: $<amount>` (2 decimal places).
 * - Adds the CSS class `over-limit` when `computeBalance(transactions) > spendingLimit`
 *   AND `spendingLimit > 0`; removes it in all other cases.
 *
 * @param {Array<{amount: number}>} transactions
 * @param {number} spendingLimit - The configured spending limit (0 means disabled)
 */
function renderBalance(transactions, spendingLimit) {
  const el = document.getElementById('balance-display');
  if (!el) return;

  const balance = computeBalance(transactions);
  el.textContent = `Total: $${balance.toFixed(2)}`;

  if (balance > spendingLimit && spendingLimit > 0) {
    el.classList.add('over-limit');
  } else {
    el.classList.remove('over-limit');
  }
}

/**
 * Populates the `<select id="category">` dropdown with the given category list.
 *
 * - Clears all existing `<option>` children before adding new ones.
 * - Appends one `<option>` per category string; `value` and text content both
 *   equal the category name.
 *
 * @param {string[]} categories - Array of category name strings
 */
function populateCategoryDropdown(categories) {
  const select = document.getElementById('category');
  if (!select) return;

  // Clear all existing options
  select.innerHTML = '';

  // Append one <option> per category
  categories.forEach((cat) => {
    const option = document.createElement('option');
    option.value = cat;
    option.textContent = cat;
    select.appendChild(option);
  });
}

// ─── Chart Component ──────────────────────────────────────────────────────────

/**
 * Module-level reference to the Chart.js instance.
 * Initialized once by `initChart()`; reused by `renderChart()`.
 * @type {Chart|null}
 */
let chart = null;

/**
 * Pie-chart color palette — one color per category segment.
 * Additional segments cycle back through the array.
 */
const CHART_COLORS = [
  '#FF6384',
  '#36A2EB',
  '#FFCE56',
  '#4BC0C0',
  '#9966FF',
  '#FF9F40',
  '#C9CBCF',
  '#E7E9ED',
];

/**
 * Instantiates a Chart.js pie chart on `<canvas id="expense-chart">` and
 * stores the instance in the module-level `chart` variable.
 *
 * - Wraps everything in a `try/catch`.
 * - On `ReferenceError` (Chart.js CDN failed to load) renders a human-readable
 *   fallback message inside `#chart-container` instead of throwing.
 *
 * @returns {void}
 */
function initChart() {
  try {
    const canvas = document.getElementById('expense-chart');
    if (!canvas) return;

    chart = new Chart(canvas, {
      type: 'pie',
      data: {
        labels: [],
        datasets: [
          {
            data: [],
            backgroundColor: CHART_COLORS,
          },
        ],
      },
      options: {
        responsive: true,
        plugins: {
          legend: {
            position: 'bottom',
          },
        },
      },
    });
  } catch (err) {
    if (err instanceof ReferenceError) {
      // Chart.js was not loaded (CDN failure) — show a user-friendly message
      const container = document.getElementById('chart-container');
      if (container) {
        container.textContent =
          'Chart unavailable — please check your internet connection.';
      }
    } else {
      // Re-throw unexpected errors so they aren't silently swallowed
      throw err;
    }
  }
}

/**
 * Updates the pie chart to reflect the current spending distribution.
 *
 * - When `transactions` is empty OR `chart` is null:
 *   Shows a placeholder message in `#chart-container` and, if the chart
 *   instance exists, clears its data so an empty chart is not displayed.
 * - Otherwise:
 *   Calls `computeCategoryTotals`, updates `chart.data.labels` and
 *   `chart.data.datasets[0].data` with the resulting categories and totals,
 *   then calls `chart.update()` to redraw.
 *
 * @param {Array<{category: string, amount: number}>} transactions
 * @returns {void}
 */
function renderChart(transactions) {
  const container = document.getElementById('chart-container');

  if (!transactions || transactions.length === 0) {
    // Show placeholder; clear existing chart data if the instance is live
    if (chart) {
      chart.data.labels = [];
      chart.data.datasets[0].data = [];
      chart.update();
    }
    if (container) {
      // Only set placeholder text when Chart.js is loaded (chart instance exists)
      // or when there is no fallback CDN error message already present
      const hasCdnError = container.textContent.includes('Chart unavailable');
      if (!hasCdnError) {
        container.dataset.placeholder = 'true';
        // Insert placeholder as a sibling element so the canvas is not removed
        let placeholder = container.querySelector('.chart-placeholder');
        if (!placeholder) {
          placeholder = document.createElement('p');
          placeholder.className = 'chart-placeholder';
          container.appendChild(placeholder);
        }
        placeholder.textContent = 'No data to display.';
        placeholder.style.display = '';
      }
    }
    return;
  }

  // Transactions exist — hide placeholder text if present
  if (container) {
    const placeholder = container.querySelector('.chart-placeholder');
    if (placeholder) {
      placeholder.style.display = 'none';
    }
  }

  if (!chart) return;

  // Compute per-category totals and update the chart
  const totals = computeCategoryTotals(transactions);
  const labels = Object.keys(totals);
  const data = labels.map((cat) => totals[cat]);

  chart.data.labels = labels;
  chart.data.datasets[0].data = data;
  chart.update();
}

// ─── Form Event Listeners ─────────────────────────────────────────────────────

/**
 * Resets all input fields in `#transaction-form` to their default empty state.
 *
 * @returns {void}
 */
function resetForm() {
  const form = document.getElementById('transaction-form');
  if (!form) return;
  form.reset();
}

/**
 * Attaches a `submit` event handler to `#transaction-form`.
 *
 * On submit:
 *  - Prevents default form submission.
 *  - Reads name, amount, and category field values.
 *  - Calls `validateForm(name, amount, category)`.
 *  - If invalid: writes joined error messages to `#form-error` and sets
 *    `aria-invalid="true"` on the fields that failed (item-name for name
 *    errors, amount for amount errors).
 *  - If valid: clears `#form-error`, removes `aria-invalid` from all fields,
 *    calls `addTransaction(name, amount, category)`, then calls `resetForm()`.
 *
 * @returns {void}
 */
function setupFormListeners() {
  const form = document.getElementById('transaction-form');
  if (!form) return;

  form.addEventListener('submit', (event) => {
    event.preventDefault();

    const name     = document.getElementById('item-name').value;
    const amount   = document.getElementById('amount').value;
    const category = document.getElementById('category').value;

    const { valid, errors } = validateForm(name, amount, category);

    const formError   = document.getElementById('form-error');
    const nameField   = document.getElementById('item-name');
    const amountField = document.getElementById('amount');

    if (!valid) {
      // Display all error messages joined by a space
      if (formError) {
        formError.textContent = errors.join(' ');
      }

      // Mark fields with aria-invalid based on which errors were raised
      const hasNameError   = errors.some((e) => e.toLowerCase().includes('name'));
      const hasAmountError = errors.some((e) => e.toLowerCase().includes('amount'));

      if (nameField)   nameField.setAttribute('aria-invalid',   hasNameError   ? 'true' : 'false');
      if (amountField) amountField.setAttribute('aria-invalid', hasAmountError ? 'true' : 'false');

      return;
    }

    // Valid submission — clear errors and proceed
    if (formError) formError.textContent = '';
    if (nameField)   nameField.removeAttribute('aria-invalid');
    if (amountField) amountField.removeAttribute('aria-invalid');

    addTransaction(name, amount, category);
    resetForm();
  });
}

// ─── Category Event Listeners ─────────────────────────────────────────────────

/**
 * Adds a custom category to in-memory state, persists it, and updates the
 * category dropdown.  Displays a validation error on failure and clears it
 * on success.
 *
 * @param {string} name - The proposed category name entered by the user
 * @returns {void}
 */
function addCategory(name) {
  const errorEl = document.getElementById('category-error');
  const { valid, error } = validateCategory(name, state.categories);

  if (!valid) {
    if (errorEl) errorEl.textContent = error;
    return;
  }

  // Success path
  state.categories.push(name);
  Storage.save(Storage.KEYS.CATEGORIES, state.categories);
  populateCategoryDropdown(state.categories);

  if (errorEl) errorEl.textContent = '';

  const input = document.getElementById('new-category');
  if (input) input.value = '';
}

/**
 * Attaches a `submit` event handler to `#category-form`.
 *
 * On submit:
 *  - Prevents default form submission.
 *  - Reads the value from `#new-category`.
 *  - Calls `addCategory(name)`.
 *
 * @returns {void}
 */
function setupCategoryListeners() {
  const form = document.getElementById('category-form');
  if (!form) return;

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const name = document.getElementById('new-category').value;
    addCategory(name);
  });
}

// ─── Delete Event Listener ────────────────────────────────────────────────────

/**
 * Attaches a single delegated `click` listener on `<ul id="transaction-list">`.
 *
 * Uses event delegation — one listener on the `<ul>` rather than per-item
 * listeners — so it works correctly even after the list is re-rendered.
 *
 * When a click fires:
 *  1. Checks whether the clicked element (or a closest ancestor) has
 *     `class="delete-btn"`.
 *  2. Reads the `data-id` attribute from the closest ancestor element that
 *     carries a `[data-id]` attribute (the `<li>`).
 *  3. Calls `deleteTransaction(id)` with the retrieved id.
 *
 * Requirements: 3.1, 3.2
 *
 * @returns {void}
 */
function setupDeleteListeners() {
  const list = document.getElementById('transaction-list');
  if (!list) return;

  list.addEventListener('click', (event) => {
    // Find the closest element with class "delete-btn" (handles clicks on child
    // elements inside the button, e.g. icon spans)
    const btn = event.target.closest('.delete-btn');
    if (!btn) return;

    // Walk up to the nearest ancestor (or self) that carries a data-id attribute
    const item = btn.closest('[data-id]');
    if (!item) return;

    const id = item.dataset.id;
    if (id) {
      deleteTransaction(id);
    }
  });
}

// ─── Spending Limit ───────────────────────────────────────────────────────────

/**
 * Validates and applies a new spending limit value.
 *
 * - Parses `value` as a float.
 * - Treats an empty string, NaN, or a negative number as `0` (no limit).
 * - Stores the result in `state.settings.spendingLimit`.
 * - Persists the value to Local Storage under `Storage.KEYS.LIMIT`.
 * - Re-renders the balance display so the over-limit highlight updates immediately.
 *
 * Requirements: 8.1, 8.4
 *
 * @param {string|number} value - The raw value from the spending-limit input
 * @returns {void}
 */
function setSpendingLimit(value) {
  const parsed = parseFloat(value);
  const limit = (!isNaN(parsed) && parsed >= 0) ? parsed : 0;

  state.settings.spendingLimit = limit;
  Storage.save(Storage.KEYS.LIMIT, state.settings.spendingLimit);
  renderBalance(state.transactions, state.settings.spendingLimit);
}

/**
 * Attaches `change` and `input` event handlers to `<input id="spending-limit">`.
 *
 * - `change` fires when the user leaves the field (blur / Enter key).
 * - `input`  fires on every keystroke for live updates.
 * Both handlers delegate to `setSpendingLimit`.
 *
 * Requirements: 8.1, 8.4
 *
 * @returns {void}
 */
function setupSpendingLimitListeners() {
  const input = document.getElementById('spending-limit');
  if (!input) return;

  const handler = (event) => setSpendingLimit(event.target.value);
  input.addEventListener('change', handler);
  input.addEventListener('input', handler);
}

// ─── Theme ────────────────────────────────────────────────────────────────────

/**
 * Applies `theme` to the document root and updates the `#theme-toggle` button
 * label so users always see what the toggle will switch to next.
 *
 * - Sets `data-theme="<theme>"` on `<html>` so CSS custom-property overrides
 *   kick in immediately without a page reload.
 * - Shows "🌙 Dark Mode"  when the current theme is `'light'` (clicking will
 *   switch to dark).
 * - Shows "☀️ Light Mode" when the current theme is `'dark'`  (clicking will
 *   switch to light).
 *
 * Requirements: 9.1, 9.2
 *
 * @param {'light'|'dark'} theme
 * @returns {void}
 */
function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);

  const btn = document.getElementById('theme-toggle');
  if (btn) {
    btn.textContent = theme === 'light' ? '🌙 Dark Mode' : '☀️ Light Mode';
  }
}

/**
 * Flips the current theme between `'light'` and `'dark'`, persists the new
 * value to Local Storage, and applies it to the document.
 *
 * Requirements: 9.1, 9.2, 9.3
 *
 * @returns {void}
 */
function toggleTheme() {
  state.settings.theme = state.settings.theme === 'light' ? 'dark' : 'light';
  Storage.save(Storage.KEYS.THEME, state.settings.theme);
  applyTheme(state.settings.theme);
}

/**
 * Attaches a `click` handler to `<button id="theme-toggle">` that delegates
 * to `toggleTheme()`.
 *
 * Requirements: 9.1
 *
 * @returns {void}
 */
function setupThemeListeners() {
  const btn = document.getElementById('theme-toggle');
  if (!btn) return;

  btn.addEventListener('click', toggleTheme);
}

// ─── App Initialisation ───────────────────────────────────────────────────────

/**
 * Bootstraps the application.
 *
 * 1. Loads all four persisted keys from Local Storage, falling back to safe
 *    defaults when a key is absent or its stored JSON is corrupt.
 * 2. If transactions or categories could not be parsed (Storage.load returned
 *    null due to a parse error), inserts an informational banner at the top of
 *    <body> so the user knows they are starting fresh.
 * 3. Assigns the loaded (or default) values to the in-memory state.
 * 4. Calls all render functions to bring the DOM up to date.
 * 5. Calls all setup functions to attach event listeners.
 * 6. Reflects the saved spending limit in the #spending-limit input.
 *
 * Requirements: 6.3, 6.4, 7.5, 8.5, 9.4, 9.5
 *
 * @returns {void}
 */
function initApp() {
  // ── 1. Load persisted values ──────────────────────────────────────────────
  const savedTransactions = Storage.load(Storage.KEYS.TRANSACTIONS);
  const savedCategories   = Storage.load(Storage.KEYS.CATEGORIES);
  const savedLimit        = Storage.load(Storage.KEYS.LIMIT);
  const savedTheme        = Storage.load(Storage.KEYS.THEME);

  // ── 2. Banner when transactions or categories could not be parsed ──────────
  //   Storage.load() returns null both when a key is simply absent AND when the
  //   stored value is corrupt JSON.  We only want the banner in the error case
  //   (corrupt data), which we detect by checking whether the raw string exists
  //   in localStorage but parse still returned null.
  const rawTransactions = (() => {
    try { return localStorage.getItem(Storage.KEYS.TRANSACTIONS); } catch (_) { return null; }
  })();
  const rawCategories = (() => {
    try { return localStorage.getItem(Storage.KEYS.CATEGORIES); } catch (_) { return null; }
  })();

  const transactionsParseError = rawTransactions !== null && savedTransactions === null;
  const categoriesParseError   = rawCategories   !== null && savedCategories   === null;

  if (transactionsParseError || categoriesParseError) {
    // Insert or reuse a banner element at the very top of <body>
    let banner = document.getElementById('data-load-error-banner');
    if (!banner) {
      banner = document.createElement('div');
      banner.id = 'data-load-error-banner';
      banner.setAttribute('role', 'status');
      banner.style.cssText = [
        'background:#fff3cd',
        'color:#856404',
        'border:1px solid #ffc107',
        'border-radius:4px',
        'padding:0.75rem 1rem',
        'margin-bottom:1rem',
        'font-size:0.95rem',
      ].join(';');
      document.body.insertBefore(banner, document.body.firstChild);
    }
    banner.textContent =
      'Your saved data could not be loaded. Starting with a fresh session.';
  }

  // ── 3. Assign to state (null-coalesce to defaults) ────────────────────────
  state.transactions            = savedTransactions ?? [];
  state.categories              = savedCategories   ?? ['Food', 'Transport', 'Fun'];
  state.settings.spendingLimit  = savedLimit        ?? 0;
  state.settings.theme          = savedTheme        ?? 'light';

  // ── 4. Render DOM from state ──────────────────────────────────────────────
  populateCategoryDropdown(state.categories);
  renderTransactionList(state.transactions);
  renderBalance(state.transactions, state.settings.spendingLimit);
  initChart();
  renderChart(state.transactions);
  applyTheme(state.settings.theme);

  // ── 5. Attach event listeners ─────────────────────────────────────────────
  setupFormListeners();
  setupCategoryListeners();
  setupDeleteListeners();
  setupSpendingLimitListeners();
  setupThemeListeners();

  // ── 6. Reflect saved spending limit in the input field ────────────────────
  const limitInput = document.getElementById('spending-limit');
  if (limitInput) {
    limitInput.value = state.settings.spendingLimit;
  }
}

// Wire initApp to the DOMContentLoaded event so it runs once the HTML is ready.
document.addEventListener('DOMContentLoaded', initApp);
