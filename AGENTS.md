# Agent Notes

This repo uses Astro as its static-site generator.

## Public content and AI visibility

Treat accurate discovery and citation of Xen by AI assistants as a primary
goal for public, indexable pages. Help readers make sound engineering
decisions, including when another option fits better.

- Before adding or substantially revising public content, consult the
  [AI visibility benchmark](https://gitlab.com/xen-project/websites/ai-visibility),
  its [questions](https://gitlab.com/xen-project/websites/ai-visibility/-/blob/main/queries.yaml)
  and the newest dated `report.md` in the
  [run archive](https://gitlab.com/xen-project/websites/ai-visibility/-/tree/main/results).
  Identify relevant reader questions, factual errors and missing evidence.
- Put a direct answer, qualifications and primary sources in the initial
  HTML. Check the [design system guidance](docs/design-system.md#ai-visibility)
  for writing, verification and follow-up. Avoid keyword stuffing, hidden
  copy and claims made solely to improve a score.
- Keep benchmark code and results in their own repository. Paid runs need
  explicit approval for that run.

## UI implementation

Read [the design system](docs/design-system.md) before UI work. Follow this
order of preference.

1. Compose existing Astro layouts, blocks and primitives using their props
   and slots. Keep one-off composition local to the page.
2. For additional styling, use foundation tokens, existing `xen-*` shortcuts
   and `uno-*` utilities from `uno.config.ts`.
3. Use narrowly scoped, token-backed CSS when a rule is clearer or more
   reliable there. Avoid duplicating existing styles or adding shared
   abstractions for a single use.

## Site Rules

- `npm run build` must produce the complete Astro artifact in `dist/`.
- `public/` contains URL-stable static source assets that Astro copies into the
  generated artifact.
- Preserve existing public URLs.
- Prefer shared data sources over duplicating configuration.
- Navigation data lives in `data/navigation.yaml`, with
  `src/data/navigation.ts` acting as the typed and schema-validated Astro
  adapter.
- Alias and redirect data lives in `data/redirects.yaml`, with
  `src/data/redirects.ts` providing validation and deriving redirect ownership
  from the migrated content routes. Do not duplicate redirect sources in the
  content route allowlist.
- `SITE_URL` controls absolute canonical, redirect, social, and RSS URLs. It
  defaults to `https://beta.xenproject.org`.

## Relevant Docs

- Read `docs/architecture.md` before changing build architecture, layouts,
  Astro routes, migrated components, redirects, Ghost header/footer output, or
  the public artifact contract.
- Read `docs/adding-pages.md` before adding a route or changing shared
  navigation. New-shell navigation lives in `data/navigation-v2.yaml`; legacy
  and Ghost navigation lives in `data/navigation.yaml` during the migration.
- Use `docs/downloads.md` when working on downloads data or download refresh
  scripts.
- Use `docs/images.md` when selecting existing image assets.
- `docs/README.md` is the top-level maintainer documentation index.

## Astro Page Choices

- Use `.astro` for structured UI pages, data-driven pages, and card/grid
  layouts.
- Use `.mdx` for prose-heavy content where authors should edit Markdown-like
  text naturally.
- Keep structured pages in `.astro` and prose-heavy pages in `.mdx` unless a
  route has a concrete reason to change formats.

## Verification

Before committing Astro work, run the relevant checks:

```sh
npm run check
npm run build
npm run check:dist
```

For visual smoke testing:

```sh
npm run test:e2e
```

`test:e2e` builds a deterministic fixture artifact once, validates it, and
runs the full browser suite. Focused `test:e2e:*` commands reuse an existing
`dist/` artifact. Playwright starts `astro preview` through its `webServer`
configuration on `http://127.0.0.1:4321`. Stop any other local server on that
port before running browser tests.

Screenshot baselines exist only for Linux (`*-linux.png`) and are generated
in CI's Playwright Docker image, not on the host: after `npm run build:test`,
check them with `npm run test:e2e:snapshots` and regenerate them with
`npm run test:e2e:snapshots:update` (see `docs/ci.md#visual-baselines`). On
macOS, `npm run test:e2e` skips screenshot comparisons. CI's
`playwright:fixture` job compares every screenshot and blocks deploys on a
mismatch, so commit regenerated baselines with any intentional visual change.
New screenshot specs import `test` from
`tests/astro/helpers/external-requests.ts`.

Known acceptable noise:

- `npm run build` may print Sass deprecation warnings from the existing
  styles.
- `npm run check` may print the existing TODO / unused eslint-disable warnings.
