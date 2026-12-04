# FinTrack — Progress Tracker

**Instructions for AI assistant:** update this file every time a feature
moves between states. Do not mark something "Done" unless it has passing
tests per `conventions.md`. Keep entries short — this is a status board, not
a changelog (Git history is the changelog).

## Mid-semester evaluation target

Chosen end-to-end demo flow (fill in once decided with the team):
`Login → add transaction → budget reflects update → view on dashboard`

Mid-sem scope = Increments 1–4 below, at minimum. Everything past that is
"remaining semester" work for the report.

## Increment status

| #   | Increment                                               | Status      | Notes                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| --- | ------------------------------------------------------- | ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1   | Foundation (auth, skeleton, DB, deploy pipeline)        | In Progress | Design tokens, AppShell layout route, `components/common/` primitive set, Prisma schema + migration, the backend auth flow (register/login/me with tests), and the real frontend login/register pages with a persisted `authStore` and route protection are done, along with write/auth/AI rate limiting; a dedicated `TEST_DATABASE_URL` and the deploy pipeline remain open                                                                                                                                                                                                                                                                    |
| 2   | Transactions (CRUD, idempotency)                        | Done        | CRUD + idempotent creation; unit, client and DB-backed integration suites pass, including idempotency replay and ownership checks. Budget increment is wired into create (see Budgets). Frontend creates, lists, filters, edits and deletes through the shared modal form                                                                                                                                                                                                                                                                                                                                                                        |
| 3   | Budgets (utilization, concurrency-safe update)          | In Progress | Service, routes, controller, validator, the atomic increment and the pure threshold maths are done, and a transaction increments its budget inside the same `$transaction`. `BudgetsPage` with `BudgetCard`/`BudgetProgress`/`BudgetForm` is built and the alert chain is verified live against Neon. CRUD, concurrency and atomic-rollback integration tests pass. Known gap: editing or deleting a transaction does not yet reverse `Budget.spent`                                                                                                                                                                                             |
| 4   | Savings Goals                                           | Done        | Backend service, CRUD routes/controller/validator and tests are done (`/api/savings-goals`, unit and DB-backed integration suites passing). `GoalsPage`/`GoalCard`/`GoalForm` are built with 45 component tests and a page integration suite                                                                                                                                                                                                                                                                                                                                                                                                     |
| 5   | Dashboard                                               | Done        | Aggregation endpoint (`GET /api/dashboard`) and the full dashboard UI (summary cards, category chart, recent list, skeleton loading) are done; unit, component and DB-backed HTTP suites pass, and the endpoint was manually verified against 540 seeded rows                                                                                                                                                                                                                                                                                                                                                                                    |
| 6   | Subscriptions                                           | Done        | Backend service, CRUD routes/controller/validator and the pure rollup/renewal maths are done at `/api/subscriptions`, with unit, client and DB-backed HTTP tests passing. `SubscriptionsPage`/`SubscriptionCard`/`SubscriptionForm` are built                                                                                                                                                                                                                                                                                                                                                                                                    |
| 7   | Rule Engine                                             | Done        | Pure `ruleEngineService.evaluate`, FinancialRule CRUD under `/api/rule-engine/rules`, priority/reorder management, automatic categorization in transaction creation, and the ordered Rules page with drag/keyboard reorder, active toggle, edit/delete and the create/edit modal all in place; server and client suites pass                                                                                                                                                                                                                                                                                                                     |
| 8   | Forecasting                                             | Done        | `forecastService.forecastNextPeriod` (SMA), `ForecastChart`, `GET /api/reports/forecast`, and the Reports page category picker are done; unit/helper/client and DB-backed HTTP suites pass                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| 9   | Anomaly Flagging                                        | Done        | Pure `anomalyService.detectAnomaly` (strict threshold comparison, default 2×) is wired into the forecast report as a nullable `anomaly` object, including an AI-written explanation and a dismissible per-session warning banner on Reports; unit and DB-backed HTTP suites pass                                                                                                                                                                                                                                                                                                                                                                 |
| 10  | Reports                                                 | Done        | `GET /api/reports` serves monthly income/expense, category-wise spending, income vs expenditure, savings rate, budget utilization and yearly comparison from Prisma aggregates; `GET /api/reports/forecast` now accepts the selected month too. The Reports page is one cohesive tabbed card (month picker + comparison switch, shared chart grid/axis/tooltip/colour rules, BudgetProgress reuse, savings trend, forecast/anomaly tab). Server unit, client unit/component, build and the DB-backed report HTTP suite all pass. The Neon test run needed a longer hook timeout because the remote database can take several seconds per request |
| 11  | AI Enhancements (categorization, summary, anomaly text) | Done        | `groqClient` + `aiService` implement category suggestions, monthly summary narrative and anomaly explanations with strict validation, timeouts and null fallbacks. Category suggestions are shown pre-save and never auto-applied; summaries render on Dashboard and anomaly explanations on Reports. Contract tests pass and a live Groq call returned `{"category":"Food & Dining","subcategory":"Delivery"}` for a lunch order                                                                                                                                                                                                                |
| 12  | Hardening & Testing                                     | Done        | Write/auth/AI rate limiting, shared category-ownership checks, Helmet header tests, a committed-secret scan, and the full server suite pass (330 unit + 116 integration tests; 195 client tests also pass). The concurrency suite uses a longer integration-only transaction timeout for remote Neon and still asserts exact totals. Existing dependency advisories from `npm audit` are tracked but not upgraded in this pass                                                                                                                                                                                                                   |
| 13  | Deployment & Demo Prep                                  | Not Started |                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |

Status values: `Not Started`, `In Progress`, `Done`, `Blocked` (note why).

## Feature-level detail (update as work happens)

### Database (Prisma schema + migration)

- [x] `server/prisma/schema.prisma` — all 9 models from `database-schema.md`
      (`User`, `Category`, `Transaction`, `Budget`, `SavingsGoal`,
      `Subscription`, `FinancialRule`, `IdempotencyKey`, `Activity`),
      UUID PKs via `uuid()` default
- [x] Neon datasource: pooled `DATABASE_URL` at runtime, `DIRECT_URL` for
      migrations only, per `conventions.md`
