# Design Document

## Overview

The Personal Expense Tracker is a single-page, client-side web application delivered as a set of static files (one HTML, one CSS, one JS). It runs entirely in the browser with no server or build step. Users record expense transactions, review them in a live-updating list, monitor their total balance, visualize category spending in a pie chart, set a spending limit for visual alerts, define custom categories, and persist all data via the browser's Local Storage API. A dark/light mode toggle rounds out the feature set.

The design is intentionally flat: no frameworks, no bundler, no module system beyond what a modern browser's native ES module support provides (or a single script file). All state lives in memory as a plain JavaScript array and a settings object; the Local Storage layer is a thin serialization wrapper around that in-memory state.

## Architecture

The application follows a **unidirectional data-flow** pattern within a single JS file:

```
User Interaction
       │
       ▼
  Event Handler  ──▶  State Mutation (in-memory arrays/objects)
                              │
                    ┌─────────┼─────────┐
                    ▼         ▼         ▼
              Persist      Render     Render
            (Storage)    (DOM/List)  (Chart)
```

There is no virtual DOM and no reactive framework. Each mutating operation (add transaction, delete transaction, set limit, add category, toggle theme) calls:
1. A pure **business-logic function** that validates/transforms data.
2. A **Storage.save()** call.
3. One or more **render functions** that rewrite the relevant DOM subtrees and redraw the chart.

This keeps the code predictable: every state change is explicit, and the render functions are always driven from the canonical in-memory state rather than from diffing.

```mermaid
graph TD
    HTML[index.html] -->|loads| CSS[css/style.css]
    HTML -->|loads| JS[js/app.js]
    JS --> State[In-Memory State\n transactions[]\n categories[]\n settings{}]
    State --> Storage[Local Storage\n transactions\n categories\n spending_limit\n theme]
    State --> DOMRender[DOM Render\n TransactionList\n BalanceDisplay\n AlertHighlight]
    State --> ChartRender[Chart Render\n Chart.js PieChart]
```

### File Structure

```
index.html          ← single HTML entry point
css/
  style.css         ← all styles (layout, themes, components)
js/
  app.js            ← all application logic
```

Chart.js is loaded via a CDN `<script>` tag in `index.html`; it is the only external dependency.

## Components and Interfaces

All components are HTML sections controlled by `app.js`. There are no custom element classes; each "component" is a render function plus an event-listener setup function.

### Input Form Component

**HTML structure**: A `<form id="transaction-form">` containing:
- `<input type="text" id="item-name">` — item name
- `<input type="number" id="amount" min="0" step="0.01">` — amount
- `<select id="category">` — category dropdown (populated dynamically)
- `<button type="submit">` — submit button
- `<div id="form-error">` — validation error container

**Interface (functions in app.js)**:
```
setupFormListeners()          → void
  Attaches submit handler; calls validateForm() then addTransaction()

validateForm(name, amount, category) → { valid: boolean, errors: string[] }
  Pure function. Returns false + error list when any field is empty or amount ≤ 0.

addTransaction(name, amount, category) → void
  Mutates state.transactions, persists, re-renders list, balance, chart.

resetForm()                   → void
  Clears all input fields to default empty state.
```

### Custom Category Component

**HTML structure**: A secondary `<form id="category-form">` with:
- `<input type="text" id="new-category">` — custom category name
- `<button type="submit">` — add category button
- `<div id="category-error">` — validation error container

**Interface**:
```
setupCategoryListeners()      → void
addCategory(name)             → void
  Validates (non-empty, non-duplicate), mutates state.categories, persists, re-populates dropdown.

validateCategory(name, existing[]) → { valid: boolean, error: string }
  Pure function.
```

### Transaction List Component

**HTML structure**: `<ul id="transaction-list">` inside a scrollable container `<div id="list-container">`.

Each list item rendered as:
```html
<li data-id="{id}">
  <span class="item-name">{name}</span>
  <span class="item-category">{category}</span>
  <span class="item-amount">{amount}</span>
  <button class="delete-btn" aria-label="Delete transaction">✕</button>
</li>
```

