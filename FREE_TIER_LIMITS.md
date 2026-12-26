# Free-tier limits and cost controls

Initial design target: **no mandatory monthly hosting subscription while usage stays within provider free-tier limits.** This is an architectural target, not a provider uptime, unlimited-use or forever-free promise. Provider-controlled limits were checked against official documentation on 7 October 2026 and can change. Use the current dashboard and links below rather than old quota numbers.

## 1. Services that can initially be free

| Service                          | Use                                                          | Check current limits                                                            |
| -------------------------------- | ------------------------------------------------------------ | ------------------------------------------------------------------------------- |
| Existing Firebase Hosting, Spark | Static public website and portals at the same production URL | [Hosting quotas](https://firebase.google.com/docs/hosting/usage-quotas-pricing) |
| Supabase Free PostgreSQL         | Bookings, customers, finances, reports, audit and reminders  | [Pricing](https://supabase.com/pricing), project's Usage dashboard              |
| Supabase Auth                    | Authentication and sessions                                  | Pricing and Auth rate-limit settings                                            |
| Supabase Storage                 | Private customer documents; public marketing images          | Storage size and egress usage in dashboard                                      |
| Supabase Edge Functions          | Validate completed uploads and administrator cleanup         | Function usage/limits dashboard                                                 |
| PostgreSQL Cron, if enabled      | Hourly in-app reminder reconciliation while project runs     | [Cron](https://supabase.com/docs/guides/cron)                                   |
| jsPDF / AutoTable / ExcelJS      | Local PDF/XLSX generation                                    | Open-source libraries, no export service subscription                           |

## 2. Limits that matter

Monitor database size, storage bytes, bandwidth/egress, active Auth users, Auth/email rate limits, Edge execution limits and project inactivity rules. A free project may pause when inactive; paused databases do not serve portal requests or execute dependable scheduled jobs. The static public website and normal WhatsApp link remain available subject to Firebase limits.

Application limits, controlled by this project (not provider quotas): private uploads 5 MiB after image optimization; marketing images 2 MiB; 50 active documents per customer; 30 travelers per booking; list pages at most 100 rows; public package pages 12; report exports at most 10,000 rows. Identical customer files are reused by SHA-256 and linked to bookings instead of copied. Public image names are content hashes. Financial values are stored as integer PKR paisa.

No continuous background polling. Focus refresh has a cooldown; exports and the PDF font load only when requested. XLSX is the largest optional browser chunk and is not downloaded with the homepage. SQL indexes support ownership, departure, due-date, package and ledger queries. Reports use selected date ranges and pagination.

## 3. What can cause charges

Manually moving Firebase to Blaze, upgrading Supabase, adding paid compute/features, exceeding included usage on a metered paid plan, a custom domain purchase, or choosing paid external providers may cost money. This repository does not enroll the agency into paid services. Free-plan exhaustion may restrict functionality instead of creating a bill; always check the selected provider's current enforcement policy before changing billing settings.

## 4. External integrations

**INTEGRATION READY — PROVIDER CREDENTIALS REQUIRED:** automated WhatsApp Business messages, SMS, transactional email, online payment gateway, flight API and hotel API. Provider adapters must be implemented and verified against the selected provider; the TypeScript interfaces are not active integrations. Fees, approvals and credentials are provider-specific.

Manual cash, bank transfer, JazzCash, Easypaisa and card-terminal recording require no online payment API. No successful online payments are simulated. Agency-managed flight/hotel requests do not depend on live inventory. In-app notifications do not depend on outbound messaging.

Authentication email is a separate practical constraint: Supabase's default test mailer is restricted and is not suitable for general customer signup/reset delivery. Configure a production-capable SMTP account with a suitable free allowance, or configure Google OAuth for login. Google needs credentials but can avoid mandatory email delivery for sign-in. Password-reset emails still require working mail delivery. Do not disable verification as a workaround. [Current SMTP documentation](https://supabase.com/docs/guides/auth/auth-smtp).

## 5. When limits are reached

The relevant provider may pause, throttle or reject operations. A failed payment save is not a successful payment. Retry with the same request ID or review the booking before entering it again. Upload failures must be resolved before a document is approved. Restore service through the dashboard, reduce avoidable storage/traffic, archive eligible files after backup, or upgrade. Never make private identity documents public to save money.

On-open/manual reminder reconciliation is reliable when the application and database are available. Optional Cron improves timeliness only while the database is running. No guaranteed background alerts exist while the project is paused or unavailable; staff should review the departures list daily.

## 6. When to upgrade

Upgrade before capacity regularly approaches limits, the agency needs dependable availability/background jobs, manual backups become inadequate, or recovery/business continuity needs exceed the free plan. Review storage and egress weekly at first and after large document batches. Paid backup/retention/PITR options vary by plan; check current inclusion and cost.

## 7. Upgrade without rebuilding

Upgrade the same Supabase project and keep its project URL, tables, Auth identities, private buckets and RLS policies. Upgrade the existing Firebase project only if needed. No replacement domain or frontend rewrite is required. Back up first, compare billing controls, verify quota changes, rerun live acceptance, and keep credentials unchanged unless deliberately rotating them. Branches and extra currencies can be added through explicit schema/RLS/accounting migrations; the current accounting currency is PKR and it is a single-agency installation.
