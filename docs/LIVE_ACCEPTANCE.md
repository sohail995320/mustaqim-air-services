# Required live acceptance before deployment

**Not yet run against a hosted Supabase project.** Use synthetic travelers and clearly marked test documents in a test backend. The local SQL/QA harness validates application rules but does not replace the real Auth, Storage, Edge, SMTP, concurrent transaction or Firebase runtime.

Record the test date, project reference, commit/ZIP version, operator, expected result and actual result. Do not mark a row passed without observing the result. Resolve a failure before production deployment.

## Setup gate

- [ ] Apply the five migrations once; run `supabase/optional/security-checks.sql`.
- [ ] Confirm every business table has RLS, API roles lack direct writes and `internal_*` is service-role only.
- [ ] Confirm `customer-documents` is PRIVATE and file-size/MIME restrictions match migration 004.
- [ ] Deploy both Edge Functions and exact allowed origins. Do not add service keys to frontend variables.
- [ ] Configure real email verification/reset delivery or optional verified Google login. Check redirect URLs against the exact preview and production origins.
- [ ] Register/verify owner; bootstrap one Super Admin; register two customers A/B and staff for each role.

## Connected customer and agency workflow

- [ ] A registers, verifies, logs in, reloads a private route, signs out and uses password reset successfully. An unverified/disabled account cannot perform business operations.
- [ ] A edits profile; admin sees the same customer contact record.
- [ ] Admin creates an active service and a published package with image, dates, seats, inclusions/exclusions and itinerary. Public EN/UR catalog and package detail show those values.
- [ ] A requests a booking with two travelers. Admin sees it with the same ID; travelers and notes persist after reload. It begins as a request, not an issued ticket.
- [ ] Staff applies a discount and confirms. Check unique invoice, assigned seats and account debit. Invoice/pricing cannot be silently changed after confirmation.
- [ ] A uploads a synthetic allowed document. Actual Storage object is private, finalization succeeds, status becomes Pending and admin receives an event.
- [ ] Reject it with a reason; A sees the reason. Upload a corrected file, approve it, and verify history/audit.
- [ ] Retry the same file: reuse its existing document instead of creating duplicate bytes. Reject oversize, mismatched MIME/magic and disallowed content.
- [ ] Record a cash installment and a bank transfer with reference/date. Balances match integer calculations across booking, customer, receipt, statement and report. Repeated Save/retry does not duplicate.
- [ ] Download/open/print invoice, both installment receipts, final receipt, account statement, filtered multi-page PDF and XLSX. Check Urdu customer names, numeric Excel money, page breaks and no clipping on the client's printer.
- [ ] Cancel with an agreed charge; verify credit note, released seats and customer credit. Request refund, approve as admin and complete only after recording actual return of money. Reconcile statement and reports.
- [ ] Test a cancellation charge greater than payments already received; record only its remaining charge and verify zero balance.
- [ ] Record linked supplier cost and agency expense. Reverse an erroneous payment/expense with a reason. Original history remains and corrections affect the correct reporting date.
- [ ] Submit a completed-trip review with consent; admin publishes it. A review lacking consent never becomes public. Test service/package deactivation without deleting old bookings.

## Access and concurrent writes

- [ ] B changes the booking URL and calls the RPC using A's ID: no record or mutation is allowed. Repeat for documents, payments, statements and notifications.
- [ ] Anonymous requests cannot read any private table/file. A guessed private object path fails; a signed URL expires and a logged-out user cannot mint another.
- [ ] Accounts cannot read private documents or approve refunds; Booking Staff cannot record payments; Visa Staff cannot see unrelated flight records; Admin cannot promote staff; Customer cannot change price/role. Super Admin cannot disable own access.
- [ ] Open two independent authenticated browser sessions; confirm two bookings competing for one remaining seat at the same time. Exactly one succeeds. Available seats remain zero, never negative.
- [ ] Submit payments concurrently that together exceed remaining balance; only the allowed amount commits. Repeat identical request UUID simultaneously; exactly one record/receipt exists.
- [ ] Compete refund requests against the same available credit; credit cannot be reserved twice. Check rollback leaves no orphan ledger/audit/notification entries for failed commands.

