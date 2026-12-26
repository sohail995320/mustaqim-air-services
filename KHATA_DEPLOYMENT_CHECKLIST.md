# Deployment checklist – Khata quick entry (Windows PowerShell)

Live site: https://mustaqim-air-services.web.app  |  Supabase ref: irkewnfbiskoqlrzback  |  Firebase project: mustaqim-air-services

Order matters: **database first, then website.** Migrations 007 to 009 are backward compatible, so the currently live website keeps working after the database step. If anything goes wrong you can roll the website back without touching the database.

## 0. Before you start
1. If the database already holds real customers or payments, open Supabase > Table Editor and export CSV copies of `customers`, `bookings`, `payments`, `account_entries` (free plans have no automatic restore).
2. Note the current release: Firebase Console > Hosting > release history (you will use it for rollback).

## 1. Put the files in place
1. Close any running `npm run dev`.
2. Extract `Mustaqim-Air-Services-khata.zip` over your project folder and choose **Replace** for existing files. Your `.env.local` is kept as it is.

## 2. Install and test locally
```powershell
cd C:\path\to\Mustaqim-Air-Services
npm ci
npm run verify
```
Expected: every step passes, ending with the release check. `verify` includes the 65 database checks, the ledger checks and the Khata checks, and builds the site.

## 3. Database
```powershell
npx supabase login
npx supabase link --project-ref irkewnfbiskoqlrzback
npx supabase migration list
npx supabase db push --dry-run
npx supabase db push
```
`migration list` shows what is already applied; `db push` applies only the missing files (006 if absent, then 007, 008 and 009). Never edit or re-run an applied file. If a push fails, stop and send the exact error text; migrations run in a transaction, so a failed one leaves nothing half-applied.

## 4. Check the database
In Supabase > SQL Editor run `supabase/optional/security-checks.sql` (or at least):
```sql
select public.ledger_health();
```
Expected `"ok": true` and `"mismatches": []`. Also confirm `private.agency_command` shows both anon and authenticated as false.

## 5. Deploy preview, then live
```powershell
npm run check:deploy
firebase login
firebase hosting:channel:deploy khata-review --project mustaqim-air-services
```
Open the preview link, sign in as admin and go through `docs/LIVE_ACCEPTANCE.md` (Khata section) with a fake customer. Then:
```powershell
firebase deploy --only hosting --project mustaqim-air-services
```

## 6. After going live
1. Open https://mustaqim-air-services.web.app/portal in a private window; sign in; add one test ticket with money received; check the Khata; run `select public.ledger_health();` again.
2. Mark test data clearly (customer name "TEST") and archive it with **Archive / Hide Wrong Entry**; it cannot be hard-deleted once it has an invoice.
3. Delete the preview channel: `firebase hosting:channel:delete khata-review --project mustaqim-air-services`.

## Rollback
- Website: Firebase Console > Hosting > release history > previous release > Rollback. The older website works with the new database.
- Database: migration 007 only adds columns and functions. Do not try to undo it; ask for a corrective migration instead.
