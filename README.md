# Student OS

A responsive Next.js study workspace with no login or account setup. Tasks, saved AI notes, flashcards and focus history stay in the current browser on the current device. In supported browsers, Settings can also create a `StudentOS` folder in a folder the visitor selects and keep a JSON backup there. Browser folder access varies, especially on phones; the app's local browser copy and Download backup do not require it.

Settings' Theme Studio includes five dark themes, eight light themes, and five original BTS / ARMY-inspired visual styles: Borahae Purple, Love Yourself, Map of the Soul, Spring Day, and Dynamite. Theme choices are applied immediately and saved in the current browser. The header palette button and the dashboard's “Explore Themes” shortcut both open the same Theme Studio.

Scholarship Finder screens the official West Bengal OASIS and National Scholarship Portal listings reviewed on December 14, 2026. Matching runs in the current page only; profile details are neither saved nor sent to Student OS or scholarship portals. Scheme amounts or closing dates omitted by an official notice are identified as not stated rather than estimated. Results are screening suggestions, not approval.

## Run locally

Requirements: Node.js 22.13+ and pnpm 11.

1. Copy `.env.example` to `.env.local`.
2. Leave `DATABASE_URL` blank for local SQLite, or provide a Supabase Postgres transaction-pooler URI for production.
3. Optionally add `GEMINI_API_KEY` and/or `OPENROUTER_API_KEY`. Without a provider key, the non-AI tools still work.
4. Run `pnpm install`, then `pnpm dev` and open `http://localhost:3000`.

## Public AI limits and privacy

AI is public and all visitors share the server-side request allowances. Defaults are 20 requests per day and 400 per month, with additional provider and global daily caps. Configure a real spend limit with the AI provider too: request counts do not guarantee a maximum dollar cost, and free tiers can change. Set `AI_DISABLED=true` to pause requests. Keep provider keys and `DATABASE_URL` in server environment settings; never put them in browser code or commit them.

AI prompts and attached files are sent to the provider selected internally by the server. The app does not save uploads. Do not send sensitive personal, school or student data unless you have reviewed the provider's current data terms.

## Deploy to Vercel

This is a Next.js server app, not a static site. Configure a Supabase Postgres transaction-pooler `DATABASE_URL` and apply `supabase/migrations/0001_student_os.sql` and `supabase/migrations/0002_runtime_auth.sql` in order. Although those existing table migrations include legacy account tables, the running app no longer exposes account, login, task or library APIs. Keep `DATABASE_URL` and any AI provider keys in Vercel's encrypted environment variables.

Import the GitHub repository into Vercel, set the production environment variables, and deploy. AI features remain unavailable until at least one provider key is configured. Do not use GitHub Pages; it cannot run the AI API route.

## Project checks

Run `pnpm lint`, `pnpm build`, and `pnpm test`.

See [deployment notes](docs/DEPLOYMENT.md) and [API notes](docs/API.md).
