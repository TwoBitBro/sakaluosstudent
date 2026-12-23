# Student OS — Phase Zero UI/UX Audit

Date: 2026-12-23
Stack: **Next.js 16.5.1 (App Router) · React 19.3.1 · Tailwind CSS 4.3.3 · Capacitor 7.6.11 (Android)**

## 1. Baseline Verification

| Check | Result | Notes |
| --- | --- | --- |
| `npm test` | **61 / 61 passing** (16 suites) | Covers AI markdown/offline, API CORS, backup service, daily progress, flashcard import, focus readiness/session, scholarships, task deadlines, theme transitions, all 25 themes + sticker scoping, voice transcript. |
| `npm run lint` | **0 errors in `src/`** (15 errors, 1 warning in `.agents/skills/**/*.cjs`) | All lint errors originate from newly installed UI/UX Pro Max `.cjs` helper scripts because `eslint.config.mjs` does not ignore `.agents/**`. |
| Production build | Pending verification in Stage 7 | Static export (`build:static`) feeds Capacitor `webDir: "out"`. |

## 2. Tool Classification

| Tool | Status | Role in Student OS Redesign |
| --- | --- | --- |
| **Stitch MCP** (`projects/11591098449418164725`) | **Available & Active** | Existing project `Student OS Design System` contains `DESIGN.md` and 14 HTML screen references (Desktop + Android for Dashboard, Timetable, Sujo AI, Focus, Notes, Flashcards, Theme Studio) plus special-theme preview renders. |
| **UI/UX Pro Max** (`.agents/skills/ui-ux-pro-max/`) | **Installed (docs/references only)** | Python 3 is not installed in this environment, so local `scripts/search.py` CLI searches are skipped. Using its markdown quick-reference and UI/UX guidelines directly. |
| **Dart / Flutter Plugin** (`flutter_dart-mcp-server`) | **Not Applicable** | Student OS is React + Next.js + Capacitor. No Flutter migration will be performed and no Flutter-only tools will be run against this codebase. |

## 3. Module & Route Inventory

All views are client-side state views inside `src/app/page.tsx` backed by local IndexedDB (`src/lib/storage/*`) and server API route `src/app/api/ai/route.api.ts`.

