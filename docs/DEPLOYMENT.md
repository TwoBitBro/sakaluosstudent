# Deploying Student OS

Student OS uses server-side Next.js route handlers for AI calls. Tasks and study materials are local to the visitor's browser; no login is needed.

## Database

Production AI request accounting uses Supabase Postgres. Create a Supabase project, then run `supabase/migrations/0001_student_os.sql` followed by `supabase/migrations/0002_runtime_auth.sql` in the SQL Editor. The existing migrations also create legacy auth-related tables; the app no longer exposes authentication or account APIs.

Copy the Supabase **Transaction pooler** connection string into Vercel as the server-only `DATABASE_URL`. Do not expose it through a `NEXT_PUBLIC_` variable or commit it.

## AI provider

Configure at least one server-side provider key in Vercel:

- `GEMINI_API_KEY`, optionally `GEMINI_MODEL`
- `OPENROUTER_API_KEY`, optionally `OPENROUTER_MODEL`

Visitors can use the configured provider and share these server-side allowances:

- `MAX_DAILY_AI_REQUESTS` (default 100)
- `MAX_MONTHLY_AI_REQUESTS` (default 400)
- `MAX_DAILY_GEMINI_REQUESTS` (default 100)
- `MAX_DAILY_OPENROUTER_REQUESTS` (default 45)
- `MAX_GLOBAL_DAILY_AI_REQUESTS` (default 500)
- `AI_DISABLED` (`true` pauses AI)

These are request limits, not currency spend limits. Set provider-side budgets and rate limits as well. If no provider key is configured, the rest of the study workspace remains available and AI generation reports that no provider is configured.

## Vercel

1. Import the public GitHub repository into Vercel and select the repository root.
2. Set `DATABASE_URL`, the desired AI provider key(s), and request caps as production environment variables.
3. Keep the Vercel Next.js framework and build command from `vercel.json` (`pnpm build`); do not override the output directory. Vercel deploys the dynamic `/api/ai` Route Handler with the website.
4. Deploy the latest `main` commit.
5. Visit the assigned HTTPS URL and confirm the dashboard and local task/note workflow work.
6. Verify the API preflight from the website and the locally bundled Android origin before testing an AI request:

   ```sh
   curl -i -X OPTIONS https://sakaluosstudent.vercel.app/api/ai \
     -H "Origin: https://localhost" \
     -H "Access-Control-Request-Method: POST" \
     -H "Access-Control-Request-Headers: content-type"
   ```

   The response should be `204` and include `Access-Control-Allow-Origin: https://localhost`, `Access-Control-Allow-Methods: GET, POST, OPTIONS`, `Access-Control-Allow-Headers: Content-Type`, `Vary: Origin`, and `Cross-Origin-Resource-Policy: cross-origin`. Repeat with `Origin: https://sakaluosstudent.vercel.app`. An unlisted origin must not receive `Access-Control-Allow-Origin`.

The API dynamically allows only `https://sakaluosstudent.vercel.app` and Capacitor Android's configured local origin, `https://localhost`. Keep CORS changes in the API handler rather than adding a wildcard or exposing provider keys. The root Capacitor config explicitly sets the Android scheme to HTTPS; run Capacitor sync after changing that config so the native project's generated config reflects it.

The Android package uses a separate `pnpm build:static` export in `out/`, with `NEXT_PUBLIC_API_BASE_URL` defaulting to the Vercel API origin. Do not use that static export as Vercel's Next.js output directory; the Vercel website build needs the Next.js server output for its dynamic API route.

The app's built-in browser storage is specific to the current browser and device. Settings offers a download backup and, where supported, access to a user-selected folder. Folder selection is not supported consistently across mobile browsers; the local browser copy remains the default.

Tasks, saved notes and study materials, flashcards, focus history, and the timetable are stored locally in IndexedDB. The planner migrates its existing browser copy on first use and then keeps its schedule and generator settings on-device. Website browser storage and Android app storage are separate; installing the APK does not automatically copy data from the website.

There is currently no authenticated study-data sync API. Supabase is used for server-side AI request accounting, not for syncing tasks or study materials. Local changes remain on-device when connectivity returns. Do not configure automatic cloud sync until account identity, explicit user consent, and conflict/deletion handling are implemented; a blind remote overwrite could lose local work. Restoring a ZIP backup currently replaces the local dataset after confirmation.

Before sharing publicly, review AI provider terms and configure provider-side spending safeguards. Uploaded files are processed by the selected provider for that request and are not saved by Student OS.