## Reminders

- [ ] Prepare test confirmed bookings 10, 7, 4, 3, 2, 1, 0 and −1 days from the Pakistan date. Verify None / Upcoming / Upcoming / Urgent / Urgent / Critical / Critical / Overdue.
- [ ] Check customer name, booking ID, service, destination, departure, days remaining and preparation status in Upcoming Departures. Test Next 7, Next 3, Tomorrow, Today, Overdue.
- [ ] Cannot mark Ready/Printed/Issued without an approved actual ticket/voucher. Upload one, approve, then advance preparation. Printed/Issued resolves preparation alerts. An admin reason is needed to reopen.
- [ ] Due/overdue payment alerts appear, unread count updates, read status persists and settled balances resolve alerts. Document/booking/payment/refund events reach only authorized recipients.
- [ ] If Cron is enabled, inspect a successful job run while the app is closed. Record the expected free-project pause/outage limitation; do not promise guaranteed background delivery.

## Release and recovery

- [ ] Run `npm run verify`, `npm run check:deploy`, and `npm audit --omit=dev`; review any newly reported vulnerabilities.
- [ ] Preview on the existing Firebase project. Refresh deep links; check correct CSP, noindex/no-store on private routes, public metadata, sitemap, robots and Google verification file.
- [ ] Check public site, portal, dialogs and tables at 390px and desktop in English/Urdu; keyboard navigation, menu, RTL, form errors and reduced motion.
- [ ] Click normal WhatsApp links: expected number and encoded inquiry text, no automatic message sent. Verify call/map links.
- [ ] Perform database plus file backup and restore into a separate recovery project; compare counts, balances and document hashes. This is still a required operational check, not an automatic backup guarantee.
- [ ] Owner reviews business/legal/retention wording and acceptance results. Only then deploy to the existing site; recheck production callbacks and sign-in.

Optional outbound messaging/payment/inventory providers remain **INTEGRATION READY — PROVIDER CREDENTIALS REQUIRED**. They have not been connected or tested as live services and are not a prerequisite for agency-managed bookings, manual finances or in-app reminders.

## Ledger acceptance (run after every financial test above)

- [ ] In SQL Editor run `select public.ledger_health();` as an admin session (or from the portal console). Expected: `"ok": true` and an empty `mismatches` list. Any mismatch blocks deployment.
- [ ] For a test customer: statement closing balance == sum of that customer's booking balances == dashboard outstanding for them.
- [ ] Invoice debit, each payment credit, a reversal debit, a cancellation credit and a completed refund debit each appear exactly once in the statement with the right date.
- [ ] Back-dated payment appears on its payment date; opening/closing balances for a date range add up.
- [ ] Reports: cash received - refunds - supplier costs - agency expenses == net cash profit.


## Khata quick-entry acceptance (migration 007)

- [ ] New Ticket with price, discount and money received creates ONE booking, ONE invoice and ONE receipt; refreshing or double-clicking does not duplicate them.
- [ ] A ticket with an empty return date saves without error; a return date before the flight date is refused with a plain message.
- [ ] Receive Money on the overall account splits oldest ticket first; an amount above the remaining balance is refused.
- [ ] Khata closing balance equals the customer's Remaining Balance and `select public.ledger_health();` shows `"ok": true`.
- [ ] Print, PDF and Excel of the Khata match the screen.
- [ ] Delete Customer on a customer with payments or invoices is refused; Archive hides them; Restore brings them back.
- [ ] Booking staff cannot see Receive Money; customers cannot open New Ticket or other customers' Khata.
- [ ] Delete Booking on a ticket with received money is refused; after reversing the payment it deletes; `ledger_health()` is still ok and the Audit Log shows the deletion.

## Daily expenses / Agency Owes acceptance (migration 009)
- [ ] A daily expense appears in Today and This month, reduces Net profit on the Dashboard and Reports, and disappears from both when cancelled.
- [ ] Agency Owes: add a person, We Owe 5,000 then We Paid 2,000; Remaining shows 3,000; the Dashboard shows Still to pay others.
- [ ] A payment with the cost box unticked does not change Net profit.
- [ ] Booking staff and customers cannot open Daily Expenses or Agency Owes.