| Module / View | File / Component | Status | Key UI/UX Findings |
| --- | --- | --- | --- |
| Dashboard | `src/app/page.tsx` | IMPLEMENTED BUT NEEDS UI/UX IMPROVEMENT | Strong layout bones, but inconsistent tiny type (`7px–10px` labels), generic welcome banner styling, cramped stat cards on narrow Android screens. |
| Study Planner (Smart Timetable 2.0) | `src/components/Timetable.tsx` | IMPLEMENTED BUT NEEDS UI/UX IMPROVEMENT | Full 7-day grid exists with drag-and-drop and AI generator. Needs cleaner subject-coded blocks, sticky headers, zoom controls, current-time indicator polish, better Android touch-friendly 7-day scrolling, and conflict visibility. |
| To-do List | `src/app/page.tsx` | IMPLEMENTED BUT NEEDS UI/UX IMPROVEMENT | Working task CRUD with deadlines & priorities. Needs cleaner hierarchy, inline filter tabs (All / Open / Completed), and larger mobile touch targets. |
| Focus Mode | `src/app/page.tsx`, `src/components/FocusDeviceControls.tsx` | IMPLEMENTED BUT NEEDS UI/UX IMPROVEMENT | Working timer + Android native DND/app-blocking integration. Needs sharper tabular-nums timer typography, calmer distraction-free active state, clearer permission/status cards. |
| AI Study Companion / Personal Tutor / Question Generator / Summarizer / Ask My Notes / Doubt Solver / Exam Mode / Revision Centre | `src/app/page.tsx`, `src/components/AIAnswer.tsx`, `src/components/VoiceInput.tsx` | IMPLEMENTED BUT NEEDS UI/UX IMPROVEMENT | All share the real server AI API (`/api/ai`) with KaTeX/Markdown rendering, file upload (up to 15 MB), voice input, and TTS. Needs stronger prompt/response workspace separation, clearer quota/privacy badges, smoother loading/empty states, and better mobile ergonomics. |
| Smart Flashcards | `src/app/page.tsx`, `src/components/FlashcardImport.tsx` | IMPLEMENTED BUT NEEDS UI/UX IMPROVEMENT | Working spaced-review decks + import modal. Needs tactile flip/reveal motion, clearer due-count hierarchy, and larger mobile review buttons. |
| Document Library | `src/components/DocumentLibrary.tsx` | IMPLEMENTED BUT NEEDS UI/UX IMPROVEMENT | Local IndexedDB document import, folders, search, preview, and AI handoff. Needs sharper file cards, clearer folder filter pills, and better responsive toolbar. |
| Performance Analytics | `src/components/ProgressAnalytics.tsx` | IMPLEMENTED BUT NEEDS UI/UX IMPROVEMENT | Real 7/30/90-day bars from local device history. Needs refined typography, cleaner empty state, and clearer metric contrast across all themes. |
| Scholarship Finder | `src/components/ScholarshipFinder.tsx` | IMPLEMENTED AND WORKING | Local matching engine. Will inherit refined shared tokens and spacing. |
| Profile and Settings / Theme Studio / Backup | `src/app/page.tsx`, `src/components/ThemeStudio.tsx`, `src/components/BackupManager.tsx` | IMPLEMENTED BUT NEEDS UI/UX IMPROVEMENT | 25 themes (5 dark, 8 light, 7 special incl. 5 BTS + Tanjiro + AOT, 5 neutral) + theme transitions + local backup/restore. Needs cleaner grouped layout and consistent card contrast. |
| Syllabus Tracker | `src/app/page.tsx` | PARTIALLY IMPLEMENTED / PLACEHOLDER | Honest placeholder explaining chapter tracking is not enabled in this release. Keep honest label; polish card styling. |
| Notifications | `src/app/page.tsx` | PARTIALLY IMPLEMENTED / PLACEHOLDER | Honest placeholder explaining push notifications are not enabled yet. Keep honest label; polish card styling. |
| Student Community | `src/app/page.tsx` | PARTIALLY IMPLEMENTED / PLACEHOLDER | Honest placeholder explaining solo design in this release. Keep honest label; polish card styling. |

## 4. Key Visual & Accessibility Issues Found

1. **Erratic Typography Scale (`globals.css`)**: Base rules set labels to `6px–9px` (`font-size: 7px`, `8px`, `9px`), then mid-file overrides lift some elements to `14px–17px`, while newer component styles revert back to `6px–10px`. Result: illegible micro-text on ordinary Android screens and inconsistent hierarchy.
2. **Hardcoded Colors Bypassing Theme Tokens**: Several surfaces, borders, button gradients, and active indicators hardcode dark-purple hex values (`#937cf0`, `#322c54aa`, `#28243a`, `#383050`), reducing visual cohesion across the 8 light, 5 neutral, and 7 special themes (especially BTS, Demon Slayer, AOT, Emerald, and Midnight Blue).
3. **Desktop vs Android Platform Separation**: Currently both platforms rely mainly on width media queries (`max-width: 780px` / `540px`). Adding explicit platform-aware polish (`data-platform="android"` / `data-platform="web"` via `Capacitor.getPlatform()`) ensures Android gets native-inspired bottom navigation, 44px+ touch targets, safe-area padding, and mobile-first dialogs without affecting the spacious desktop sidebar workspace.
4. **Touch Targets**: Several icon buttons (`31px`), subtle buttons (`28px`), and bottom-nav labels fall below the recommended 44px Android touch target minimum.
5. **Motion & Reduced Motion**: `theme-transitions.css` already respects `prefers-reduced-motion`. Adding shared motion tokens (press feedback, view transitions, card lift, focus pulse) keeps motion crisp and consistent.