- [x] Money stored as `Int` paise — no float/decimal column anywhere in the
      schema
- [x] Constraints: `User.email` unique; `Budget (userId, categoryId, period)`
      unique; `IdempotencyKey (userId, key)` unique; `Transaction` indexes on
      `(userId, date)` and `(userId, categoryId)`; 11 FKs
- [x] Initial migration `20261018112439_init` applied to Neon (9 tables
      verified live)
- [x] `src/lib/prismaClient.js` — shared Prisma instance, imported by services
      only
- [ ] `TEST_DATABASE_URL` stored in `server/.env` — integration tests refuse to
      run without it. The full suite was executed with the value supplied
      inline for that process, against test-prefixed rows only; a dedicated
      Neon branch is still recommended before adding demo data
- [x] Demo seed script — `server/prisma/seedDemo.js` via
      `npm run db:seed:demo`. Resets the demo user's financial data and seeds
      categorized current/prior-month transactions, six budgets with matching
      spend, three goals and four subscriptions

### Auth

- [x] Register endpoint — `POST /api/auth/register`, bcrypt at cost 12
- [x] Login endpoint + JWT issuance — `POST /api/auth/login`, HS256, 1h TTL
- [x] Auth middleware — `authMiddleware.js` verifies the bearer token and
      loads the user via `authService.getUserById()` (no Prisma import, per
      `architecture.md`)
- [x] `GET /api/auth/me` behind `authMiddleware`
- [x] `lib/errors.js` typed errors + `middleware/errorHandler.js`
      (`{ error: { code, message } }`, Prisma + Zod errors mapped, never a
      stack trace in any environment)
- [x] Frontend login/register pages — centered auth cards with inline
      field validation, persisted Zustand session (`authStore.js`), toast
      handling for server errors, and `RequireAuth` route protection
- [x] Tests: auth integration test — register → login → `/me` against a real
      database; plus 12 unit tests for `authService` with Prisma and bcrypt
      mocked
- [x] Rate limiting on `/api/auth/*` — 20 attempts per IP per 15 minutes,
      applied before register/login run

### Layout / shell (design tokens + AppShell)

- [x] Tailwind v4 token set, light + dark (`client/tailwind.config.js`,
      `client/src/index.css`)
- [x] `ThemeToggle` + `uiStore` theme persistence with no flash of wrong theme
- [x] `AppShell` layout route: collapsible sidebar (icon-only rail) + mobile
      slide-over drawer, sticky top bar, 1280px capped content column
- [x] Nav config driving sidebar links, active state and page titles together
- [x] Per-page primary action in the top bar via `usePageHeader()`
- [x] Placeholder routes for all seven feature pages (Dashboard, Transactions,
      Budgets, Goals, Subscriptions, Rules, Reports)
- [ ] Replace `DesignSystemPage.jsx` once real pages cover the tokens
- [ ] No component tests yet — shell has only lint + build coverage

### Common primitives (`components/common/`)

- [x] `Button` — primary/secondary/ghost/danger × sm/md/lg, loading state that
      holds the label's width, disabled state (dimmed, `cursor-not-allowed`,
      hover gated on `enabled:`), icon slots, `fullWidth`
- [x] `Input` / `Select` — shared `Field` shell (label above, helper or error
      below, never both), one height scale across Button/Input/Select,
      `aria-invalid` + `aria-describedby` wiring
- [x] `Card` — optional header slot (title + action), `description`, `footer`,
      `padded={false}` for flush tables, `raised`
- [x] `Modal` — portal, focus trap, Escape + backdrop close, scroll lock,
      sm/md/lg/xl, `dismissible={false}` for in-flight destructive confirms
- [x] `Badge` — six semantic tones × subtle/outline × sm/md, dot + icon slots
- [x] `Toast` + `ToastViewport` + `store/toastStore.js` — bottom on mobile,
      top-right from `sm` up, 4s auto-dismiss, pause on hover/focus, capped at
      four, `toast.success/error/info(title, { description, duration })`
- [x] `EmptyState` — icon + instruction + optional CTA, `compact` variant
- [x] `Skeleton` / `SkeletonText` — pulsing blocks sized to the content they
      stand in for
- [x] `ComponentDemoPage.jsx` at `/components` — every variant of every
      component on one review page, outside the app shell
- [ ] No component tests yet — primitives have lint + build coverage only, and
      should get Vitest + Testing Library tests once the test setup lands

### Transactions

- [x] Prisma model
- [x] `transactionService.createTransaction` with idempotency check
- [x] CRUD routes/controllers
- [x] Frontend transaction list + form — modal create/edit form, filter bar,
      responsive table/card rows, skeleton loading and empty states
- [x] Category pickers load real UUIDs from `GET /api/categories` for both the
      filter bar and the form; no hardcoded placeholder ids remain
- [x] Tests: idempotency unit suite, client form/page suites and the DB-backed
      CRUD integration suite all pass
- [x] Frontend edit and delete — the row edit action reuses `TransactionForm`
      in edit mode (PATCH) and delete removes the row
- [x] AI category suggestion — `POST /api/transactions/suggest-category`
      checks rules first and calls AI only when none match. The form shows an
      indigo "AI suggests: …" chip with accept/dismiss icon-buttons after the
      description blurs; nothing is applied until the checkmark is clicked,
      and a failed suggestion simply renders no chip

### Budgets

- [x] Prisma model
- [x] `budgetService` atomic increment logic — `applyTransactionToBudget(budgetId,
amount, client)`, a single `{ spent: { increment } }` statement, taking an
      optional client so it can run inside a caller's `$transaction`
- [x] Threshold alert logic — `evaluateThresholds(spent, limitAmount)` and
      `calculateUtilization` are pure; 80% fires as `approaching`, 100% as
      `exceeded`. A transaction only reports the thresholds _it_ crossed, worked
      out from `spent - amount` on the value the atomic update returned, so it
      does not re-alert on every later expense
- [x] CRUD routes/controllers/validator (`GET|POST /api/budgets`,
      `GET|PATCH|DELETE /api/budgets/:id`); `spent` is not an editable field
