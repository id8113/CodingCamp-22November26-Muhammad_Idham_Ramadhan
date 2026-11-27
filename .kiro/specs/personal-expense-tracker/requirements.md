# Requirements Document

## Introduction

The Personal Expense Tracker is a client-side web application built with HTML, CSS, and Vanilla JavaScript. It allows users to record personal financial transactions, categorize spending, view a running total balance, and visualize expenditure distribution through a pie chart. All data persists in the browser's Local Storage with no backend server required. The application supports dark/light mode, custom spending categories, and spending limit alerts.

## Glossary

- **App**: The Personal Expense Tracker web application.
- **Transaction**: A single expense record consisting of an item name, monetary amount, and category.
- **Transaction_List**: The scrollable UI component that displays all recorded transactions.
- **Input_Form**: The UI form component used to enter and submit new transactions.
- **Category**: A label that classifies a transaction (e.g., Food, Transport, Fun, or a user-defined custom category).
- **Balance_Display**: The UI component at the top of the page that shows the computed total of all transaction amounts.
- **Chart**: The pie chart component that visualizes spending distribution by category using Chart.js or an equivalent library.
- **Storage**: The browser's Local Storage API used to persist all transaction and settings data client-side.
- **Spending_Limit**: A user-configured monetary threshold above which the App visually highlights overspending.
- **Theme**: The visual color scheme of the App, either dark mode or light mode.

## Requirements

### Requirement 1: Transaction Input

**User Story:** As a user, I want to fill out a form with item name, amount, and category so that I can record a new expense transaction.

#### Acceptance Criteria

1. THE Input_Form SHALL provide a text field for the item name, a numeric field for the amount, and a dropdown selector for the category.
2. THE Input_Form SHALL populate the category dropdown with at least the default options: Food, Transport, and Fun.
3. WHEN the user submits the Input_Form with all fields filled, THE App SHALL add a new Transaction to the Transaction_List.
4. IF the user submits the Input_Form with one or more empty fields, THEN THE Input_Form SHALL display a validation error message identifying which fields are missing and SHALL NOT add a Transaction.
5. WHEN a Transaction is successfully added, THE Input_Form SHALL reset all fields to their default empty state.

---

### Requirement 2: Transaction List Display

**User Story:** As a user, I want to see all my recorded transactions in a scrollable list so that I can review my spending history.

#### Acceptance Criteria

1. THE Transaction_List SHALL display every recorded Transaction in reverse-chronological order (most recent first).
2. THE Transaction_List SHALL show the item name, amount, and category for each Transaction.
3. WHILE the number of Transactions exceeds the visible area, THE Transaction_List SHALL be scrollable without affecting the rest of the page layout.
4. WHEN no Transactions have been recorded, THE Transaction_List SHALL display an empty-state message indicating that no expenses have been added.

---

### Requirement 3: Delete Transaction

**User Story:** As a user, I want to delete a transaction from the list so that I can correct mistakes or remove outdated entries.

#### Acceptance Criteria

1. THE Transaction_List SHALL render a delete control for each Transaction entry.
2. WHEN the user activates the delete control for a Transaction, THE App SHALL remove that Transaction from the Transaction_List.
3. WHEN a Transaction is deleted, THE App SHALL update the Balance_Display immediately to reflect the removal.
4. WHEN a Transaction is deleted, THE App SHALL update the Chart immediately to reflect the removal.

---

### Requirement 4: Total Balance Display

**User Story:** As a user, I want to see my total spending balance at the top of the page so that I know my current expenditure at a glance.

#### Acceptance Criteria

1. THE Balance_Display SHALL show the sum of all Transaction amounts as the current total balance.
2. THE Balance_Display SHALL be positioned at the top of the App viewport.
3. WHEN a Transaction is added, THE Balance_Display SHALL recalculate and update the displayed total without requiring a page reload.
4. WHEN a Transaction is deleted, THE Balance_Display SHALL recalculate and update the displayed total without requiring a page reload.

---

### Requirement 5: Spending Distribution Chart

**User Story:** As a user, I want to see a pie chart of my spending by category so that I can understand where my money is going.

#### Acceptance Criteria

