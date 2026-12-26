# Backup and recovery

Free-tier deployment does not provide a guaranteed automated backup strategy here. A named agency owner must perform and check backups. Database exports do **not** contain the stored PDF/image bytes.

## Schedule

- Daily after closing: database export and incremental storage backup.
- Weekly: a fresh complete backup set to a new dated folder; encrypt it and keep two copies on separate devices/locations.
- Immediately before migrations, permission changes or permanent storage cleanup: a verified backup.
- Monthly: restore into a separate test project, compare totals and document hashes, and test access controls.

Record time, operator, project reference, migration versions, file count and verification outcome in a private backup log. Protect backups at least as carefully as live identity documents. Never put them in the public bucket, frontend folder, Git repository or this ZIP.

## Database export

Install the current Supabase CLI and its documented local prerequisites. Get the session-pooler connection string from **Connect** in the project's dashboard. Keep the password local and avoid screenshots/chat/history containing it.

Use the provider's current complete-project export/restore guide for roles, schema and data:
https://supabase.com/docs/guides/platform/migrating-within-supabase/backup-restore

Typical commands, with your locally supplied connection string:

```sh
supabase db dump --db-url "$AGENCY_DB_URL" --role-only -f roles.sql
supabase db dump --db-url "$AGENCY_DB_URL" -f schema.sql
supabase db dump --db-url "$AGENCY_DB_URL" --data-only --use-copy -f data.sql
```

In PowerShell use `$env:AGENCY_DB_URL` instead of `$AGENCY_DB_URL`. Check each exit code and that files contain the expected schemas/data. Back up migration history too if using CLI tracking. Keep this project's migrations, Edge Function source and configuration record beside the export. Auth settings, SMTP credentials, OAuth configuration and Edge secrets need their own secure recovery record; they are not all recoverable from a database dump. Managed-schema custom objects may need separate restoration; specifically preserve/reapply `agency_signup` on `auth.users` and the Storage policies from migrations 001/004.

## Storage backup

Use only a trusted administrator computer. Set `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` in that terminal session; **never use a VITE-prefixed variable for the secret**. Run:

```sh
node scripts/storage-backup.mjs backup /path/to/private/dated-backup
```

It paginates both buckets, preserves paths/MIME types, hashes every file and saves a manifest. Reusing a backup directory skips unchanged files only after checking the saved checksum and provider update timestamp. Old local copies are retained; this deliberately avoids silently deleting your backup when a live file is deleted. Prefer a fresh weekly directory for a clean snapshot. Failure throws and stops; a partial directory is not a complete backup.

Encrypt the directory and SQL exports using your trusted backup tool (for example an AES-encrypted 7-Zip archive with password entered interactively). Keep the encryption password separately. Clear the secret environment variables and close the administrator terminal afterward. A service key bypasses RLS and must never be shared with staff who lack full administrative responsibility.

## Restore into a NEW recovery/test Supabase project

1. Preserve the damaged/live project. Pause new business writes while planning recovery; record transactions after the last backup for reconciliation.
2. Create/select a separate recovery project, configure compatible PostgreSQL/extensions and follow the current official restore procedure for exported roles/schema/data. Restore Auth identities consistently with `profiles` and `customers`; do not invent new user IDs.
3. Compare the migration history. Restore custom Auth trigger/Storage policies and private helper functions exactly once. Do not blindly run initial inserts against already restored tables. A database administrator should resolve any managed-schema differences before proceeding.
4. Restore bucket settings: `customer-documents` PRIVATE, correct MIME and size limits. Database Storage metadata alone does not restore file bytes.
5. Point terminal `SUPABASE_URL`/service key at the **new** project. Set `RESTORE_CONFIRM_NEW_PROJECT` to its exact hostname, then run `node scripts/storage-backup.mjs restore /path/to/private/dated-backup`. The script refuses restoration to the source project, verifies local hashes before upload and verifies downloaded restored bytes afterward.
6. Restore provider settings and redeploy Edge Functions. Rotate exposed credentials if the incident involved access compromise. Verify Auth redirects, role permissions and signed private downloads.
7. Compare counts and sums: bookings, valid payments, completed refunds, expenses, account ledger balances, document counts and hashes. Check recent transactions against bank/cash records. Run security checks and live acceptance with different roles.
8. Only after reconciliation, change the frontend's Supabase public URL/key, rebuild, preview and deliberately deploy to the **same Firebase site**. Keep recovery evidence and the old project until retention requirements are addressed.

A paid Supabase plan may provide managed backups and additional recovery options; inclusion/retention/PITR costs are provider-controlled. Even then, keep independent document-file backups and test recovery. See https://supabase.com/docs/guides/platform/backups .