**Interface**:
```
renderTransactionList(transactions[]) → void
  Fully rewrites the <ul> inner HTML. Displays empty-state message when array is empty.

setupDeleteListeners()        → void
  Attaches a single delegated click listener on <ul> that reads data-id.

deleteTransaction(id)         → void
  Mutates state.transactions, persists, re-renders list, balance, chart.
```

### Balance Display Component

**HTML structure**: `<div id="balance-display">` at the top of the viewport.

**Interface**:
```
renderBalance(transactions[], spendingLimit) → void
  Computes sum, updates text content, applies/removes "over-limit" CSS class.

computeBalance(transactions[]) → number
  Pure function. Returns sum of all transaction amounts.
```

### Spending Limit Component

**HTML structure**: `<input type="number" id="spending-limit">` with a label, inside a settings section.

**Interface**:
```
setupSpendingLimitListeners() → void
setSpendingLimit(value)       → void
  Validates (non-negative number), persists, calls renderBalance().
```

### Chart Component

**HTML structure**: `<canvas id="expense-chart">` wrapped in `<div id="chart-container">`.

**Interface**:
```
initChart()                   → Chart (Chart.js instance)
  Creates a pie chart with no data. Called once on app init.

renderChart(transactions[])   → void
  Recomputes per-category totals, updates chart.data.labels and chart.data.datasets[0].data,
  calls chart.update(). Shows placeholder text when transactions is empty.

computeCategoryTotals(transactions[]) → { [category]: number }
  Pure function. Groups and sums amounts by category.
```

### Theme Toggle Component

**HTML structure**: `<button id="theme-toggle">` (icon or text label).

**Interface**:
```
setupThemeListeners()         → void
applyTheme(theme)             → void
  Sets data-theme attribute on <html> element. CSS handles all visual changes via attribute selector.

toggleTheme()                 → void
  Reads current theme from state.settings.theme, flips it, persists, calls applyTheme().
```

### Storage Module

Thin wrapper; all keys are constants.

```
Storage.save(key, value)      → void   // JSON.stringify + localStorage.setItem
Storage.load(key)             → any    // localStorage.getItem + JSON.parse; returns null on error
Storage.KEYS = {
  TRANSACTIONS: 'pet_transactions',
  CATEGORIES:   'pet_categories',
  LIMIT:        'pet_spending_limit',
  THEME:        'pet_theme'
}
```

### App Initialization

```
initApp() → void
  1. Load transactions from Storage (default [])
  2. Load categories from Storage (default ['Food','Transport','Fun'])
  3. Load spending limit from Storage (default 0)
  4. Load theme from Storage (default 'light')
  5. Populate category dropdown
  6. renderTransactionList()
  7. renderBalance()
  8. initChart() then renderChart()
  9. applyTheme()
 10. Setup all event listeners
```

## Data Models

All data is stored in Local Storage as JSON-serialized structures.

### Transaction

```js
{
  id:        string,   // crypto.randomUUID() or Date.now().toString()
  name:      string,   // item name, non-empty
  amount:    number,   // positive float, stored as number
  category:  string,   // must exist in categories[]
  createdAt: number    // Date.now() timestamp, used for reverse-chronological sort
}
```

### Category

```js
string  // plain string label, e.g. "Food"
```

Stored as `string[]` in Local Storage under `pet_categories`. Default value: `['Food', 'Transport', 'Fun']`.

### Settings

Stored as individual Local Storage keys (not a single object) for independent updates:

| Key | Type | Default |
|-----|------|---------|
| `pet_spending_limit` | `number` | `0` (disabled when 0) |
| `pet_theme` | `'light' \| 'dark'` | `'light'` |

### In-Memory State

```js
const state = {
  transactions: Transaction[],   // source of truth; sorted descending by createdAt at render time
  categories:   string[],        // includes defaults + custom
  settings: {
    spendingLimit: number,
    theme: 'light' | 'dark'
  }
};
```


## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Valid transaction submission grows the list by exactly one

