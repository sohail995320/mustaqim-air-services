# Verification and deployment readiness

Checked on **7 October 2026**, Node.js 24.19.0, using the supplied source and isolated test records. **No production deployment was made. No hosted Supabase backend was configured or tested. Final production acceptance remains open.**

## Checks actually completed

| Check | Result |
| --- | --- |
| `npm run typecheck` | Passed |
| `npm run lint` | Passed |
| `npm test` | 9 tests passed: existing inquiry/WhatsApp rules plus exact money, Pakistan date and file validation |
| `npm run test:db` | 65 PostgreSQL checks passed after applying all five migrations to PGlite |
| `npm run test:exports` | Passed: real invoice/receipt/PDF/XLSX generation, invalid-document guards, 70 export rows, numeric money and formula-like input kept as text |
| `npm run build` | Passed: frontend, prerender and SEO generation |
| `npm run check:release` | Passed: same Firebase identity, routes/SEO/verification assets and no secret/test transport in dist |
| `npm run check:deploy` | Correctly FAILED because backend public settings are absent; this is an intentional deployment blocker |
| Production dependency audit | `npm audit --omit=dev`: zero reported vulnerabilities at this check; rerun before launch |
| Existing public assets | All 22 original public files present and byte-identical to supplied baseline |

The complete `npm run verify` sequence passed. The production build is configured for **https://mustaqim-air-services.web.app** with `backendConfigured: false`. It can be inspected, but must be rebuilt after Supabase configuration before replacing the public production release.

## Database and security coverage

The 65 checks cover signup role-forgery rejection, cross-customer isolation, disabled accounts, direct-write denial, quoting/discount/invoice creation, partial/full payments, idempotency and altered retry rejection, overpayment denial, actual-ticket requirements, private object insertion/read policies, service-only finalization, review/rejection rules, duplicate file prevention, type/size limits, closed-booking retention, claim/delete/purge ordering, cancellations/credit/refund reservations, approval roles, payment reversal guards, costs/profit and expense reversals, multi-booking statement reconciliation, package oversell rejection, reminder day thresholds/escalation/resolution/deduplication, role management restrictions, review consent, public-catalog separation, filtered reports, all resource queries and RLS on every business table.

PGlite executes PostgreSQL SQL and policies with disposable Auth/Storage schema fixtures. It does **not** run Supabase Auth, Storage HTTP services, signed URLs, Edge Functions, SMTP, Cron, or real simultaneous connections. The tests are meaningful local evidence, not a claim that those hosted services passed.

## Browser and output review

- Existing public desktop layout, English/Urdu switching, RTL, ordinary WhatsApp links and the unconfigured sign-in layout were inspected. Public mobile layout was inspected at 390px.
- The isolated QA portal was inspected as Super Admin, Customer and Accounts Staff. Customer navigation excludes administration; directly opening Staff as Customer displays Access restricted. Accounts navigation excludes private documents, content management and staff grants.
- A local browser payment of **PKR 400.10** on a **PKR 1,000.00** invoice produced **PKR 599.90** remaining and one receipt record. This was synthetic test data, not a real transaction.
- The new Urdu portal was visually inspected at a 390px iframe viewport. Its mobile menu opened; Urdu preference survived a reload. Desktop agency/customer dashboards and booking payment/refund views were inspected.
- A local HTTP preview form crash caused by unavailable `crypto.randomUUID()` was fixed with a cryptographic `getRandomValues` UUID fallback. The payment form was retested successfully.
- Actual generated invoice and multi-page report PDFs were rendered and visually reviewed for heading, rows, page breaks and footer placement. Urdu sample names are included in export fixtures. Excel numeric amounts and literal formula-like text are asserted programmatically.
- Browser export generation produced a visible prepared-download link. **The cloud browser's download capture timed out**, including on the explicit link, so successful browser file saving/printing is **not claimed**. The final client-browser PDF/XLSX download and print checks remain required in LIVE_ACCEPTANCE.md. A persistent manual download link is available after generation when automatic download is restricted.
- Saved dashboard image in `docs/evidence/dashboard-local-qa.jpg` shows the explicit isolated-QA banner. It is not a screenshot of a live configured backend.

Browser extension metadata messages were not counted as application errors. A preview restart during formatting briefly interrupted the test frame and was recovered. No live credentials or customer documents were used.

## Build size and warning

The main JS chunk is approximately 320 kB raw / 100 kB gzip. The lazy portal is approximately 104 kB raw / 32 kB gzip. ExcelJS is an optional export-only chunk of approximately 930 kB raw / 256 kB gzip, producing Vite's chunk-size advisory. It is deliberately loaded only when Excel export is requested; splitting that bundled dependency further provides little initial-page benefit. The warning is documented rather than suppressed. PDF tools/font are also requested on demand.

No independent Lighthouse score, full accessibility certification, native Safari/iOS test or full penetration test is claimed.

## Still required before production completion

1. Agency-owned Supabase project, migrations, private buckets/policies and deployed Edge Functions.
2. Verified owner/staff/customer identities, live Auth redirects and production-capable verification/reset delivery or configured Google login.
3. Actual private uploads/finalization/signed download, expired-link and unrelated-user denial checks.
4. Independent simultaneous seat/payment/refund tests against the hosted database.
5. Client-browser PDF/XLSX saving and real print review, including Urdu names; complete mobile/device acceptance.
6. Optional Cron installation/observed run, or acceptance of on-open/focus reminders and documented pause limitations.
7. Database plus file backup and a tested recovery into a separate project.
8. Existing-project Firebase preview, configured build gate, hosted headers/deep links and final owner-led deployment.

Use **docs/LIVE_ACCEPTANCE.md** to record results. Do not describe the full system as live or all acceptance criteria as complete until these steps pass.
