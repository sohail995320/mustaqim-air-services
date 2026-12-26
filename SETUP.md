# Setup — follow in order

These steps are for the existing Firebase site, not a replacement project. Windows PowerShell and VS Code are supported. Run one step, check its output, then continue.

1. Extract the ZIP. Open the inner `mustaqim-air-services` folder in VS Code. Keep a separate copy of the currently deployed project/build before changing anything.
2. Install Node 24 LTS if needed. Open a PowerShell terminal in that folder and run `npm ci`.
3. Create or select an agency-owned **Supabase Free** project. Do not create a second Firebase project. Save the database password in your password manager, never in chat or source code.
4. Follow **DATABASE_SETUP.md** to run migrations, configure authentication and deploy the two Edge Functions. Do not run test bootstrap SQL in the real project.
5. Copy `.env.example` to `.env.local`. Set only `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` from Supabase's API settings. Keep `VITE_SITE_URL=https://mustaqim-air-services.web.app`. The publishable/legacy anon key is designed for browser use with RLS. Never paste the service-role/secret key into any `VITE_` value.
6. Configure a production-capable free SMTP account for email verification/reset, or enable a properly configured Google OAuth provider. Supabase's built-in test mailer is not a general production email service. Do not weaken verification to work around delivery failures. See FREE_TIER_LIMITS.md.
7. Run `npm run dev`. Register the owner, verify the email, run `supabase/optional/bootstrap-super-admin.sql` with that exact email, then sign out and back in. For Google-only setup, sign in with the configured verified Google identity first. Register/verify staff separately, then assign their roles in **Staff & Roles**.
8. Follow **docs/LIVE_ACCEPTANCE.md** against a test backend/account before entering real customer documents. Confirm actual sign-in, reset, RLS, uploads, downloads, receipts and concurrent seat/payment behavior.
9. Run `npm run verify` and then `npm run check:deploy`. Run the read-only `security-checks.sql` in Supabase. Review the generated `dist` folder, routes and original verification file.
10. Follow **DEPLOYMENT.md** for preview and the eventual explicit deployment to the same Firebase site. Deployment is a separate user action.

The application needs an internet connection for business reads/writes. It does not queue financial writes offline. A failed/uncertain save keeps its request ID for retry; refresh after confirming the result before entering a different transaction.

Optional provider APIs are not required for core workflows. The ordinary WhatsApp contact link remains usable even before backend configuration.