*For any* existing transactions array and any valid input triple (non-empty name, positive amount, existing category), calling `addTransaction(name, amount, category)` must produce a transactions array whose length is exactly one greater than before, and whose newest entry has name, amount, and category equal to the provided inputs.

**Validates: Requirements 1.3**

---

### Property 2: Invalid input is fully rejected

*For any* input triple where at least one field is invalid (name is empty or whitespace-only, amount is zero or negative, category is empty), `validateForm(name, amount, category)` must return `valid: false` with a non-empty errors array, and the transactions array must be identical to its pre-call state.

**Validates: Requirements 1.4**

---

### Property 3: Transaction list rendering is complete and ordered

*For any* non-empty transactions array, `renderTransactionList(transactions)` must produce a list in which (a) every transaction's name, formatted amount, and category appear in its corresponding list item, (b) each list item contains a delete button, and (c) the items are ordered strictly by descending `createdAt` timestamp.

**Validates: Requirements 2.1, 2.2, 3.1**

---

### Property 4: Balance is exactly the arithmetic sum of amounts

*For any* array of transactions (including an empty array), `computeBalance(transactions)` must return a value numerically equal to the sum of all `amount` fields across every transaction in the array.

**Validates: Requirements 4.1, 4.3, 4.4**

---

### Property 5: Category totals correctly partition spending

*For any* transactions array, `computeCategoryTotals(transactions)` must return an object in which every distinct category present in the array appears as a key, the value for each key equals the sum of amounts of all transactions in that category, and no key appears whose category is absent from the input array.

**Validates: Requirements 5.1**

---

### Property 6: State mutations are durably round-tripped through storage

*For any* sequence of add-transaction, delete-transaction, add-category, and set-spending-limit operations applied to any initial state, the values returned by `Storage.load(TRANSACTIONS)`, `Storage.load(CATEGORIES)`, and `Storage.load(LIMIT)` must always be deep-equal to the current in-memory `state.transactions`, `state.categories`, and `state.settings.spendingLimit` after each operation completes.

**Validates: Requirements 6.1, 6.2, 7.4, 8.4**

---

### Property 7: App initialization fully restores any previously saved state

*For any* combination of a transactions array, a categories array, and a spending limit value serialized into mock Local Storage before `initApp()` is called, after initialization `state.transactions`, `state.categories`, and `state.settings.spendingLimit` must deep-equal the stored values, and the DOM must reflect them (list items, balance text, dropdown options).

**Validates: Requirements 6.3, 7.5, 8.5**

---

### Property 8: Spending limit warning class tracks the balance-to-limit relationship

*For any* transactions array and any non-negative spending limit value, `renderBalance(transactions, spendingLimit)` must add the over-limit CSS class to the balance element if and only if `computeBalance(transactions) > spendingLimit` and `spendingLimit > 0`; in all other cases the class must be absent.

**Validates: Requirements 8.2, 8.3**

---

### Property 9: Category validation correctly accepts and rejects inputs

*For any* categories array and any candidate name, `validateCategory(name, categories)` must return `valid: false` when the name is empty, consists entirely of whitespace, or already exists in the categories array (case-insensitively), and must return `valid: true` for all other non-empty names.

**Validates: Requirements 7.2, 7.3**

---

### Property 10: Delete removes exactly the targeted transaction

*For any* transactions array containing at least one entry and any `id` belonging to that array, `deleteTransaction(id)` must produce a transactions array that (a) contains no entry with the given `id` and (b) contains all other entries unchanged.

**Validates: Requirements 3.2**

## Error Handling

### Local Storage Unavailability

`Storage.load(key)` wraps `localStorage.getItem` and `JSON.parse` in a `try/catch`. On any error it returns `null`. `initApp()` treats a `null` result as the default value for each key (empty transactions array, default categories, zero limit, light theme) and renders a dismissible informational banner:

```
"Your saved data could not be loaded. Starting with a fresh session."
```

No data is written until the user performs a new action (which will attempt a fresh `Storage.save()`).

### Form Validation Errors