- [x] Unit tests: 36 in `tests/unit/budgetService.test.js`, including that the
      increment never reads the budget first and never leaves the shared client
      when a `$transaction` handle is passed
- [x] Tests: concurrency test (N parallel requests, assert `spent` == sum) in
      `tests/integration/budgetConcurrency.test.js` — 10 trials of 10
      simultaneous ₹100 expenses against one budget, each asserting
      `spent === 100000`, plus a row-scoped CHECK constraint that forces the
      budget update to fail and asserts the transaction row, the spend and the
      idempotency key all roll back together. All 14 tests pass against Neon;
      the integration config raises the Prisma transaction timeout because the
      first cold trial can exceed the 20s production default
- [ ] Frontend budget view
- [x] Frontend budget view — `BudgetsPage` (1/2/3 column grid, dashed
      "New Budget" tile as the last grid item, `EmptyState` spanning the grid),
      `BudgetCard`, `BudgetProgress`, `BudgetForm`. Toasts fire once per budget
      per period per threshold, suppressed via `sessionStorage` so a reload does
      not re-shout. **Backend chain verified live against Neon** (login ->
      categories -> create budget -> 85% expense returns
      `budgetAlert: [0.8]` -> 105% returns `[1]` -> a further expense returns
      `null`). **Rendered UI verified in headless Chrome** at 1440/834/390:
      3/2/1 columns confirmed from `gridTemplateColumns`, and the fill colour
      read back as the expected token at 79,999 / 80,000 / 100,000 paise.
      Still no transaction was ever created against a live budget from the UI,
      and the page has not been driven by hand
- [ ] Editing or deleting a transaction does not yet move `Budget.spent` back.
      Deleting an expense leaves the budget overstated, and updating its amount
      leaves it at the old value. Both need the mirror-image atomic decrement
      inside the same `$transaction`

### Savings Goals

- [x] Prisma model (already part of the initial migration)
- [x] `goalService.calculateRequiredMonthlyContribution(goal)` — pure function
      (maths in `goalMath.js`, re-exported by `goalService.js`); integer paise,
      rounds up so the goal is never a paisa short
- [x] CRUD routes/controller/validator — `GET|POST /api/savings-goals`,
      `GET|PATCH|DELETE /api/savings-goals/:id`; every query is scoped by
      `userId`, and a foreign goal returns 404 rather than 403
- [x] Tests: 50 unit tests in `tests/unit/goalService.test.js` (pure maths,
      service CRUD, validator rules) and the HTTP CRUD suite in
      `tests/integration/goal.test.js` — all passing
- [x] Frontend goal view — `GoalsPage.jsx` is a vertical list of full-width
      `GoalCard`s, each with a circular progress ring, a muted `Due Mon YYYY`
      badge, `Saved ₹X of ₹Y`, and the monthly contribution highlighted in a
      primary chip. Achieved goals switch to `Goal reached! 🎉` with a success
      ring and outlined card; overdue goals ask for the remainder now rather
      than per month. `GoalForm` in a `Modal` covers name, target, saved-so-far
      and deadline, supports create/edit, and converts rupees to integer paise.
      45 new client tests across the ring, card, form and page; client suite 88
      passing. Verified through the real forms in headless Chrome at 375px with
      an in-memory adapter that still calls the server's `toGoalView`: a
      ₹1,20,000 target with ₹30,000 saved and two months left showed
      ₹45,000/month (manual check matched); a past deadline showed the
      ₹1,50,000 remainder due now with no NaN; saving to target switched to the
      success state; light and dark both rendered with 112px rings, 343px cards
      and no horizontal overflow. The HTTP integration suite now also passes

### Dashboard

- [x] `dashboardService` aggregation — `totalBalance` (all-time income −
      expenses), plus `totalIncome`, `totalExpenses` and `savings` scoped to a
      `period` (default current UTC month). Period and category sums come from
      Prisma `groupBy`, never a JS loop over the ledger; transfers are excluded
      from both
- [x] Routes/controller/validator — `GET /api/dashboard?period=YYYY-MM`,
      session-gated; the query schema reuses the shared `yearMonth` rule
- [x] Category breakdown — grouped by `categoryId`, each row carrying amount +
      percentage; the user's categories load alongside the aggregates so the
      dashboard needs one database round trip rather than a sequential name
      lookup
- [x] Recent transactions in the same payload (last 5) so the page is one
      request, plus the nullable `aiSummary` narrative from `aiService`
- [x] Recharts integration — stable per-category colours in
      `client/src/utils/categoryColors.js` (name → palette hex + Badge tone,
      deterministic fallback for unknown categories), donut chart plus
      readable legend
- [x] Category colour consistency — the same mapping drives the chart slice,
      the legend swatch and the transaction Badge, so Food is amber in the
      donut and in the Transactions ledger; Badge tones swap to their
      dark-mode tokens while the chart keeps its mid-tone palette
- [x] Frontend page — four `SummaryCard`s (1/2/4 columns), category chart and
      compact recent list (2-column below/above 1024px), AI callout rendered
      only when `aiSummary` is present
- [x] Loading uses skeleton summary cards, chart and rows, not a spinner
- [x] `TransactionItem` gained a `compact` variant for the recent list
- [x] Tests: dashboard service/unit suite (period boundaries, all-time vs
      period totals, negative savings, category names/percentages, recent rows),
      client tests for `SummaryCard`, colour stability/tones, formatters,
      `TransactionItem` badges and page wiring, and the HTTP suite in
      `tests/integration/dashboard.test.js` — all passing
- [x] Verified against 540 seeded rows with a temporary scoped user (cleaned
      up afterwards): summary and category sums matched a manual JS sum
      exactly, recent rows matched the expected order, transfers were excluded
      and `aiSummary` was `null`. Aggregation service p100 ~1.1s; HTTP endpoint
      median ~1.4s against remote Neon, with occasional network-tail requests
      above 2s
- [x] Browser-checked at 1280 / 768 / 390 px and in light/dark mode: 4/2/1
      summary columns, chart and recent list stack below `lg`, chart colours
      stay legible in both themes, Food badge is amber in both, and the AI
      callout is absent when `aiSummary` is `null`

