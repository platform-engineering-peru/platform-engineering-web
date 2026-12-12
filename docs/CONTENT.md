# Content maintenance

## Source of truth

- Community URLs and contact: `src/data/site.ts`. Unconfirmed channels remain `null`; never substitute invented links.
- Events (both Gatherings and Tech Calendar): `content/events/<uuid>.json` (validated against `content/schemas/events-v1.schema.json` and projected by `src/data/events.ts`); speaker records: `content/speakers/<uuid>.json` (`src/data/speakers.ts`). See the full step-by-step playbook in [EVENTS_AND_CALENDAR.md](EVENTS_AND_CALENDAR.md) and [ADR-0001](ADR-0001-TIMELINE-HALL-AND-CANONICAL-EVENTS.md).
- Organizers: `src/data/organizers.ts`. Keep Josua first and ensure each profile's artwork, name, role, and links refer to the same person.
- Curated resources: `src/data/resources.ts`.
- Opportunities: `src/data/opportunities.ts`. Demonstration listings need verified replacements before they can be described as real openings.
- Home editorial copy: `src/modules/home/editorial-copy.ts`.
- Shared translations: `src/i18n/locales/`. Feature components may also contain paired locale strings.

## Add an event

Create a schema-valid JSON record in `content/events/<uuid>.json` following [EVENTS_AND_CALENDAR.md](EVENTS_AND_CALENDAR.md). Supply a unique `id` (UUID v4), `slug`, `displayOrder`, Lima-local `date`/`time` (`America/Lima`), `venue` or `online: true`, bilingual `title` and `description`, `communityKind` (`"own"` for Platform Engineering Perú or `"guest"` with `communityName` and HTTPS `communityUrl`), optional `registerUrl` when confirmed, and `speakerIds` referencing published records in `content/speakers/`. Both Gatherings (`/[lang]/events/` and `/[lang]/events/<slug>/`) and the Tech Calendar (`/[lang]/calendar/`: 3D Timeline Hall, Collection, and Monthly Grid) update automatically from this single file. Upcoming/past classification happens at build time; the scheduled deployment refreshes it daily.

## Add a route

Create a localized page under `src/pages/[lang]/` using the shared static-path helper and `BaseLayout`. Implement the feature under `src/modules/`, update relevant navigation/search entries, and verify both languages. Keep WIP pages inside the normal site shell.

## Brand assets

The footer links to the branding library. Its approved content includes two horizontal logo treatments, mascot poses, palette values, social assets, merchandise references, and downloadable guidelines. Retain original PNG/SVG downloads even when the on-page preview uses WebP.

The official palette and usage rules are in [brand guidelines](../design/BRAND_GUIDELINES.md). Prompts in `design/` document asset provenance and should not be treated as a request to regenerate artwork.
