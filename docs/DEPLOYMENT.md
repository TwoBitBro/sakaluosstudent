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
3. Deploy and visit the assigned HTTPS URL.
4. Confirm the dashboard and local task/note workflow work, then make one non-sensitive AI request to validate provider configuration.

The app's built-in browser storage is specific to the current browser and device. Settings offers a download backup and, where supported, access to a user-selected folder. Folder selection is not supported consistently across mobile browsers; the local browser copy remains the default.

Before sharing publicly, review AI provider terms and configure provider-side spending safeguards. Uploaded files are processed by the selected provider for that request and are not saved by Student OS.
