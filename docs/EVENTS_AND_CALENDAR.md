# Events, Gatherings, and Tech Calendar Playbook

This guide defines the exact workflow for any coding agent or maintainer adding, updating, or archiving activities in **Gatherings (`/[lang]/events/`)** and the **Tech Calendar (`/[lang]/calendar/`)**. See also [ADR-0001](ADR-0001-TIMELINE-HALL-AND-CANONICAL-EVENTS.md).

## 1. How the Single Pipeline Works

Do **not** edit `src/data/events.ts`, `Calendar.astro`, or `Events.astro` to add an event. Every public activity is a standalone JSON file in `content/events/<uuid>.json` validated by [`content/schemas/events-v1.schema.json`](../content/schemas/events-v1.schema.json).

Once a valid record with `"status": "published"` is placed in `content/events/`, Astro automatically publishes it to **all** event surfaces in both `/es-pe/` and `/en/`:

| Surface | Route | How the record appears |
| --- | --- | --- |
| **Gatherings index** | `/[lang]/events/` | Listed under upcoming gatherings (`date >= today` in `America/Lima`) or past gatherings (`date < today`), ordered chronologically. |
| **Gathering detail page** | `/[lang]/events/<slug>/` | Dedicated bilingual page with full description, venue/address, status badge, speaker cards, registration/recording CTA, and `Event` JSON-LD. |
| **Tech Calendar — 3D Timeline Hall** | `/[lang]/calendar/` (`SALA 3D` / `GALLERY`) | Framed poster on the curved gallery wall connected to the floor timeline rail (violet `#5B2EFF` for `own`, emerald `#00D96E` for `guest`, cool navy-lavender archive treatment if `past`), positioned relative to the `● HOY` / `TODAY` anchor. |
| **Tech Calendar — Collection** | `/[lang]/calendar/` (`COLECCIÓN` / `LIST`) | Matted poster card filterable by community (`all`, `own`, `guest`) with flyer transition into the detail sheet and `.ics` / Google Calendar export. |
| **Tech Calendar — Monthly Grid** | `/[lang]/calendar/` (`MES` / `MONTH`) | Interactive day dot indicator, selected-day detail panel, and server-rendered monthly agenda. |

Setting `"status": "archived"` keeps the record schema-checked in git while removing it from all public pages.

---

## 2. Adding an Official Chapter Gathering (`communityKind: "own"`)

1. Generate a lowercase **UUID v4** (for example via `node -e 'console.log(crypto.randomUUID())'`).
2. Create `content/events/<uuid>.json` with the exact `id` matching the filename.
3. Choose a unique `displayOrder` integer (check existing files in `content/events/*.json` — no two records may share `id`, `slug`, or `displayOrder`).

```json
{
  "schemaVersion": 1,
  "id": "8a56d2e4-3b58-48b9-b462-12dc85c10d55",
  "status": "published",
  "updatedAt": null,
  "slug": "aprende-de-0-platform-engineering",
  "date": "2027-01-09",
  "time": "09:00",
  "endTime": "",
  "city": {
    "es-pe": "Lima",
    "en": "Lima"
  },
  "venue": "UTEC",
  "address": "",
  "organizer": "Platform Engineering Perú",
  "communityKind": "own",
  "communityName": "Platform Engineering Perú",
  "registerUrl": "",
  "title": {
    "es-pe": "Aprende de 0: Platform Engineering",
    "en": "Learn Platform Engineering from Scratch"
  },
  "description": {
    "es-pe": "Descripción en español para Perú.",
    "en": "English description."
  },
  "online": false,
  "eventStatus": "limited",
  "recording": "",
  "timeZone": "America/Lima",
  "speakerIds": [],
  "displayOrder": 40
}
```

---

## 3. Adding an Invited Community Activity (`communityKind: "guest"`)

When `"communityKind"` is `"guest"`, the schema **requires** both `"communityName"` and a public HTTPS `"communityUrl"` (localhost, private IPs, and `http://` URLs are rejected).

