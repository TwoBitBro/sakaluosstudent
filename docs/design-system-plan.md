# Student OS — Design System Plan

Aligned with the existing Stitch reference (`Student OS Design System`, `projects/11591098449418164725`) while **preserving all 25 existing theme identities** in `src/lib/themes.ts`.

## 1. Semantic Token Architecture

Every component consumes CSS custom properties driven by the active theme class on `.app-shell`:

- **Surfaces:** `--bg`, `--sidebar`, `--panel`, `--panel-2`, `--surface`, `--surface-hover`
- **Borders:** `--line`, `--line-soft`
- **Typography colors:** `--text`, `--muted`, `--quiet`
- **Accents:** `--accent` (`--purple`), `--accent-hover` (`--purple-hi`), `--blue`, `--teal`, `--amber`, `--pink`, `--danger`
- **Derived helpers:** `--accent-soft` (`color-mix(in srgb, var(--purple) 14%, transparent)`), `--accent-border` (`color-mix(in srgb, var(--purple) 40%, var(--line))`), `--glass-bg` (`color-mix(in srgb, var(--sidebar) 88%, transparent)`)

Replacing hardcoded purple hex values with `color-mix()` derived from `--purple` / `--line` / `--panel` ensures **every single theme** (all 5 dark, 8 light, 5 neutral, 5 BTS/ARMY, Demon Slayer Tanjiro, and AOT) looks intentionally designed.

## 2. Typography Scale (Minimum Readability Floor)

Eliminating all unreadable `6px–9px` micro-labels in favor of a clear scale:

| Token | Size | Use |
| --- | --- | --- |
| `--type-xs` | `11px` | Uppercase kickers, eyebrows, chart axis labels (hard floor — never smaller) |
| `--type-sm` | `12px` | Badges, compact metadata, helper captions |
| `--type-base` | `14px` | Body text, nav items, buttons, timetable titles |
| `--type-md` | `16px` | Card titles, form inputs (prevents iOS/Android zoom), prominent list titles |
| `--type-lg` | `20px` | Section headings, modal titles |
| `--type-xl` | `clamp(24px, 2.8vw, 32px)` | Page headings (`h1`) |
| `--type-timer` | `clamp(38px, 6vw, 52px)` | Focus timer (`tabular-nums`) |

## 3. Spacing, Radius & Elevation

- **Spacing grid:** 4px/8px rhythm (`--space-1: 4px`, `--space-2: 8px`, `--space-3: 12px`, `--space-4: 16px`, `--space-5: 20px`, `--space-6: 24px`, `--space-8: 32px`)
- **Radius scale:** `--radius-sm: 8px` (inputs, chips), `--radius-md: 12px` (nested cards, timetable blocks), `--radius-lg: 16px` (primary cards, modals), `--radius-full: 9999px` (pills, status dots)
- **Elevation:** Tonal surface layering + crisp 1px `--line` / `--line-soft` borders; subtle ambient shadows reserved for overlays, sticky bars, and dragged timetable blocks.
- **Glassmorphism:** Used *only* on sticky topbar and Android bottom navigation (`backdrop-filter: blur(14px)`).

## 4. Motion Tokens

- `--motion-fast: 140ms cubic-bezier(0.2, 0, 0, 1)` — button press, hover, active state
- `--motion-base: 220ms cubic-bezier(0.2, 0, 0, 1)` — view entrance, card transitions, drawers
- `--motion-slow: 360ms cubic-bezier(0.2, 0, 0, 1)` — flashcard reveal, focus ring progression
- Strict `prefers-reduced-motion: reduce` fallback disables non-essential motion.

## 5. Theme & Sticker Rules (Preserved)

- All 25 themes in `src/lib/themes.ts` remain selectable.
- BTS stickers render **only** on the 5 BTS/ARMY themes (`army`, `army-love-yourself`, `army-map-soul`, `army-spring-day`, `army-dynamite`).
- Demon Slayer stickers render **only** on `demon-slayer-tanjiro`.
- AOT stickers render **only** on `aot`.
- No separate sticker library is added.
