# Changes in this revision
- Added `supabase/migrations/006_ledger_health.sql`: `ledger_health()` proves ledger == booking balances; 90-day idempotency-key cleanup (optional cron in enable-reminders.sql).
- Added `scripts/test-ledger.mjs` (`npm run test:ledger`, part of `npm run verify`): invoice/payment/reversal/cancellation/refund/back-dating/fee-settlement invariants + tamper detection.
- Docs: DATABASE_SETUP (migration 006, "already applied" guidance), LIVE_ACCEPTANCE (ledger section), GEMINI_DEPLOYMENT_PROMPT.md.
- Packaging: removed Windows-only `node_modules` and the stale `dist` (it mixed two builds and had `backendConfigured:false`). Run `npm ci` then `npm run build`.
- No existing migration, public asset, Firebase config or Google verification file was changed.

# Revision 3 – Khata quick entry (migration 007)
- `supabase/migrations/007_khata_quick_entry.sql`: new columns `bookings.pnr`, `bookings.issue_date`, `customers.archived_at`; `booking_overview` recreated to expose them; archived customers hidden from `agency_list`; the original `agency_command` (all ledger rules) moved UNCHANGED to `private.agency_command` and a new `public.agency_command` handles `quick_booking_create`, `customer_payment_create`, `customer_delete_or_archive` and delegates every other action to it; new `public.khata_statement()` built directly on `account_entries`.
- UI: one-step New Ticket form with inline + New Customer; green "+ Receive Money (وصول)" button on Dashboard, Payments, Customers rows, Khata page and Booking page; 8-column bilingual Khata with Print/PDF/Excel; Delete Customer / Archive / Restore; plain wording (Total Bill, Received, Remaining Balance) with Urdu strings.
- Tests: `scripts/test-khata.mjs` (`npm run test:khata`, part of `verify`).
- Known limits: hard delete is refused whenever a customer has any booking, document, review or login, because audit rows reference bookings permanently (use Archive). PDF/Excel headings are English only. A payment must be applied to a ticket; there is no unallocated advance.

# Revision 4 – Easy delete (migration 008)
- Admins can **Delete Booking** (booking page and list) and **Delete Customer**. Allowed when no money is currently received: unpaid invoices are removed together with their ledger lines; paid items must be reversed first. Refused when documents, reviews or supplier costs exist (use Archive / Cancel).
- Audit rows are kept when a booking is deleted (link cleared, full snapshot with ledger lines stored). `ledger_health()` stays ok.
- Dashboard now has big action tiles (New Ticket, Customer Khata, Customers, All Tickets); menu names simplified.

# Revision 5 – Daily expenses and Agency Owes (migration 009)
- **Daily Expenses (روزانہ خرچ)** page: the owner types the reason, amount, date and how it was paid. Not linked to any customer or ticket. Shows Today / Last 7 days / This month and a by-type list. Already deducted from net profit; admins can cancel wrong entries.
- **Agency Owes (ہمارے ذمے)** khata: people or companies the agency owes. "We Owe" and "We Paid" entries with running Remaining, print/PDF/Excel, hide or delete a person. Dashboard shows "Still to pay others".
- **Profit**: net profit = received - refunds - supplier costs - daily expenses - paid to others. A payment to a person can be unticked as "not a business cost" (loan repayment) and then does not change profit.
- Customer Khata shows "Agency owes this customer" when the balance is negative.
- Tests: `scripts/test-expenses.mjs` (`npm run test:expenses`, part of `verify`).