### Subscriptions

- [x] Prisma model (`Subscription`, `SubscriptionFrequency` monthly/yearly)
- [x] CRUD routes/controllers/validator (`GET|POST /api/subscriptions`,
      `GET|PATCH|DELETE /api/subscriptions/:id`), all user-scoped
- [x] `subscriptionMath.rollupSubscriptions` — pure monthly/annual rollup:
      monthly bills add their amount, yearly bills add `round(amount / 12)` to
      the monthly total; the annual total uses actual yearly amounts, so
      monthly × 12 can differ by a few paise from the authoritative annual
      figure. Unit-tested for empty, monthly, yearly, mixed and rounding cases
- [x] Renewal math — `daysUntilRenewal` counts whole UTC calendar days;
      `toSubscriptionView` adds `daysUntilRenewal`, `isRenewalSoon` (0–7 days)
      and `isRenewalOverdue`
- [x] Frontend — `SubscriptionsPage` summary strip (bold monthly + annual
      totals), one `SubscriptionCard` per service with an initial badge,
      amount/frequency and warning-amber renewal badge within 7 days,
      top-bar "Add Subscription" action, create/edit modal form, delete with
      confirmation, skeleton loading, empty state and retry banner
- [x] Tests: server unit suite covers the pure rollup (including a multi-item
      monthly/yearly mix), renewal arithmetic, CRUD scoping and validators;
      client card/form/page suites cover totals, edit/delete and empty/error
      states. The page test asserts the summary strip equals the pure mixed
      rollup; the card test pins the warning boundary (7 days warns, 8 does
      not); a theme-token test checks the amber pair in both light and dark
- [x] DB-backed HTTP integration suite (`tests/integration/subscription.test.js`)
      passes

### Rule Engine

- [x] Prisma model (already part of the initial migration)
- [x] `ruleEngineService.evaluate(transaction, rules)` — pure, no DB access;
      supports `description_contains` (case-insensitive) and
      `amount_greater_than` (strict), skips inactive rules, and returns the
      first matching `actionCategoryId` or `null`
- [x] Priority ordering + first-match logic — stable sort by ascending
      priority, so an unsorted caller list still resolves deterministically
- [x] FinancialRule CRUD — `GET|POST /api/rule-engine/rules`,
      `GET|PATCH|DELETE /api/rule-engine/rules/:id`, plus
      `PATCH /api/rule-engine/rules/reorder` to reassign priorities 0..n-1;
      every query is user-scoped and the action category must be usable by the
      user
- [x] Wired into `transactionService.createTransaction` — when no category is
      supplied, active rules are evaluated; a match sets the category and
      `source: 'rule'`, otherwise the row stays uncategorized (`categoryId:
null`)
- [x] Frontend rule management UI — `RulesPage` is a numbered vertical list,
      not a grid: drag-handle, priority circle, plain-language sentence,
      inline active switch, and hover-revealed edit/delete. Reordering updates
      the list optimistically and rolls back with a toast if the save fails;
      inactive rules stay listed at reduced emphasis. `RuleForm` in a `Modal`
      switches between a description value and a rupee amount (converted to
      integer paise before submit) and picks the action category.
- [x] Tests: pure priority/first-match suite in
      `tests/unit/ruleEngineService.test.js`, CRUD suite in
      `tests/unit/ruleService.test.js`, transaction categorization wiring in
      `tests/unit/transactionService.test.js`, and 10 client integration tests
      in `client/tests/integration/RulesPage.test.jsx` covering the empty
      state, sentences, optimistic reorder + rollback, keyboard reorder,
      toggle, delete and paise conversion

### Forecasting

- [x] `forecastService` — pure `forecastNextPeriod(categoryHistory)`, a simple
      moving average over the trailing 3 months. Chosen over linear regression
      because category spend is short, noisy and often zero; a fitted line can
      extrapolate a spike into a negative or absurd value, while SMA needs no
      trend assumption and no minimum history. Fewer points than the window
      average the available history rather than padding with zeros; the result
      is rounded to the nearest paise. Zero-spend months stay in the series
- [x] Frontend chart — `ForecastChart` plots historical months as solid bars in
      the category's established colour, and the next period as a lighter,
      desaturated bar with a dashed outline plus a small "Projected" label; the
      tooltip names the projected point explicitly
- [x] Report endpoint — `GET /api/reports/forecast?categoryId=...&months=N`
      returns `{ category, period, history, forecast }`; `reportService` fetches
      a contiguous monthly window (default 6 months, max 24), keeps missing
      months as zero, and delegates the prediction to the pure service
- [x] Tests: `tests/unit/forecastService.test.js` covers hand-calculated
      windows, including explicit trending-up and flat series, short histories,
      rounding, zero months and object-shaped history;
      `tests/unit/reportService.test.js` covers bucketing/query shape and the
      client helper suite covers the projected marker and softened colour
- [x] Browser-checked at 900px and 390px in light and dark mode: history bars
      are solid amber (`#F59E0B`), the forecast bar is `#FBDAA2` with a 6/4
      dashed amber outline, the "Projected" label sits inside the chart with
      no text or bar overlap, and x-axis labels switch to month-only so they do
      not collide on phones. Label contrast is 7.58:1 light / 5.71:1 dark
      against the card surface

### Anomaly Flagging

- [x] `anomalyService` threshold check — pure `detectAnomaly(currentSpend,
historicalAverage, threshold = 2)`; no AI, Prisma, clock or network
- [x] Integration with AI explanation text — `GET /api/reports/forecast`
      returns an additive `anomaly` object (`detected`, `currentSpend`,
      `historicalAverage`, `explanation`); the prior-month average is the
      baseline, and `explainAnomaly` is called only when the flag is true.
      A missing baseline is `historicalAverage: null` / `detected: false`; an
      AI failure leaves only `explanation: null`
- [x] Tests: `tests/unit/anomalyService.test.js` covers default/custom
      thresholds, just under / exactly at / just over the boundary, and a zero
      historical average without dividing by zero or throwing

### Reports

