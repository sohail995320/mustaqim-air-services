# Supabase backend setup

Use one agency-owned project. No cloud database has been created/configured from this development workspace because no project credentials were supplied.

## 1. Migrations

In Supabase SQL Editor, run each complete file once in order:

1. `supabase/migrations/001_schema.sql`
2. `supabase/migrations/002_commands.sql`
3. `supabase/migrations/003_queries.sql`
4. `supabase/migrations/004_storage.sql`
5. `supabase/migrations/005_initial_services.sql`
6. `supabase/migrations/006_ledger_health.sql` (adds the `ledger_health()` check and old-request cleanup)
7. `supabase/migrations/007_khata_quick_entry.sql` (quick ticket entry, receive-money, customer delete/archive, 8-column Khata statement; the original command engine moves unchanged to the private schema)
8. `supabase/migrations/008_easy_delete.sql` (admin Delete Booking; Delete Customer with unpaid tickets; audit rows survive deletions)
9. `supabase/migrations/009_daily_expenses_payables.sql` (daily expense totals, "Agency Owes" payables ledger, profit now also counts money paid to others)

**Already applied 001-005 earlier?** Do not rerun them. Check with `npx supabase migration list` (or look for the `bookings` table in Table Editor) and let `npx supabase db push` apply only the missing ones (006 to 009). Never edit or re-run applied migrations.

If more numbered migrations are included, continue in numeric order. Prefer the Supabase CLI for a maintained installation:

```sh
npx supabase login
npx supabase link --project-ref YOUR_SUPABASE_PROJECT_REF
npx supabase db push
```

Choose either CLI tracking or manual first-time application; do not apply the same files twice. Back up before later schema changes. Never edit a migration already used in a live project; add a new migration. `supabase/tests/bootstrap.sql` creates mock platform schemas only for disposable tests and MUST NOT be run in Supabase.

## 2. Authentication

Set Auth Site URL to `https://mustaqim-air-services.web.app`. Add redirect URLs for:

- `https://mustaqim-air-services.web.app/auth/login`
- `https://mustaqim-air-services.web.app/auth/reset`
- `https://mustaqim-air-services.web.app/portal`
- Local development equivalents at `http://localhost:4173` for these paths, only while needed.

Enable email/password, keep email confirmation enabled, and configure custom SMTP with a verified sender. Configure password rules/rate limits in Auth settings. The UI requires at least 12 characters for new passwords. Set up provider anti-abuse options appropriate to your public signup volume. Google login is optional: configure its Supabase callback in Google's console, then set `VITE_GOOGLE_AUTH=true` and rebuild. Mailer/provider setup requires the owner's account; it has not been activated here.

Roles are in `public.profiles` and rechecked in database functions; user-supplied signup metadata cannot assign a role. New accounts are customers. Create/verify the owner first, then run `bootstrap-super-admin.sql`. Only the initial bootstrap or an existing Super Admin can grant staff access.

## 3. Storage and Edge Functions

Migration 004 creates `customer-documents` PRIVATE (PDF/JPEG/PNG/WebP, 5 MiB) and `agency-media` PUBLIC (marketing images only, 2 MiB). Do not change the private bucket to public.

```sh
npx supabase functions deploy finalize-document
npx supabase functions deploy cleanup-storage
npx supabase secrets set ALLOWED_ORIGINS=https://mustaqim-air-services.web.app,https://mustaqim-air-services.firebaseapp.com,http://localhost:4173
```

Remove the local origin after setup if no longer needed. Supabase supplies its URL, anon and service-role environment values to hosted functions. Keep those server secrets outside frontend configuration. `verify_jwt=false` in function configuration does not make the handlers anonymous: each explicitly validates the bearer token through `auth.getUser()` before reading the user's RLS-visible record or checking administrator privileges. This supports current publishable-key flows.

Upload completion downloads the actual uploaded bytes with the authenticated client, checks size/signature/SHA-256 and atomically finalizes the reservation with a service-only RPC. It is not a malware scanner. Do not use unknown identity files as executable content. Document downloads use short-lived signed access.

## 4. Reminders and verification

The portal reconciles stored alerts on opening and on focus (90-second cooldown), with manual refresh. For hourly reconciliation while the database runs, enable `pg_cron` in Database Extensions and run `enable-reminders.sql` once. Inspect `cron.job` and `cron.job_run_details`; avoid duplicate job installation. Paused projects cannot run reliable background jobs.

Run `security-checks.sql` and the live acceptance checklist. Verify no direct API write privileges, a private document bucket, RLS on every business table and no anon/authenticated execute grants on `internal_*`. Hosted Auth/Storage/Edge tests are separate from PGlite tests.

References: [Auth SMTP](https://supabase.com/docs/guides/auth/auth-smtp), [RLS](https://supabase.com/docs/guides/database/postgres/row-level-security), [Cron](https://supabase.com/docs/guides/cron), [Storage access control](https://supabase.com/docs/guides/storage/security/access-control).
