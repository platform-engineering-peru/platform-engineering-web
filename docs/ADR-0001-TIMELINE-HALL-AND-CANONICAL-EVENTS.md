# ADR-0001: 3D Timeline Hall Calendar and Single Canonical Event Pipeline

- **Status:** Accepted
- **Date:** 2026-12-12
- **Applies to:** `content/events/`, `src/data/events.ts`, `src/modules/events/`, `src/modules/calendar/`, `src/pages/[lang]/calendar/`

## Context

Platform Engineering Perú exposes community activities across two complementary surfaces:

1. **Gatherings (`/[lang]/events/` and `/[lang]/events/<slug>/`):** Editorial listing of upcoming and past chapter events, speaker lineups, registration links, recordings, and structured `Event` JSON-LD.
2. **Tech Calendar (`/[lang]/calendar/`):** Unified chronological schedule combining official Platform Engineering Perú gatherings (`own`) and invited ecosystem community sessions (`guest`) in `America/Lima` (`UTC−5`).

Earlier iterations of `/[lang]/calendar/` rendered only a flat monthly table above the global footer, which made sparse or multi-month schedules feel static and caused wheel interactions to scroll past the calendar into the page footer. In addition, `docs/CONTENT.md` still referenced `src/data/events.ts` as if events were hardcoded in TypeScript rather than stored as schema-validated JSON records under `content/events/`.

## Decision

### 1. Single Canonical Event Source (`content/events/<uuid>.json`)

Every public activity lives as a single JSON record in `content/events/<uuid>.json` conforming strictly to [`content/schemas/events-v1.schema.json`](../content/schemas/events-v1.schema.json). At build time:

1. `src/data/public-content.ts` validates all records against JSON Schema, enforces unique `id`, `slug`, and `displayOrder`, and verifies that every UUID in `speakerIds` resolves to a published speaker in `content/speakers/`.
2. `src/data/events.ts` resolves `America/Lima` (`UTC−5`) instants via `eventInstant()` and `eventEnd()` from `src/modules/calendar/model.ts` and classifies upcoming vs. past activities relative to Lima's current date.
3. **Both** Gatherings (`src/modules/events/`) and the Tech Calendar (`src/modules/calendar/`) read from `src/data/events.ts`. Agents must **never** hardcode events in `.astro` or `.ts` modules or duplicate records across separate calendar/gathering stores.

### 2. Three-Mode Tech Calendar with First-Person 3D Timeline Hall

`/[lang]/calendar/` renders three synchronized views backed by the same canonical dataset:

- **3D Timeline Hall (`GALLERY` / `SALA 3D`, default when WebGL is available):**
  - Implemented in `src/modules/calendar/hall/` (`data.ts`, `posters.ts`, `scene.ts`, `client.ts`) using `three` (`MeshBasicMaterial` unlit gradient architecture, overhead curved picture lights, procedural high-DPI 2D canvas posters with the official Ukuku mark, and self-hosted `Oswald`, `Newsreader`, and `DM Mono` subsets).
  - **Chronological floor rail anchored at `TODAY` (`HOY`):** Events hang in chronological order along alternating curved walls connected to a floor light-rail with painted month gates. The camera animation always starts at the **`TODAY` (`● HOY`)** threshold between the most recent past event and the next upcoming gathering.
  - **Bidirectional time travel:** Visitors can **advance into upcoming events** (`→`, scroll down, drag left, `ArrowRight`/`ArrowDown`, or top timeline scrubber pills) and **rewind into past archival events** (`←`, scroll up, drag right, `ArrowLeft`/`ArrowUp`), or snap back to the present via the `HOY` / `TODAY` control.
  - **Focus glide, flyer transition, and personal `.ics` agenda:** Clicking a poster glides the camera to face it (`0.95s`); clicking again animates a projected DOM flyer (`320ms`) into the sticky two-column detail view with `.ics` / Google Calendar export and a slide-in `localStorage` agenda drawer.
- **Collection View (`LIST` / `COLECCIÓN`):** Matted poster card grid with community filter chips (`all`, `own`, `guest`).
- **Accessible Monthly Grid (`MONTH` / `MES`):** Server-rendered monthly agenda enhanced by `src/modules/calendar/controller.ts` with full ARIA grid semantics and keyboard navigation (`Arrow*`, `Home`/`End`, `PageUp`/`PageDown`), serving both as an explicit view mode and as the no-JS / no-WebGL progressive fallback.

### 3. Full-Viewport Framing and Official Brand Palette

- `/[lang]/calendar/` passes `hideFooter` to `BaseLayout.astro` and locks `100dvh` (`overflow: hidden`) while the 3D Timeline Hall or its overlays are active, preventing wheel scroll from leaking outside the stage.
- Both dark and light gallery palettes strictly use official Platform Engineering Perú tokens ([`design/BRAND_GUIDELINES.md`](../design/BRAND_GUIDELINES.md)): Navy `#090C20`, Violet `#5B2EFF` (`own` gatherings), Emerald `#00D96E` (`guest` communities and `TODAY` beacon), Lavender `#C4B5FD`, Red `#E61530` (`soldout` stamp), White `#FFFFFF`, and cool editorial lavender-alabaster `#F0EEFA` / `#F7F6FB` in light mode.

### 4. Renderer Compatibility Pinning

`content/publication-compatibility.json` (mirrored identically in `community-admin/contracts/publication-compatibility.json`) pins SHA-256 digests of the event schema, data readers, and calendar/event renderer files (`Calendar.astro`, `calendar.css`, `controller.ts`, `model.ts`, `view.ts`, `src/pages/[lang]/calendar/index.astro`, etc.). Content-only additions in `content/events/*.json` require **no** manifest hash edits; renderer changes must update the corresponding SHA-256 entries in both files so `community-admin` E2E verification (`admin-e2e`) stays aligned.

## Consequences

- Adding or updating a single JSON file in `content/events/` updates Gatherings (`/events/`), event detail pages (`/events/<slug>/`), the 3D Timeline Hall, the Collection grid, and the Monthly Calendar simultaneously.
- Baseline historical events (`kubefest-01`, `kubefest-02`, `kubefest-03`) remain protected by `tests/public-content.test.mjs`, while new events are freely additive when schema-valid.
- Operational instructions for future coding agents are maintained in [`EVENTS_AND_CALENDAR.md`](EVENTS_AND_CALENDAR.md).