- [x] Category spend forecast report — `reportService.getCategoryForecast`,
      `GET /api/reports/forecast`, and the client `ForecastChart`
- [x] Frontend Reports page — one filter row (month picker + compare toggle)
      above a tabbed report card: Income vs Expense, Category Spending, Savings
      Rate, Budget Utilization, Yearly Comparison and the existing Forecast/
      anomaly tab. All charts share axis, grid, tooltip and income/expense
      colour rules; budget bars reuse `BudgetProgress`; the anomaly explanation
      and per-fingerprint dismissal remain on the Forecast tab
- [x] `reportService` remaining report types — `getReports` orchestrates the
      Prisma aggregate reads and delegates to pure `reportMath` builders for
      monthly income/expense, category-wise spending, income vs. expenditure,
      savings rate, budget utilization and the 12-month yearly comparison
- [x] Tests — `server/tests/unit/reportMath.test.js` covers every pure builder
      (transfers excluded, category changes, zero-income savings rate, budget
      thresholds, year bucketing) and `reportService.test.js` covers query
      scoping, the full payload, comparison-off query skipping and the current
      month default; client suites cover the page tabs/filters, forecast period,
      savings NaN fallback, budget empty/overspend states and yearly/category
      empty states. `server/tests/integration/report.test.js` covers the full
      HTTP payload against a real database and passes when `TEST_DATABASE_URL`
      is supplied
- [x] Cross-check against the canonical seeded demo data (reseeded before the
      run) — the December 2026 payload matches independent row-by-row sums for
      every report type (income 10,300,000, expenses 2,149,850, net 8,150,150
      paise; 6 budgets spending 2,024,850 of 2,850,000; 12 yearly buckets).
      Savings rate is exactly `(income - expenses) / income × 100` and is
      `null` for zero income; the trend now subtracts unrounded rates. Every
      chart tab renders Inter 11px axes, the same gridline stroke/dash, shared
      tooltip and income/expense colours. At 375px all six tabs keep the
      document at 375px wide; only the tab strip scrolls internally

### AI Enhancements

- [x] `aiService` Groq client setup — low-level transport in
      `lib/groqClient.js` (native `fetch`, `GROQ_API_KEY`, `GROQ_MODEL`,
      `GROQ_TIMEOUT_MS`, abort-on-timeout, `GroqClientError`); prompts and
      parsing live only in `aiService.js`
- [x] Categorization suggestion — `suggestCategory` asks for strict
      `{category, subcategory}` JSON and validates it with Zod;
      `suggestTransactionCategory` checks rules first, maps the AI name onto an
      existing user/system category and returns only a candidate. The form
      shows it as an indigo chip and never applies it without the explicit
      accept button
- [x] Summary narrative + UI — `dashboardService` calls
      `generateMonthlySummary` over already-calculated totals and always
      returns the nullable `aiSummary` slot. `AiSummaryCallout` renders the
      info-tinted box, sparkle and small muted `AI-generated` label only when
      text exists (empty ledgers skip the call)
- [x] Anomaly explanation + UI — `reportService` calls `explainAnomaly` only
      after the deterministic threshold fires. The Reports page renders an
      `AnomalyAlert` with warning-amber tokens, warning icon and
      `AI-generated` label only when the explanation exists; the X stores the
      anomaly fingerprint in sessionStorage so the same anomaly stays hidden
      until a genuinely new one arrives
- [x] Tests: `tests/unit/groqClient.test.js` covers request shape, missing key,
      HTTP failure, key redaction, empty content and timeout;
      `tests/unit/aiService.contract.test.js` covers success,
      malformed/non-JSON and simulated timeout for all three functions and
      asserts every failure resolves to null rather than throwing.
      `tests/unit/transactionService.test.js` covers the rule-first suggestion
      path and all-null failure modes. Client suites cover accept/dismiss,
      absent suggestions, the Dashboard callout and Reports anomaly dismissal.
      Service suites mock `aiService`; integration suites mock it so no test can
      reach Groq
- [x] Browser-verified null and live AI states in both themes — temporarily
      stubbing all three `aiService` functions to return null removed the
      Dashboard callout, Reports banner and suggestion chip with no empty
      placeholders, horizontal overflow, console errors or failed requests.
      Restoring the real Groq calls rendered all three with the
      `AI-generated` label visible; measured contrast was 7.07/5.73:1
      (Dashboard), 4.84/6.29:1 (Reports) and 7.90/7.34:1 (chip) in light/dark.
      Submitting the suggestion state before acceptance sent
      `categoryId: null, source: "manual"`; only clicking accept set
      `categoryId` to the suggested UUID and `source: "ai"`
- [x] Key handling check — only `server/src/lib/groqClient.js` reads
      `GROQ_API_KEY`; no client source references it, the transport redacts it
      from upstream error text, AI warnings carry only messages, and the
      transaction response/idempotency body never contains it
- [x] Live Groq smoke test with a real key — `suggestCategory("Swiggy
lunch order for two, paid online")` returned `Food & Dining` /
      `Delivery` using the default `qwen/qwen3.8-27b` model. The previous
      `llama-3.1-8b-instant` default returned 404 for this account, so the
      default was updated; the key itself was never printed

### Hardening & Testing

- [x] Full test suite passing — server 330 unit + 116 integration tests, plus
      195 client tests; lint, format check and client build pass. The
      concurrency suite is the only timing-sensitive file and required an
      integration-only 60s Prisma transaction timeout against remote Neon.
- [x] Coverage gaps closed — direct `categoryService` unit tests, category
      route-group integration tests, and rule route-group integration tests
      including CRUD, ownership, reorder and highest-priority matching through
      transaction creation.
- [x] Rate limiting on write + AI endpoints — 100 writes/IP/15 min and 30
      AI calls/user/15 min; AI routes are dashboard, report forecast and
      transaction category suggestion
- [x] Security review — Helmet defaults covered by tests, every user-owned
      id lookup is owner-scoped, transaction category attachment checks
      ownership, and no `.env` or key material exists in current or historical
      commits. `npm audit --omit=dev` still reports 8 high advisories in
      existing dependencies; dependency upgrades are tracked separately.