```json
{
  "schemaVersion": 1,
  "id": "00000000-0000-4000-8000-000000000001",
  "status": "published",
  "updatedAt": null,
  "slug": "guest-community-session-slug",
  "date": "2027-02-20",
  "time": "19:00",
  "endTime": "21:00",
  "city": {
    "es-pe": "Lima",
    "en": "Lima"
  },
  "venue": "Venue Name",
  "address": "Street address, District",
  "organizer": "Partner Community Name",
  "communityKind": "guest",
  "communityName": "Partner Community Name",
  "communityUrl": "https://example.org/community",
  "activityUrl": "https://example.org/community/events/session",
  "registerUrl": "https://example.org/register",
  "title": {
    "es-pe": "Título del encuentro invitado",
    "en": "Invited gathering title"
  },
  "description": {
    "es-pe": "Resumen en español.",
    "en": "English summary."
  },
  "online": false,
  "eventStatus": "open",
  "recording": "",
  "timeZone": "America/Lima",
  "speakerIds": [],
  "displayOrder": 50
}
```

---

## 4. Field Rules and Schema Constraints

- **`slug`:** Lowercase kebab-case (`^[a-z0-9]*(?:-[a-z0-9]+)*$`, max 120 chars), unique across all events.
- **`date`, `time`, `endTime`, `timeZone`:**
  - `date` is `YYYY-MM-DD`; `time` is 24-hour `HH:MM` (`09:00`, `19:30`).
  - Leave `endTime` as `""` when the end time is unconfirmed — **never** invent midnight or placeholder durations (`tests/blog-calendar.test.mjs` enforces honest unknown end times).
  - Always set `"timeZone": "America/Lima"` unless the source event originates in another IANA zone (the calendar automatically converts instants to Lima `UTC−5` and displays original-zone attribution when different).
- **`eventStatus`:** One of `"open"` (*Inscripciones abiertas*), `"limited"` (*Cupos limitados*), `"free"` (*Gratis*), or `"soldout"` (*Agotado*). Past events automatically render with the neutral `"past"` badge at build time regardless of `eventStatus`.
- **`registerUrl`, `recording`, `communityUrl`, `activityUrl`:** Use `""` (empty string) for optional unconfirmed `registerUrl` or `recording`. Any populated URL must be public `https://` (no `http://`, `localhost`, `.local`, `.internal`, or raw private IPs).
- **`speakerIds`:** Array of UUIDs referencing files in `content/speakers/<uuid>.json` whose `"status"` is `"published"`. Referencing an unknown or archived speaker fails build-time boundary validation (`tests/public-content-boundary.test.mjs`). If speakers are not yet confirmed, pass `[]`.
- **Protected historical baseline:** Do **not** alter the three baseline events (`7d2b2c8c-c4d3-82d5-9e59-521811c14e45`, `9ab71f99-2547-866b-8e61-9422ed824c90`, `76e65e7d-b40f-86f4-a9e0-098df515cb45`) pinned in `tests/fixtures/public-content-baseline.json`.

---

## 5. When Modifying Calendar or Gathering Renderer Code

- **Content-only changes** (`content/events/*.json`, `content/speakers/*.json`) do **not** require touching `content/publication-compatibility.json`.
- **Renderer or schema changes** (`src/modules/calendar/*`, `src/modules/events/*`, `src/pages/[lang]/calendar/*`, `src/pages/[lang]/events/*`, `src/data/events.ts`, `content/schemas/events-v1.schema.json`) are pinned by SHA-256 in `content/publication-compatibility.json` (`tests/public-content-boundary.test.mjs`) **and** mirrored byte-for-byte in `community-admin/contracts/publication-compatibility.json` (`community-admin/src/server/editorial-sync/compatibility.ts`). Keep `data-tech-calendar` hooks compatible with `tests/calendar-controller.test.mjs`, refresh the affected SHA-256 digests in `content/publication-compatibility.json`, and copy it identically to `community-admin/contracts/publication-compatibility.json`.

---

## 6. Mandatory Verification Before Commit or Release

Always run the full verification suite from the repository root with Node 22+:

```sh
npm test
npm run verify:build
npm run verify:docs
npm run verify:images
```
