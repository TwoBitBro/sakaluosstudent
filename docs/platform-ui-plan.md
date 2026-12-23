# Student OS — Platform UI Plan (Desktop Web vs Android APK)

Student OS exposes `data-platform={platform}` on `.app-shell` (`"android"` when running inside Capacitor Android, `"web"` on desktop/web browsers) alongside responsive breakpoints. Both platforms share tokens, routes, IndexedDB storage, AI backend, and theme identities.

## 1. Desktop Website (`data-platform="web"`)

- **Navigation:** Sticky collapsible sidebar (`256px` expanded / `72px` collapsed) with grouped sections (`LEARN`, `PLAN`, `STUDY TOOLS`, `INSIGHTS`, `MORE`), keyboard search hint, and active left accent indicator.
- **Topbar:** Glassmorphic sticky header with breadcrumb trail, Install App button, Theme Studio trigger, Notifications, and workspace avatar.
- **Workspace Density:** Spacious max-width container (`1240px`), multi-column grids (`2–4` columns), subtle desktop hover lift on interactive cards, keyboard focus rings.
- **Smart Timetable 2.0:** Full 7-column Monday–Sunday weekly grid with sticky headers, subject-coded blocks, drag-and-drop across days/times, zoom controls (Compact / Standard / Spacious), current-time indicator, conflict warning badge, and double-click to create.
- **AI Studio (Sujo / Tutor):** Two-column layout with prompt/attachment workspace on the left and quick tips + tool switcher on the right.

## 2. Android APK (`data-platform="android"` & mobile widths)

- **Navigation:** Native-inspired translucent floating bottom navigation bar (Dashboard, Tasks, Focus, Tutor, More) with safe-area bottom inset, active pill indicator, and `>= 48px` tap area per tab.
- **Touch Targets:** Minimum `44px` interactive height for primary buttons, form inputs, icon buttons, task checkboxes, and flashcard review controls.
- **Header:** Compact sticky header with hamburger menu, current screen title, and clean action icons. Safe-area top inset respected.
- **Smart Timetable 2.0 (7-Day Primary):** Preserves the complete **7-day weekly grid** with smooth horizontal scroll, sticky day header row, sticky time gutter, readable subject blocks (never tiny illegible strips), zoom toggle, and single-tap to edit/add sessions. Daily timeline stays available as an optional secondary toggle.
- **Modals & Sheets:** Bottom-sheet-inspired mobile modals with full-width stacked actions and safe-area padding.
- **System Preservation:** Android Do Not Disturb controls (`FocusDeviceControls`) and local-first IndexedDB storage remain available; app blocking is not included in the Android build.