- [x] Live security verification (2026-12-04) — with two fresh users,
      cross-user GET/PATCH/DELETE on a transaction, budget and goal all
      returned `404 NOT_FOUND` with the id absent from the body, while the
      owner still received `200`; the write limiter returned
      `429 RATE_LIMITED`; curl against a running server showed the Helmet
      headers; the secret scan found nothing; verification users were removed.

### Deployment

- [ ] Backend deployed to Render
- [ ] Frontend deployed to Vercel
- [ ] Database provisioned on Neon/Supabase
- [x] Seed script for demo data (`npm run db:seed:demo`)
- [ ] Demo video recorded

## Known deviations from the original plan

(List anything the team decided to change from `features.md` /
`architecture.md` / `database-schema.md`, with date and reason — e.g. a
feature descoped, a different library used, a schema field renamed.)

- 2026-12-03 — Forecasting uses a **simple moving average over the trailing 3
  months**, not linear regression. Category spend histories are short, noisy
  and often contain zero months; a fitted line can overfit one spike and
  extrapolate to a negative or implausibly large next value, while SMA makes
  no trend assumption and works without a minimum number of points. The cost
  is lag behind a real trend, acceptable for a next-month estimate. The report
  endpoint returns a contiguous 6-month history by default (max 24), keeps
  empty months as zero, and lets the pure `forecastNextPeriod` do the maths.

- 2026-10-19 — `totalBalance` on the dashboard is all-time net (income minus
  expenses), while `totalIncome`, `totalExpenses` and `savings` are scoped to
  the requested period (default: current UTC month). An accumulated balance is
  what "Total Balance" means on a finance dashboard; scoping it to the month
  would just restate `savings`. Transfers are excluded from both, because with
  no account model they are neither earned nor spent. The same response also
  carries the latest five transactions and `aiSummary: null`, so the page needs
  one request and Phase 11 can fill the callout without changing the shape.
- 2026-10-19 — Added **Recharts** (3.10.1, MIT) to the client for the category
  donut, as named in `features.md`. It is free and therefore within principle 6.
  The category-to-colour mapping lives in
  `client/src/utils/categoryColors.js` so the same category keeps the same
  colour everywhere and an unknown category hashes to a stable fallback instead
  of being randomised per render. The production build now crosses Vite's
  500 kB chunk warning; accepted for the dashboard rather than hand-rolling a
  chart.
- 2026-10-19 — `formatMoney` now handles negative paise (`-₹1,500.00`) by
  splitting the absolute value into rupees and paise. The previous arithmetic
  produced a negative rupee part and a negative paise part
  (`₹-1,500.-00`) as soon as a figure could be negative, which the dashboard's
  savings card can be.
- 2026-10-19 — The shared field schemas (`paise`, `uuid`, `isoDate`, and the new
  `yearMonth`) moved out of `transactionValidator.js` into
  `validators/commonValidator.js`. Budgets validate a limit against the same
  integer-paise rule, and `conventions.md` does not let the money rules drift;
  two copies of the int4 bound and its rationale is one too many.
- 2026-10-19 — A budget is matched to a transaction by the **period of the
  transaction's own `date`**, not by the current month, and a transaction whose
  category has no budget for that period is simply not budgeted (creation still
  returns 201). `database-schema.md` says "create transaction + update
  budget.spent" but does not say which budget, and a missing budget is a setup
  gap rather than a client error — failing the write would be the wrong
  trade-off.
- 2026-10-19 — A budget needs a real `categoryId` UUID, and the Category table
  was empty with no endpoint to read it, so `GET /api/categories` was added
  (read-only, session-gated, returns the user's own categories plus the
  `userId: null` system defaults sorted by name) together with
  `server/prisma/seed.js`, run manually via `npm run db:seed`. The seed is a
  script, not a migration — it inserts rows and never deletes any, because
  `onDelete: SetNull` means dropping a category silently uncategorises somebody's
  transactions.
