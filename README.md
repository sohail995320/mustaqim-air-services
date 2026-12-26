# Mustaqim Air Services — connected agency platform

The existing English/Urdu public website is extended with a customer portal and role-based agency workspace. Production identity stays **mustaqim-air-services.web.app**. Nothing has been deployed by this upgrade.

**Status: implementation and local verification are available; production activation and live acceptance are pending Supabase setup.** The supplied build deliberately has no backend credentials. It preserves the public site and explains backend setup at portal entry. Rebuild after configuration; do not deploy this unconfigured build over production.

Start with [SETUP.md](SETUP.md). Then [DATABASE_SETUP.md](DATABASE_SETUP.md), [DEPLOYMENT.md](DEPLOYMENT.md), [FREE_TIER_LIMITS.md](FREE_TIER_LIMITS.md). The final requirement-by-requirement review is in [docs/REQUIREMENTS.md](docs/REQUIREMENTS.md). Test evidence and limitations are in [VERIFICATION.md](VERIFICATION.md).

## Included

- Original branding, optimized destination assets, WhatsApp message preparation, contact links, map link, language preference, RTL and prerendered homepage.
- Supabase Auth registration, login, verified email, reset and optional Google login; protected customer/staff routes.
- Shared PostgreSQL services, packages, bookings, travelers, private documents, payment/refund records, account ledger, notifications and audit history.
- Six roles with database enforcement. No localStorage business database or frontend service-role secret.
- Server-authoritative integer PKR amounts, partial payments, corrections, cancellation credit notes, refunds, invoice/receipt numbering and cash-basis profit.
- Database-backed travel/preparation and payment reminders. Optional hourly pg_cron, plus on-open/focus reconciliation.
- Admin content, gallery and consented review management; PDF/XLSX generation with free libraries.

## Local commands

Node 24 LTS and npm are recommended. In the extracted project folder:

```sh
npm ci
npm run dev
npm run verify
```

`verify` runs typecheck, lint, 9 unit tests, PostgreSQL workflow/security checks, export checks, production build and release compatibility checks. `npm run qa` starts an **isolated local PostgreSQL fixture** for UI testing; its yellow banner identifies it. It is not production authentication/storage and is excluded from production builds. `npm run check:deploy` additionally refuses an unconfigured backend build.

## Project map

| Path                                 | Purpose                                                                                                       |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------------- |
| `src/components`, `src/lib`          | Existing public sections, inquiry validation and bilingual system                                             |
| `src/platform`                       | Customer/admin routes, typed API boundary, forms, reports, documents, exports                                 |
| `src/integrations/providers.ts`      | Future provider contracts; no simulated provider success                                                      |
| `supabase/migrations`                | Ordered production schema, commands, RLS, query/report functions, storage and initial real service categories |
| `supabase/functions`                 | Verified private upload completion and deliberate storage cleanup                                             |
| `supabase/optional`                  | Bootstrap owner, optional Cron, security inspection                                                           |
| `supabase/tests`, `tests`, `scripts` | Disposable fixtures, regression tests, release checks and backup utility                                      |
| `public`                             | Original assets, legal pages, verification file and PDF font                                                  |
| `docs`                               | Architecture, retention/backup, full acceptance checklist and user workflow                                   |

Production seeds contain seven service categories only. Test people, packages and transactions are created only by disposable test scripts. There are no production passwords in the project.
