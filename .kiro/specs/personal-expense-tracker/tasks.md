# Implementation Plan: Personal Expense Tracker

## Overview

Implement a single-page, client-side web application using HTML, CSS, and Vanilla JavaScript. The app follows a unidirectional data-flow pattern: user interactions trigger event handlers that mutate an in-memory state object, persist changes to Local Storage, then re-render the DOM and chart from that state. No build tools or frameworks are required.

## Tasks

- [x] 1. Create the project file structure and HTML skeleton
  - Create `index.html` at the workspace root with the full document skeleton
  - Add the `<head>` block: charset, viewport meta, title, link to `css/style.css`, Chart.js CDN `<script>` tag (defer)
  - Add the top-level layout sections: balance display, spending-limit input, transaction form, custom-category form, transaction list container, and chart canvas
  - Assign all required IDs: `balance-display`, `spending-limit`, `transaction-form`, `item-name`, `amount`, `category`, `form-error`, `category-form`, `new-category`, `category-error`, `list-container`, `transaction-list`, `expense-chart`, `chart-container`, `theme-toggle`
  - Add the `<script src="js/app.js" defer>` tag at the bottom of `<body>`
  - Create empty placeholder files `css/style.css` and `js/app.js`
  - _Requirements: 10.1, 10.2, 10.3, 10.4_

- [x] 2. Implement the Storage module
  - [x] 2.1 Write the `Storage` module in `js/app.js`
    - Define the `Storage.KEYS` constant object with keys `TRANSACTIONS`, `CATEGORIES`, `LIMIT`, and `THEME` mapped to string values `pet_transactions`, `pet_categories`, `pet_spending_limit`, `pet_theme`
    - Implement `Storage.save(key, value)`: calls `JSON.stringify` then `localStorage.setItem`; wraps in `try/catch` and silently swallows errors
    - Implement `Storage.load(key)`: calls `localStorage.getItem` then `JSON.parse`; returns `null` on any error (missing key, parse failure, quota exceeded)
    - _Requirements: 6.1, 6.2, 6.3, 6.4_

  - [x] 2.2 Write property test for Storage round-trip (Property 6)
    - **Property 6: State mutations are durably round-tripped through storage**
    - **Validates: Requirements 6.1, 6.2, 7.4, 8.4**
    - Use fast-check to generate sequences of add/delete/category/limit operations; after each operation assert that `Storage.load(key)` deep-equals the in-memory state

- [x] 3. Implement in-memory state and pure business-logic functions
  - [x] 3.1 Define the in-memory `state` object and pure helper functions
    - Declare `const state = { transactions: [], categories: ['Food', 'Transport', 'Fun'], settings: { spendingLimit: 0, theme: 'light' } }`
    - Implement `computeBalance(transactions)`: returns the numeric sum of all `transaction.amount` values; returns `0` for an empty array
    - Implement `computeCategoryTotals(transactions)`: returns a plain object mapping each distinct category string to the sum of its transaction amounts; returns `{}` for an empty array
    - _Requirements: 4.1, 5.1_

  - [x] 3.2 Write property test for `computeBalance` (Property 4)
    - **Property 4: Balance is exactly the arithmetic sum of amounts**
    - **Validates: Requirements 4.1, 4.3, 4.4**

  - [x] 3.3 Write property test for `computeCategoryTotals` (Property 5)
    - **Property 5: Category totals correctly partition spending**
    - **Validates: Requirements 5.1**

  - [x] 3.4 Implement `validateForm(name, amount, category)`
    - Pure function: returns `{ valid: boolean, errors: string[] }`
    - Returns `valid: false` with descriptive errors when name is empty/whitespace-only, amount is not a positive number, or category is empty
    - Returns `valid: true` with empty errors array when all fields pass
    - _Requirements: 1.4_

  - [x] 3.5 Write property test for `validateForm` (Property 2)
    - **Property 2: Invalid input is fully rejected**
    - **Validates: Requirements 1.4**

  - [x] 3.6 Implement `validateCategory(name, existing)`
    - Pure function: returns `{ valid: boolean, error: string }`
    - Returns `valid: false` when name is empty, whitespace-only, or already exists in `existing` (case-insensitive comparison)
    - Returns `valid: true` for all other non-empty, non-duplicate names
    - _Requirements: 7.2, 7.3_

  - [x] 3.7 Write property test for `validateCategory` (Property 9)
    - **Property 9: Category validation correctly accepts and rejects inputs**
    - **Validates: Requirements 7.2, 7.3**

