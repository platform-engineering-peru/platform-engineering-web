# Testing and acceptance

## Automated release gates

```sh
npm ci
npm test
npm run verify:build
npm run verify:docs
npm run verify:images
npm audit
```

`npm test` builds and type-checks before running Node tests. Tests cover interface behavior, resource geometry/filtering, organizer selection, branding downloads, motion bounds and reduced-motion states, peek diversity, and CI contracts.

`verify:build` checks relative/local image, script, stylesheet, and anchor destinations in all generated HTML pages. It does not fetch external websites or validate every CSS URL. `verify:docs` checks local Markdown links. `verify:images` compares decoded pixels and alpha channels with the original assets, proving the conversion does not alter visible artwork.

Validate repository-subpath hosting separately:

```sh
SITE=https://platform-engineering-peru.github.io BASE_PATH=/platform-engineering-web/ npm run build
BASE_PATH=/platform-engineering-web/ npm run verify:build
```

Run `npm test` again when returning to root-based tests: DOM fixture tests intentionally use a root build.

## Visual acceptance

### Responsive browser audit

After a root production build, run `npm run verify:responsive` and open
`http://127.0.0.1:4325/__responsive_qa__/` in a browser. Select **Run all routes**
and keep the tab visible until it reports completion. This local-only server
discovers all generated nested routes and checks both themes at 320×740,
390×844, 768×1024, 1024×768, 1440×900, and 844×390. It records document overflow
and uncontained headings, paragraphs, form controls, and footer links. Reports
are saved to the ignored `.local/qa/responsive/report.json` directory.

Use the route, width, and theme controls for manual inspection. Repeat affected
views with the browser's reduced-motion emulation enabled. Separately inspect
menus, dialogs, intentional horizontal scrollers, and WebGL content: the audit
does not judge overlap, contrast, animation, or content inside clipped containers.
The root language redirect and standalone 404 page require a separate check.
This is an interactive audit, not a headless CI command or a substitute for
real-device testing.

The mascot opening uses a 6vw horizontal gutter while story chapters use 7vw.
Keep each copy fade aligned with its own gutter; expanding the opening fade
by 7vw causes horizontal scrolling at narrow mobile widths.

For affected pages, inspect desktop (approximately 1280 px) and mobile (approximately 390 px), light/dark themes, keyboard navigation, and reduced motion. Confirm:

- No clipped text, overlapping decoration, horizontal overflow, or hidden controls.
- Navbar remains visible on WIP pages; theme changes update entire sections.
- Each organizer's image, large background name, details, and links agree.
- Four different home peek expressions and sizes are legible, with paws at an edge; scrolling hides/reveals them smoothly.
- Ukuku slides seated, banks directionally, and settles naturally.
- Memories remain usable with the fallback and normal WebGL rendering.
- Branding previews load and original downloads work.

Automated checks cannot certify artistic quality, browser GPU performance, or external link availability. Capture screenshots and describe any unverified behavior instead of reporting a blanket pass.