1. THE Chart SHALL render a pie chart that shows each Category's share of total spending as a proportional segment.
2. THE Chart SHALL label each segment with the corresponding Category name and its percentage of total spending.
3. WHEN a Transaction is added, THE Chart SHALL update automatically to reflect the new spending distribution.
4. WHEN a Transaction is deleted, THE Chart SHALL update automatically to reflect the revised spending distribution.
5. WHEN no Transactions exist, THE Chart SHALL display a placeholder state indicating there is no data to visualize.

---

### Requirement 6: Data Persistence

**User Story:** As a user, I want my transactions to be saved between sessions so that I do not lose my expense history when I close or refresh the browser.

#### Acceptance Criteria

1. WHEN a Transaction is added, THE Storage SHALL persist the updated Transaction data to Local Storage before the operation completes.
2. WHEN a Transaction is deleted, THE Storage SHALL persist the updated Transaction data to Local Storage before the operation completes.
3. WHEN the App initializes, THE App SHALL read all stored Transaction data from Local Storage and populate the Transaction_List, Balance_Display, and Chart accordingly.
4. IF Local Storage is unavailable or returns a parse error, THEN THE App SHALL initialize with an empty Transaction_List and display an informational message indicating that data could not be loaded.

---

### Requirement 7: Custom Categories

**User Story:** As a user, I want to add my own spending categories so that I can track expenses beyond the default options.

#### Acceptance Criteria

1. THE Input_Form SHALL provide a mechanism for the user to define a new custom Category name.
2. WHEN the user submits a valid custom Category name, THE App SHALL add that Category to the category dropdown and make it immediately available for selection.
3. IF the user submits an empty or duplicate Category name, THEN THE App SHALL display a validation error and SHALL NOT add the Category.
4. WHEN a custom Category is added, THE Storage SHALL persist the updated Category list to Local Storage.
5. WHEN the App initializes, THE App SHALL restore all previously saved custom Categories from Local Storage into the category dropdown.

---

### Requirement 8: Spending Limit Alerts

**User Story:** As a user, I want to set a spending limit so that I am visually alerted when my total expenses exceed that threshold.

#### Acceptance Criteria

1. THE App SHALL provide a numeric input field that allows the user to set a Spending_Limit value.
2. WHILE the total balance exceeds the configured Spending_Limit, THE Balance_Display SHALL apply a distinct visual highlight (e.g., warning color) to indicate overspending.
3. WHEN the total balance falls at or below the configured Spending_Limit, THE Balance_Display SHALL return to its default visual style.
4. WHEN the user sets a Spending_Limit, THE Storage SHALL persist the Spending_Limit value to Local Storage.
5. WHEN the App initializes, THE App SHALL restore the previously saved Spending_Limit from Local Storage.

---

### Requirement 9: Dark/Light Mode Toggle

**User Story:** As a user, I want to switch between dark and light mode so that I can use the App comfortably in different lighting conditions.

#### Acceptance Criteria

1. THE App SHALL provide a toggle control that switches the Theme between dark mode and light mode.
2. WHEN the user activates the Theme toggle, THE App SHALL apply the selected Theme to all visible UI components immediately without a page reload.
3. WHEN the user sets a Theme, THE Storage SHALL persist the Theme preference to Local Storage.
4. WHEN the App initializes, THE App SHALL restore and apply the previously saved Theme preference from Local Storage.
5. IF no Theme preference is stored, THEN THE App SHALL apply the light mode Theme by default.

---

### Requirement 10: Technical Constraints

**User Story:** As a developer, I want the app built with a constrained technology stack so that it remains simple, dependency-free, and deployable without a server.

#### Acceptance Criteria

1. THE App SHALL be implemented using only HTML, CSS, and Vanilla JavaScript with no JavaScript frameworks or build tools required.
2. THE App SHALL contain exactly one CSS file located inside the `css/` directory.
3. THE App SHALL contain exactly one JavaScript file located inside the `js/` directory.
4. THE App SHALL function as a standalone web application openable directly from the file system without a backend server.
5. THE App SHALL operate correctly in current stable versions of Chrome, Firefox, Edge, and Safari.
6. THE App SHALL load and reach an interactive state within 3 seconds on a standard broadband connection.