- [x] 4. Implement transaction mutation functions
  - [x] 4.1 Implement `addTransaction(name, amount, category)`
    - Create a new transaction object: `{ id: crypto.randomUUID(), name, amount: parseFloat(amount), category, createdAt: Date.now() }`
    - Push to `state.transactions`, call `Storage.save(TRANSACTIONS, state.transactions)`, then call `renderTransactionList`, `renderBalance`, and `renderChart`
    - _Requirements: 1.3, 6.1_

  - [x] 4.2 Write property test for `addTransaction` (Property 1)
    - **Property 1: Valid transaction submission grows the list by exactly one**
    - **Validates: Requirements 1.3**

  - [x] 4.3 Implement `deleteTransaction(id)`
    - Filter `state.transactions` to remove the entry with matching `id`, update `state.transactions`, call `Storage.save(TRANSACTIONS, state.transactions)`, then call `renderTransactionList`, `renderBalance`, and `renderChart`
    - _Requirements: 3.2, 3.3, 3.4, 6.2_

  - [x] 4.4 Write property test for `deleteTransaction` (Property 10)
    - **Property 10: Delete removes exactly the targeted transaction**
    - **Validates: Requirements 3.2**

- [x] 5. Implement DOM render functions
  - [x] 5.1 Implement `renderTransactionList(transactions)`
    - Sort `transactions` by descending `createdAt` before rendering
    - Fully rewrite `<ul id="transaction-list">` inner HTML
    - Each `<li>` includes `data-id`, spans for name/category/amount, and a delete button with `class="delete-btn"` and `aria-label="Delete transaction"`
    - Display an empty-state message inside the `<ul>` when `transactions` is empty
    - _Requirements: 2.1, 2.2, 2.4, 3.1_

  - [x] 5.2 Write property test for `renderTransactionList` (Property 3)
    - **Property 3: Transaction list rendering is complete and ordered**
    - **Validates: Requirements 2.1, 2.2, 3.1**
    - Requires jsdom environment; assert each transaction's name, amount, and category appear in the correct `<li>`, items are in descending `createdAt` order, and each item has a delete button

  - [x] 5.3 Implement `renderBalance(transactions, spendingLimit)`
    - Compute balance with `computeBalance`; update `#balance-display` text content
    - Add CSS class `over-limit` to `#balance-display` if `computeBalance > spendingLimit && spendingLimit > 0`; remove it otherwise
    - _Requirements: 4.1, 4.3, 4.4, 8.2, 8.3_

  - [x] 5.4 Write property test for `renderBalance` (Property 8)
    - **Property 8: Spending limit warning class tracks the balance-to-limit relationship**
    - **Validates: Requirements 8.2, 8.3**

  - [x] 5.5 Implement `populateCategoryDropdown(categories)`
    - Clears all existing `<option>` children from `#category`, then appends one `<option>` per category string with matching `value` and text content
    - _Requirements: 1.2, 7.2_

- [x] 6. Implement the Chart component
  - [x] 6.1 Implement `initChart()` and `renderChart(transactions)`
    - `initChart()`: instantiates a Chart.js pie chart on `#expense-chart` with empty labels and data; wraps in `try/catch` to handle CDN load failure — on `ReferenceError` renders a fallback text message inside `#chart-container`; stores the instance in a module-level variable
    - `renderChart(transactions)`: calls `computeCategoryTotals`, updates `chart.data.labels` and `chart.data.datasets[0].data`, calls `chart.update()`; when `transactions` is empty, displays a placeholder message and clears chart data
    - _Requirements: 5.1, 5.2, 5.3, 5.4, 5.5_

- [x] 7. Implement event listeners and remaining mutation functions
  - [x] 7.1 Implement `setupFormListeners()` and `resetForm()`
    - `setupFormListeners()`: attaches a `submit` handler on `#transaction-form`; on submit, calls `validateForm`; if invalid, populates `#form-error` and sets `aria-invalid="true"` on failing fields; if valid, clears errors, calls `addTransaction`, then `resetForm`
    - `resetForm()`: resets all input fields in `#transaction-form` to their default empty state
    - _Requirements: 1.1, 1.3, 1.4, 1.5_

  - [x] 7.2 Implement `setupCategoryListeners()` and `addCategory(name)`
    - `setupCategoryListeners()`: attaches a `submit` handler on `#category-form`
    - `addCategory(name)`: calls `validateCategory`; on failure writes to `#category-error`; on success pushes to `state.categories`, calls `Storage.save(CATEGORIES, state.categories)`, calls `populateCategoryDropdown`, and clears the input field
    - _Requirements: 7.1, 7.2, 7.3, 7.4_

  - [x] 7.3 Implement `setupDeleteListeners()`
    - Attaches a single delegated `click` listener on `#transaction-list`; reads `data-id` from the closest `[data-id]` ancestor of the clicked delete button; calls `deleteTransaction(id)`
    - _Requirements: 3.1, 3.2_

  - [x] 7.4 Implement `setupSpendingLimitListeners()` and `setSpendingLimit(value)`
    - `setupSpendingLimitListeners()`: attaches a `change` (or `input`) handler on `#spending-limit`
    - `setSpendingLimit(value)`: validates that value is a non-negative number (treats empty/NaN as `0`), updates `state.settings.spendingLimit`, calls `Storage.save(LIMIT, state.settings.spendingLimit)`, then calls `renderBalance`
    - _Requirements: 8.1, 8.4_

  - [x] 7.5 Implement `setupThemeListeners()`, `applyTheme(theme)`, and `toggleTheme()`
    - `applyTheme(theme)`: sets `document.documentElement.setAttribute('data-theme', theme)`
    - `toggleTheme()`: flips `state.settings.theme` between `'light'` and `'dark'`, calls `Storage.save(THEME, state.settings.theme)`, calls `applyTheme`
    - `setupThemeListeners()`: attaches a `click` handler on `#theme-toggle` that calls `toggleTheme`
    - _Requirements: 9.1, 9.2, 9.3_

