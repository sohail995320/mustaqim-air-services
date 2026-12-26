# Architecture and operating rules

The existing Firebase Hosting site serves one React application. The public site reads a deliberately limited catalog RPC. Customer and agency routes use the same Supabase Auth identities, PostgreSQL tables, RLS policies and transactional command functions. Supabase configuration is still required; the included build is not connected to a cloud project.

## Data ownership

`auth.users → profiles → customers → bookings` is the identity and booking chain. Bookings reference a service and, optionally, a package. Travelers belong to bookings. Documents belong to customers and are linked to bookings through `booking_documents`, so the same file is not copied for each booking. Payments, refunds, ledger entries, supplier expenses, notifications and audit records refer to the same booking IDs.

`booking_overview` derives valid payments, completed refunds, effective charges, outstanding balance, preparation urgency and days remaining. There is no independently editable balance column. Query functions are security invokers and retain the caller's RLS visibility. The public catalog returns no customer, traveler, private file or financial records.

## Money and accounting

All stored amounts use integer PKR paisa; PKR 400.10 is stored as 40010. A booking's quoted total is base price minus discount. Confirming a quotation assigns a unique invoice number and posts the invoice debit. Unconfirmed inquiries are quotations, not receivables. Confirmation fixes the price and departure: cancel/rebook to correct those after invoicing.

For an active invoiced booking, balance = invoice total − valid payments. For cancellation, the agreed cancellation charge replaces the invoice total; completed refunds increase the balance toward zero. A negative balance is money owed to the customer. Requested/approved refunds reserve refundable credit but affect the ledger only after actual payment. Outstanding cancellation charges can also be collected.

Every payment has its own unique receipt. The last installment is a normal receipt whose current balance is zero. Original financial transactions are never deleted by the application. Administrator corrections create reversal information and matching ledger entries; the cash journal offsets the original transaction on the correction date. Non-cash records require a transaction reference.

**Revenue recognition is cash basis:** recorded valid receipts, adjusted for reversals, are reported as customer cash sales/receipts. Net cash profit = receipts − actual completed refunds − supplier costs − agency expenses, each by its own payment/correction date. This is a cash management report, not accrual accounting or a statutory tax return. Supplier costs must reference a booking; office expenses can be unallocated. Filtering a financial report to a customer/service/package excludes unallocated office costs, so a filtered profit figure is not whole-agency profit. Dates and daily boundaries use Asia/Karachi.

## Transaction safeguards

`agency_command` checks the active role and ownership on the server. API roles have no direct INSERT/UPDATE/DELETE privileges on business tables. The command and its audit/ledger/notification writes commit together. Financial commands lock the booking row; package confirmations also lock their package and recompute consumed seats. Capacity cannot be reduced below confirmed occupancy. Cancellation releases occupancy without erasing history.

Commands have a cryptographically random request UUID. An actor/request pair is locked and stores a fingerprint/result, making an unchanged retry idempotent. Reusing the ID with different data is rejected. This prevents an uncertain response or double click from creating another payment. True concurrent multi-connection behavior must still be checked against the configured hosted database; the embedded PostgreSQL test harness serializes requests.

## Role matrix

| Role           | Scope                                                                                                                                                              |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Super Admin    | All operations, staff grants/deactivation, content, financial corrections and cleanup                                                                              |
| Admin          | Operational administration, content, refund approval, corrections and cleanup; cannot grant staff roles                                                            |
| Booking Staff  | Customers, booking quotations/status, cancellation, travelers, relevant documents and preparation; no payment writes or global financial report                    |
| Accounts Staff | Booking financial context, payments, refund requests/processing, costs, statements/reports; cannot approve refunds, reverse records or read private document bytes |
| Visa Staff     | Visa bookings and their customers/documents/preparation; cannot access unrelated flight bookings or global finances                                                |
| Customer       | Own profile, booking requests/travelers before confirmation, private documents, payments, downloads, statements, notifications and completed-trip reviews          |

Frontend route/button guards improve usability; PostgreSQL authorization is authoritative. Staff must register/verify their accounts before a Super Admin assigns a role. Signup metadata cannot grant privileges. The bootstrap script promotes one verified owner once and contains no password.

## Private files

1. The browser optimizes images, checks allowed magic bytes, computes SHA-256 and requests a reservation linked to an accessible booking.
2. The database enforces ownership, type, size, active file cap and duplicate prevention; Storage INSERT policy accepts only the reserved path for that uploader.
3. An authenticated Edge Function reads the actual stored bytes under the user's RLS, verifies MIME/signature, length and hash, then calls a service-only finalization function.
4. Authorized staff approve or reject; a rejection needs a reason. Expired files cannot be approved. Customers cannot upload an agency-issued ticket type.
5. Downloads use a 60-second signed URL. Signed URLs are bearer access until expiry: do not forward them. They do not turn the bucket public.

Allowed private types: PDF, JPEG, PNG and WebP, up to 5 MiB after optimization. Files are validated, not antivirus-scanned. Marketing images go to a separate public bucket, never to the identity-document bucket. Public images are compressed and content-addressed. Keep documents only for the agency's agreed retention needs.

Only administrators can archive files, with a reason, after all linked bookings close. Archived private files are eligible for deletion after 30 days; unfinished reservations after 24 hours. Cleanup first previews, then claims at most 100 records, removes the objects and marks successful deletions as purged. Audit metadata remains. Take a verified backup first. Public marketing files are retained: periodically review unreferenced hashes against services/packages/gallery before an administrator deletes them through Storage; no automatic public-image deletion is claimed.

## Notifications and reminders

Transactional events create persistent in-app notifications for affected customers and authorized staff. Travel and payment alerts use deduplication keys. Read state is per recipient; resolved alerts leave the active list. Escalation or reopening clears read state.

Travel urgency: more than 7 days, none; 7–4 upcoming; 3–2 urgent; 1/today critical; past departure overdue. Cancelled/completed bookings and printed/issued preparation no longer show unresolved preparation alerts. Ready/Printed/Issued requires an actual approved, unexpired ticket, boarding pass or travel voucher. This workflow records preparation; it does not generate airline documents.

The portal reconciles alerts on opening/focus with a cooldown and supports refresh. Optional PostgreSQL Cron reconciles hourly while the project is available. No browser polling, paid messaging or pretend always-running scheduler is required. A paused/unavailable free backend cannot guarantee background reminders; staff should review departures daily.

## Performance and upgrades

Public packages use 12-row pages; operational lists default to 25 and cap at 100. Exports paginate and stop above 10,000 records. PDF/XLSX libraries and the PDF font load on demand. Existing WebP destination assets and reduced-motion styles are preserved. Foreign keys and ownership/date/package/ledger indexes support normal agency queries; search is bounded and intended for an initial small agency, not an unbounded analytics warehouse.

The first version is one agency and PKR. A mobile client can use the same authorized RPCs. Branches/currencies require deliberate schema, permissions and ledger migrations; there is no active multi-branch or currency conversion feature. A plan upgrade retains the project, data model and Firebase URL. Provider integrations use `src/integrations/providers.ts`; `.env.server.example` lists future server-only credential names (currently unwired). selected-provider adapters, signature verification, credentials and acceptance remain future work. No checkout redirect is treated as proof of payment.