- 2026-10-19 — `Button` gained an `iconOnly` prop. Icon-only controls (the
  card's edit button) were the first thing that wanted a square box: the
  shared `px-3`/`px-4`/`px-5` sizing left a pill far wider than the glyph in
  it. Overriding with a width class would have fought the padding class on CSS
  source order, which is the kind of thing that fails silently.
- 2026-10-19 — `formatPeriod()` renders a period with `timeZone: 'UTC'` so a
  bare "2026-10" does not get re-read as local midnight and land in the
  previous month west of Greenwich.
- 2026-10-19 — The "New Budget" tile and `BudgetCard` both carry `min-h-46`.
  Grid `stretch` was hiding a 6px mismatch: the tile only reached the cards'
  height when it shared a row with one, so in a single-column layout — where it
  is always the last item, alone — it fell back to its own shorter minimum and
  sat under the cards above it. `h-full` alone does not fix this; stretch can
  only ever reach as far as the tallest sibling, so both sides need the same
  floor for the case where there is no sibling.
- 2026-10-19 — Creating an expense may attach a `budgetAlert` to the transaction
  response (and therefore to the stored idempotent body), reporting only the
  thresholds _that transaction_ crossed. Replays return it verbatim, so a retry
  does not re-raise an alert the user already saw.
- 2026-10-19 — Local development defaults to port **5001**, not 5000. macOS
  AirPlay Receiver (ControlCenter) owns 5000 on both IPv4 and IPv6 and answers
  every request with AirTunes's 403, while the Express server still logs
  "listening on port 5000" — the symptom looks like a broken API rather than a
  port collision. Render supplies `PORT`, so production is unaffected.
- 2026-10-19 — `npm test` now runs the unit suites only. `npm run
test:integration` runs the DB-backed suites and still refuses to start
  without `TEST_DATABASE_URL`; `npm run test:all` runs everything and therefore
  needs a test database. This makes the default test command meaningful on a
  machine with no database without weakening the integration guard. A fresh
  `npm install` also runs `prisma generate` (postinstall), because the generated
  client is gitignored and its absence made even the unit tests fail on a clean
  clone.
- 2026-10-19 — Goal contribution maths rounds **up** to a whole paisa and treats
  an overdue goal as the whole remainder due now. Rounding down would leave the
  goal short at the deadline, and returning 0 for a past deadline would claim
  nothing more is needed; a goal already at or above its target always requires
  0, even if the deadline passed. Calendar dates are compared in UTC (matching
  `periodForDate` in `budgetMath.js`), and "deadline this month" counts as one
  contribution. The validator deliberately accepts past deadlines so an
  already-missed goal can be recorded and returned with `isOverdue: true`;
  rejecting them would make that edge case unreachable.
- 2026-10-19 — The goals page is a **vertical list of full-width cards**, not a
  grid like budgets. A goal card carries more prose (saved/target plus the
  monthly-contribution sentence), and at three columns those lines wrap into a
  wall; one column lets each goal read as a plan. The progress indicator is a
  **circular ring** rather than `BudgetProgress`'s bar, so goals and budgets are
  distinguishable by shape before a single label is read. On phones the ring
  stacks above the saved/contribution block: side by side at 375px left the
  monthly chip only ~174px wide, which wrapped it to four lines and made the
  "small chip" the tallest element on the card. Stacking gives it the full card
  width, keeps `Saved ₹X of ₹Y` on one line, and still places the ring beside
  the text from `sm` up.
- 2026-10-19 — The monthly contribution is a highlighted primary chip, not
  muted body text: it is the card's actionable answer. A met goal replaces it
  with `Goal reached! 🎉`, switches the ring and border to the success palette,
  and never shows a negative or zero contribution. An overdue goal asks for the
  whole remainder **now** rather than repeating "/month to reach this on time",
  which would be false once the deadline has passed. The server's
  `requiredMonthlyContribution`, `progressPercent`, `isAchieved` and `isOverdue`
  are rendered directly; the card never re-derives them.
- 2026-10-19 — Goal card tests feed fixtures through the server's real
  `toGoalView`, like the budget tests use `toBudgetView`, so the assertions about
  the contribution and the achieved/overdue branches move with the service
  rather than with a hand-written payload. Deadline months are formatted in UTC
  (`formatMonthYear`), because a `YYYY-MM-DD` deadline is a calendar date: local
  formatting would show the previous month to users west of Greenwich.

- 2026-10-18 — Integration tests **require** `TEST_DATABASE_URL` and throw
  rather than falling back to `DATABASE_URL`. `conventions.md` suggests "a test
  database (or a test schema in the same Postgres instance)"; the free Neon
  tier gives one database, so a fallback would have meant the suite's
  `deleteMany` ran against whatever data the dev database held. Scoping rows by
  an email prefix is a convention, not a boundary — refusing to start is one.
  Create the branch with `neon branches create --name dev --parent main`, or
  the equivalent in the console.
- 2026-10-18 — `authMiddleware` calls `authService.getUserById()` rather than
  importing `prismaClient` directly. `architecture.md` says the Prisma client is
  "imported by services only", and the middleware was the one file outside
  `services/` reaching for it. Routing the lookup through the service keeps the
  rule true without weakening it, rather than amending the rule to fit the
  code. It also means a token for a deleted account stops working, since the
  lookup returns null.
- 2026-10-18 — Prisma pinned to **6.19.3**, not the latest 7.x/8.x. Prisma 7
  removed `url` and `directUrl` from the `datasource` block entirely (they move
  to `prisma.config.ts`, and the runtime URL moves into the `PrismaClient`
  constructor via a driver adapter). That breaks `conventions.md`'s Neon
  pattern, which keeps both strings in the schema. v6 is the last major that
  supports `DATABASE_URL` + `DIRECT_URL` as documented. Also note `npm` tags
  `prisma`'s `latest` as an 8.0.0-rc, so an unpinned install picks up a release
  candidate — pin the version explicitly.
- 2026-10-18 — Three schema details not pinned by `database-schema.md`, added
  as conventional defaults and flagged for review: `Budget.spent` and
  `SavingsGoal.savedAmount` default to `0`; `Activity.metadata` is nullable
  ("optional extra context" in the doc, but not marked nullable); and every
  relation carries an explicit `onDelete` — `CASCADE` on user-owned rows,
  `SET NULL` for `Transaction.categoryId` so deleting a category lands the
  transaction in "Uncategorized" rather than destroying it. The first migration
  is already applied, so changing any of these needs a new migration.
- 2026-10-16 — Mobile navigation is a **slide-over drawer** behind a hamburger,
  not a bottom tab bar. The prompt allowed either; the drawer was chosen
  because seven nav items plus a user section do not fit in a 375px bottom bar.
- 2026-10-16 — The mobile drawer's scrim uses the static `neutral-900/60`
  palette step rather than a semantic token. The `bg-inverse` token inverts
  per mode (near-white in dark mode), so a scrim built from it would flash the
  screen white when opening the drawer at night.
- 2026-10-16 — A placeholder `/login` route (`LoginPage.jsx`) was added ahead
  of Increment 1, plus a `signInAsDemoUser` action in `authStore.js`. Reason:
  `AppShell` redirects unauthenticated visitors to `/login`, and with no route
  there the wildcard route bounced them back into the shell in a redirect loop.
  Both are marked PLACEHOLDER in-file and should be deleted with Increment 1.
- 2026-10-16 — `index.css` duplicates the palette hexes as literal values rather
  than referencing `--color-*`, because Tailwind v4 inlines config colours
  instead of emitting those custom properties. `tailwind.config.js` stays the
  source of truth and the two must be kept in sync.
- 2026-10-16 — Colour keys in `tailwind.config.js` must be **quoted kebab-case**
  (`'on-subtle':`) if more than one word. Tailwind v4's `@config` compat layer
  does not kebab-case camelCase keys: a key `onSubtle` only ever matches
  `text-primary-onSubtle`, and `text-primary-on-subtle` silently generates no
  CSS at all. Verify a new token actually emits by grepping the built CSS —
  a missing utility fails silently and the element just inherits a colour.
- 2026-10-16 — Added `--c-primary-on-subtle` for text/icons drawn on a
  `primary-subtle` fill. Dark mode reused the base `--c-primary` here, which
  is only 3.81:1 on the dark subtle fill — below WCAG AA 4.5:1 for the 14px nav
  labels. It now steps up to primary-300 (6.41:1); light mode is unchanged at
  5.25:1. The active nav item is also `font-semibold` (inactive stays
  `font-medium`) so the active page stays identifiable without colour.
- 2026-10-17 — Added `--c-{success,danger,warning,info}-on-subtle`, matching
  the `--c-primary-on-subtle` pattern from 2026-10-16, because badges and
  status text sit on those subtle fills. The base accents fail the same check
  the primary one did: in dark mode `--c-danger` is 2.61:1 on `danger-subtle`
  and `--c-success` is 3.83:1 on `success-subtle`. Dark mode now steps up to
  the 300 step (danger 5.06:1, success 6.38:1); light mode uses the 700 step
  (danger 5.72:1, warning 4.84:1, success 5.21:1, info 7.07:1).
- 2026-10-17 — `Badge` has no solid (filled) variant. It was specified, but a
  solid badge needs white-on-accent, and `--c-*-contrast` does not clear WCAG
  AA for every tone: white on `success-600` is 3.77:1 and white on `info-400`
  is 2.98:1. Rather than special-case two tones or ship a variant below the
  contrast the rest of the app holds to, the component ships `subtle` and
  `outline` only. If a solid badge is ever needed it has to go through the
  palette first, in both modes.
- 2026-10-17 — `Badge` outline borders use Tailwind's `/40` opacity modifier on
  a themed colour (`border-success/40`), which resolves to a `color-mix()`
  against the CSS variable. Verified in the built CSS, because an opacity
  modifier on a `var()` colour is exactly the kind of thing that fails silently
  (see the 2026-10-16 note on kebab-case colour keys).
- 2026-10-17 — Button hover styles are written `enabled:hover:*` rather than
  `hover:*`. `:hover` alone still matches a disabled button, so without the
  `enabled:` gate a disabled primary button still changes colour on hover,
  which reads as broken rather than disabled.
- 2026-10-17 — A loading `Button` sets `disabled` (that is what actually stops
  a double submit) but does not take the disabled _appearance_, and shows
  `cursor-progress` instead of `cursor-not-allowed`. Dimming means "you cannot
  do this right now"; a spinner means "this is happening right now" — the two
  states should not look the same.
- 2026-10-17 — Modal and Toast focus trapping is hand-rolled in `Modal.jsx`
  (query focusable nodes, cycle first/last on Tab, restore focus on close)
  rather than pulling in a focus-trap dependency. It is ~30 lines, adding no
  bundle weight, and principle 6's "check it is free" is a weaker reason to add
  a dependency than "do we need it". Revisit only if the trap has to handle
  portals, shadow DOM or nested dialogs.
- 2026-10-17 — Toast state lives in `client/src/store/toastStore.js`, not in
  the component, so any module can raise a notification without a callback
  threaded down the tree. `ToastViewport` is mounted in `main.jsx` above the
  router for the same reason. Dismissal timers are owned by each `Toast` rather
  than the store, so hovering or tabbing into a toast pauses it.
- 2026-10-17 — Toast stack is uniform width and its order flips per
  breakpoint (`flex-col sm:flex-col-reverse`), both found by driving the real
  page in Chrome rather than by reading the code. The first cut used
  `sm:items-end`, which let each toast shrink to its own text and left a ragged
  left edge as soon as two messages differed in length; the column now
  stretches. The same cut used one `flex-col-reverse` for both layouts, which
  put the _oldest_ toast against the bottom edge on mobile — backwards for a
  bottom-anchored stack. Mobile is now newest-at-the-bottom edge, desktop
  newest-at-the-top-right corner, which is what the two anchors each want.
- 2026-10-17 — Verified in Chrome (CDP, real clicks and key events) rather than
  asserted from source: Button loading drift is 0.00px against its idle twin
  across all three variants; Modal focus stays inside across the full tab cycle,
  Shift+Tab wraps to the last stop, Escape closes, and focus returns to the
  triggering button; `dismissible={false}` survives both Escape and a backdrop
  click; 3 and 4 toasts fit on 390x844, 375x667 and 360x640 without overflow;
  the toast queue caps at four. Note for later: Tailwind's `transition-colors`
  includes `outline-color`, so the focus ring fades in over 200ms — sample
  focus styles after the transition, not immediately after focusing.

- 2026-10-19 — Transaction category pickers (filter and form) now load the
  user's categories from `GET /api/categories` instead of the hardcoded
  `'food'`-style strings. Those strings were rejected by the server's UUID
  validator, so any chosen category failed with 400; both pickers now send real
  ids. The row edit action reuses `TransactionForm` in edit mode (PATCH), so
  create and edit share one form instead of a second copy. The 2026-10-16 note
  about a placeholder `/login` and demo sign-in is superseded: the real
  `LoginPage`/`RegisterPage` and `authStore` are in place.

- 2026-12-04 — AI category suggestions are now a pre-save interaction, not a
  silent write during transaction creation. `POST
/api/transactions/suggest-category` returns `{ suggestion }` only after the
  rule engine misses; the form shows an indigo chip and writes the category
  only when the checkmark is clicked. This is deliberately stricter than the
  earlier fallback: automatic AI categorization made the ledger look
  user-authored when it was not. AI still never decides whether a request
  succeeds — every failure resolves to `suggestion: null` and renders no chip.

- 2026-12-04 — Rate limiting is split by cost rather than one global bucket:
  100 writes per IP per 15 minutes, 20 auth attempts per IP per 15 minutes,
  and 30 AI calls per user per 15 minutes. The AI key is the authenticated
  user id so shared IPs (a campus NAT, for example) do not share one AI
  allowance; reads are skipped by the write limiter so loading a page never
  consumes the mutation budget. The in-memory store is per process, which is
  sufficient for the course deployment; a multi-instance deploy would need a
  shared store. Category ownership is now one helper in `categoryService.js`,
  used by budgets, rules and transaction create/update, and
  `applyTransactionToBudget` takes `userId` so its atomic update is scoped to
  the owner as well as the budget id.

## Open questions / decisions still needed

- Final team task allocation (names against modules)
- Exact mid-sem demo script/order for the video