- [x] 8. Implement `initApp()` and wire everything together
  - [x] 8.1 Implement `initApp()` and invoke it on `DOMContentLoaded`
    - Load all four keys from Storage with their defaults (`[]`, `['Food','Transport','Fun']`, `0`, `'light'`)
    - If any load returns `null` due to a parse error, display the informational banner `"Your saved data could not be loaded. Starting with a fresh session."` and use defaults
    - Assign loaded values to `state.transactions`, `state.categories`, `state.settings.spendingLimit`, `state.settings.theme`
    - Call `populateCategoryDropdown`, `renderTransactionList`, `renderBalance`, `initChart`, `renderChart`, `applyTheme`
    - Call all five `setup*Listeners` functions
    - Attach `document.addEventListener('DOMContentLoaded', initApp)`
    - _Requirements: 6.3, 6.4, 7.5, 8.5, 9.4, 9.5_

  - [x] 8.2 Write property test for `initApp` (Property 7)
    - **Property 7: App initialization fully restores any previously saved state**
    - **Validates: Requirements 6.3, 7.5, 8.5**
    - Requires Storage mock and jsdom; generate arbitrary saved state, call `initApp()`, assert `state` and DOM reflect the stored values

- [x] 9. Checkpoint — Verify core functionality end-to-end
  - Ensure all tests pass, ask the user if questions arise.

- [x] 10. Implement CSS — layout, components, and theming
  - Write all styles in `css/style.css`
  - Define CSS custom properties for colors on `:root` (light theme) and `[data-theme="dark"]` overrides
  - Style `#balance-display` at top of viewport with a prominent font; add `.over-limit` rule applying a warning color (e.g., red/orange)
  - Style `#list-container` with a fixed max-height and `overflow-y: auto` so the transaction list scrolls without affecting page layout
  - Style the transaction form, category form, and spending-limit input for usability
  - Style each `<li>` in `#transaction-list` to show name, category, amount, and delete button inline
  - Style `#chart-container` to be responsive; ensure the canvas does not overflow
  - Style the `#theme-toggle` button
  - _Requirements: 2.3, 4.2, 8.2, 9.2, 10.1, 10.2_

- [x] 11. Final checkpoint — Ensure all tests pass and the app opens from the file system
  - Ensure all tests pass, ask the user if questions arise.

## Notes

- Tasks marked with `*` are optional and can be skipped for a faster MVP
- Each task references specific requirements for traceability
- Property-based tests use **fast-check**; unit tests use **Vitest** or **Jest** (dev-only, not shipped)
- Checkpoints ensure incremental validation at logical milestones
- The spending limit value of `0` is treated as "no limit" (over-limit alert disabled)
- Chart.js is the only external runtime dependency; all other logic is pure Vanilla JS

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1"] },
    { "id": 1, "tasks": ["2.1"] },
    { "id": 2, "tasks": ["2.2", "3.1"] },
    { "id": 3, "tasks": ["3.2", "3.3", "3.4", "3.6"] },
    { "id": 4, "tasks": ["3.5", "3.7", "4.1", "4.3"] },
    { "id": 5, "tasks": ["4.2", "4.4", "5.1", "5.3", "5.5"] },
    { "id": 6, "tasks": ["5.2", "5.4", "6.1"] },
    { "id": 7, "tasks": ["7.1", "7.2", "7.3", "7.4", "7.5"] },
    { "id": 8, "tasks": ["8.1"] },
    { "id": 9, "tasks": ["8.2"] },
    { "id": 10, "tasks": ["9"] },
    { "id": 11, "tasks": ["10"] },
    { "id": 12, "tasks": ["11"] }
  ]
}
```
