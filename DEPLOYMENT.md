# Deploy later to the EXISTING Firebase site

**This upgrade has not been deployed.** Keep the existing production website until backend setup and live acceptance pass. The included `dist` is a verified static build without Supabase configuration; rebuild with your own public settings before deployment.

Production identity:

- Firebase project and Hosting site: `mustaqim-air-services`
- Production URL: `https://mustaqim-air-services.web.app`
- Firebase default project alias remains `mustaqim-air-services`.
- `firebase.json` uses `dist`. Do not run an initializer that replaces the application with a sample index file.
- The actual production verification file `google4605d5ea99c5bee8.html` was fetched successfully from the live site and preserved in `public/`; the build copies it unchanged.

## Before touching production

1. Keep a copy of the currently deployed source/build and confirm the previous release in Firebase Hosting history.
2. Complete DATABASE_SETUP.md: migrations, Auth, private storage, two Edge Functions, owner role and optional Cron.
3. Configure `.env.local` with the Supabase URL and publishable key. Keep `VITE_SITE_URL` on the existing production origin. Never add a service-role key to the frontend.
4. Complete `docs/LIVE_ACCEPTANCE.md` in a test environment. Do not put real identity documents into the local QA harness.
5. Run these commands from the project root:

```powershell
npm ci
npm run verify
npm run check:deploy
```

6. Confirm `dist/index.html` has the prerendered public page, `dist/app.html` is the private empty app shell with noindex, and `dist/packages.html` is the public package shell. Review `robots.txt`, `sitemap.xml`, legal pages, original branding and the Google verification file. There must be no test fixture endpoint or secret key in `dist`.
7. Sign into the existing Firebase account and explicitly verify identity:

```powershell
firebase login
firebase projects:list
firebase hosting:sites:list --project mustaqim-air-services
```

8. Preview first using the existing project's preview channel:

```powershell
firebase hosting:channel:deploy upgrade-review --project mustaqim-air-services
```

If previewing authenticated workflows, add that exact returned preview origin and Auth callback paths to Supabase's allowed origins/redirects temporarily. Remove them after review. Do not use a broad wildcard for arbitrary origins. Firebase emulator/static checks are also useful, but do not replace hosted acceptance. 9. Check direct links and refresh on `/portal`, `/portal/bookings`, `/auth/login`, `/auth/reset`, `/packages` and a published package detail. Private paths have noindex/no-store. Verify WhatsApp still opens the correct contact and bilingual switching works on your phone. 10. **Only after you decide the tested release is ready**, deploy to the same site:

```powershell
firebase deploy --only hosting --project mustaqim-air-services
```

11. Repeat the live smoke checks on the production URL, including a customer account and restricted staff account. Do not assume a preview result verifies production redirect settings.

## Rollback

Use Firebase Hosting release history to roll back the frontend to its previous release if needed. Do not roll back the database by dropping tables or rerunning old migrations. Pause business writes, take a backup and use a reviewed forward fix or the recovery procedure. Never discard newly recorded payments or documents to resolve a frontend issue.

## One-step-at-a-time chat handoff

Attach this ZIP to the deployment chat and paste the contents of `GEMINI_DEPLOYMENT_PROMPT.md` (it supersedes `DEPLOYMENT_CHAT_HANDOFF.md`). Ask the assistant to give one step at a time.