`validateForm()` returns a structured error object. The form's submit handler maps each error to a human-readable string displayed in `#form-error`. Errors are cleared on the next submit attempt. Fields with errors receive an `aria-invalid="true"` attribute and a red border via CSS.

### Category Validation Errors

`validateCategory()` returns a single error string displayed in `#category-error`. Duplicate detection is case-insensitive to prevent near-duplicate entries like "food" and "Food".

### Numeric Inputs

The amount field uses `type="number"` with `min="0.01"` and `step="0.01"`. Browser-native validation supplements JavaScript validation. The spending limit uses `type="number"` with `min="0"`; a value of `0` is treated as "no limit" (alert disabled).

### Chart.js Load Failure

If the Chart.js CDN script fails to load, `initChart()` catches the resulting `ReferenceError` and renders a text message inside `#chart-container` informing the user that the chart is unavailable.

## Testing Strategy

### Unit / Example-Based Tests

Focused on specific behaviors, edge cases, and integration points between modules. The test file is `js/app.test.js` (or equivalent), run with a test runner such as Vitest or Jest (dev-only; not shipped).

Key example-based tests:

- Form renders with correct input types and default category options (Req 1.1, 1.2)
- Submitting a valid form resets all fields to empty (Req 1.5)
- Empty transaction list shows empty-state message (Req 2.4)
- Chart shows placeholder when no transactions exist (Req 5.5)
- Local Storage parse error on init produces empty state and error banner (Req 6.4)
- Theme toggle switches data-theme attribute between "light" and "dark" (Req 9.2)
- App defaults to light theme when no preference is stored (Req 9.5)
- Spending limit input exists in DOM with `type="number"` (Req 8.1)

### Property-Based Tests

Uses **fast-check** (JavaScript property-based testing library). Each test runs a minimum of 100 iterations. Tests are tagged with their design property for traceability.

| Property | Tag |
|----------|-----|
| Property 1 | `Feature: personal-expense-tracker, Property 1: valid transaction submission grows the list by exactly one` |
| Property 2 | `Feature: personal-expense-tracker, Property 2: invalid input is fully rejected` |
| Property 3 | `Feature: personal-expense-tracker, Property 3: transaction list rendering is complete and ordered` |
| Property 4 | `Feature: personal-expense-tracker, Property 4: balance is exactly the arithmetic sum of amounts` |
| Property 5 | `Feature: personal-expense-tracker, Property 5: category totals correctly partition spending` |
| Property 6 | `Feature: personal-expense-tracker, Property 6: state mutations are durably round-tripped through storage` |
| Property 7 | `Feature: personal-expense-tracker, Property 7: app initialization fully restores any previously saved state` |
| Property 8 | `Feature: personal-expense-tracker, Property 8: spending limit warning class tracks the balance-to-limit relationship` |
| Property 9 | `Feature: personal-expense-tracker, Property 9: category validation correctly accepts and rejects inputs` |
| Property 10 | `Feature: personal-expense-tracker, Property 10: delete removes exactly the targeted transaction` |

**Generators needed:**
- `arbitraryTransaction` — generates `{ id, name, amount, category, createdAt }` with non-empty name, positive amount, category from a fixed set
- `arbitraryTransactions` — array of `arbitraryTransaction` with unique ids and distinct `createdAt` values
- `arbitraryCategories` — non-empty array of unique non-empty strings
- `arbitrarySpendingLimit` — non-negative float

**Property tests for pure functions** (no DOM, no Storage mock needed):
- Properties 2, 4, 5, 8, 9

**Property tests requiring DOM mock** (jsdom):
- Properties 1, 3

**Property tests requiring Storage mock**:
- Properties 6, 7

### Manual / Cross-Browser Tests

- Scrollable list layout does not break page layout (Req 2.3)
- Balance display is visually at top of viewport (Req 4.2)
- Dark mode applies correct color scheme to all UI components (Req 9.2)
- Chart segments are visually proportional (Req 5.1 chart rendering)
- Application opens from `file://` protocol in Chrome, Firefox, Edge, Safari (Req 10.4, 10.5)
- Lighthouse performance audit confirms load time under 3 seconds (Req 10.6)
