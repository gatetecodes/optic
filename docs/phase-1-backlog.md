# Phase 1 Backlog

This backlog completes Phase 1 without disturbing the current retail navigation, shell, or visual language.

## Delivery Constraints

- Keep retail routes unchanged: `/login`, `/dashboard`, `/customers`, `/inventory`, `/pos`, `/reports`, `/lab-tracker`.
- Preserve the existing sidebar, top bar, cards, spacing, typography, and interaction patterns unless a feature truly requires a new surface.
- Keep retail tenant and branch scoping session-based through the current scope resolver until a later dedicated tenancy hardening pass.
- Prefer additive Prisma changes only: new models, nullable fields, indexes, and backfillable data.
- Land business logic behind existing screens first; only add UI where the workflow cannot remain hidden behind current interactions.

## Track 1: Guardrails and UX Preservation

### P1-01: Regression coverage for auth and retail scope
- Status: In progress
- Scope:
  - Add tests for post-login redirects.
  - Add tests for current-user role and tenant/branch display resolution.
  - Add tests for dashboard activity text mapping.
  - Add tests for branch scope derivation from the active membership.
- Exit criteria:
  - Current login redirect behavior is locked.
  - Current dashboard/top-bar identity behavior is locked.
  - Current tenant and branch scope assumptions are covered by tests.

### P1-02: Retail smoke-check pass
- Status: Planned
- Scope:
  - Add a narrow smoke checklist for sign-in, dashboard, customers, inventory, POS, and reports.
  - Validate seeded data still appears in the existing retail UI after each backend tranche.
- Exit criteria:
  - We have a repeatable manual verification pass before merging Phase 1 work.

## Track 2: Sales and Payment Lifecycle

### P1-03: Order lifecycle service
- Status: Planned
- Scope:
  - Introduce additive order actions for quote, draft, confirm, fulfill, ready, collect, cancel, and refund.
  - Keep the existing POS page and wire it to the new actions incrementally.
- Exit criteria:
  - Sales are no longer modeled as a single direct-checkout mutation.
  - Order transitions are explicit and auditable.

### P1-04: Partial payments and balances
- Status: Planned
- Scope:
  - Add deposit capture, balance settlement, and outstanding balance tracking.
  - Keep the current payment UX pattern and extend it with additional states rather than redesigning the POS.
- Exit criteria:
  - Orders can be partially paid and later settled.
  - Outstanding balances are queryable for reporting.

### P1-05: Refunds and cash-session controls
- Status: Planned
- Scope:
  - Add refund mutation flows with stock correction and audit logging.
  - Add branch cash-session open/close and reconciliation services.
- Exit criteria:
  - Refunds and end-of-day cash handling are modeled server-side.

## Track 3: Inventory and Procurement

### P1-06: Purchase orders and goods receipt
- Status: Planned
- Scope:
  - Implement purchase-order create, submit, receive, and cancel flows.
  - Post receipts into inventory movements and stock levels.
- Exit criteria:
  - Inbound stock arrives through procurement workflows, not direct quantity edits only.

### P1-07: Transfers and stock counts
- Status: Planned
- Scope:
  - Add inter-branch transfer request, dispatch, receive, and cancellation flows.
  - Add stock count sessions with variance posting.
- Exit criteria:
  - Transfer and count workflows become first-class inventory operations.

### P1-08: Replenishment and price hardening
- Status: Planned
- Scope:
  - Add reorder suggestions based on thresholds.
  - Move price handling toward explicit structures while preserving current product cards and POS display.
- Exit criteria:
  - Inventory can surface replenishment needs.
  - Pricing has a cleaner source of truth without breaking current screens.

## Track 4: Reporting Foundation

### P1-09: Replace the placeholder reports page
- Status: Planned
- Scope:
  - Keep the existing design language of the `/reports` page.
  - Swap scaffold content for server-backed report cards, tables, and filters.
- Exit criteria:
  - `/reports` is operational, not informational.

### P1-10: Core report slices
- Status: Planned
- Scope:
  - Sales by branch.
  - Sales by category.
  - Unpaid balance aging.
  - Stock movement and variance.
  - Order-status aging.
- Exit criteria:
  - Managers can answer Phase 1 operational questions from the app.

## Track 5: Optical Bridge Work Only

### P1-11: Made-to-order fulfillment handoff
- Status: Planned
- Scope:
  - Ensure made-to-order order lines create lab work items automatically.
  - Keep deeper optical workflows deferred to Phase 2.
- Exit criteria:
  - Phase 1 retail sales can hand off correctly into the existing lab tracker.

## Suggested Order

1. `P1-01` to `P1-02`
2. `P1-03` to `P1-05`
3. `P1-06` to `P1-08`
4. `P1-09` to `P1-10`
5. `P1-11`
