# Site architecture

Astro is the only local and production static-site generator. `npm run build`
writes the complete deployable site to `dist/`; `public/` contains
URL-stable source assets copied into that artifact.

## Source map

- `src/pages/`: file-based public routes.
- `src/content/`: Astro content collections.
- `src/components/`: Astro components and interactive React islands.
- `src/layouts/`: legacy, foundation, and long-form page shells.
- `src/styles/`: the isolated legacy Sass entrypoint and new foundation CSS.
- `src/data/` and `data/`: typed adapters and checked-in shared data.
- `public/`: files whose public paths must remain stable.
- `scripts/astro/content-routes.ts`: the explicit artifact route inventory.
- `data/redirects.yaml`: aliases and redirects for migrated routes.
- `scripts/astro/check-public-artifact.js`: the built-site contract.

Set `SITE_URL` to control canonical, redirect, social, sitemap, and RSS origins.
It defaults to `https://beta.xenproject.org` for local builds. CI builds the
deployable artifact with `https://xenproject.org` so beta and production use
the production origin for absolute metadata and feeds.

## Page systems during migration

The Astro migration is complete, but the visual migration is not.

- `LegacyLayout` and `ContentLayout` render carried-forward pages with legacy
  Sass, components, fonts, header, footer, and `data/navigation.yaml`.
- `BaseLayout` and `LongformLayout` render the new foundation with token-backed
  CSS, blocks, primitives, and the mega-menu in `data/navigation-v2.yaml`.
- React islands remain valid when a feature needs hydration. Static UI should
  use Astro.

The boundary checker prevents foundation pages from importing legacy CSS and
prevents unreviewed existing routes from switching layouts accidentally. Read
[Design system](design-system.md) and [Add a page](adding-pages.md) before
changing the boundary.

## Build and deployment

Astro content loaders parse the checked-in research BibTeX files and fetch
download releases from their upstream providers. A provider or validation
failure fails the build; there is no stale production fallback. Astro renders
the site and `/data/downloads.json`, then the build creates the Pagefind index.
`npm run package:archives` packages that one build twice, each with a
top-level `public/` directory. `site-production.tar.gz` is the build unchanged:
the artifact browser test jobs extract and preview it, and the default-branch
`publish` job promotes it to the production deployment consumer as
`site.tar.gz`. This keeps production byte-for-byte identical to the artifact
tested by Playwright. `site.tar.gz` from `deploy` is the beta archive: the same
build with the overrides in `deploy/beta/` applied (see
[Beta overrides](#beta-overrides)). The remaining browser tests, including every
screenshot comparison, run against a separate deterministic fixture build
(`npm run build:test`), because live download and Ghost data would change the
rendered pages. Both hosts expose production-origin canonical, redirect,
social, sitemap, and RSS URLs. CI uses live download data and live
Ghost search content when protected credentials are available; fork merge
requests use the synthetic Ghost fixture.

See [CI pipeline and test performance](ci.md) for the job layout, the
deployment hook's constraints on job names, and the build and test tuning.

## Search and AI discoverability

Every indexable page renders one schema.org JSON-LD graph from
`src/data/structured-data.ts`. `BaseLayout` and `LegacyLayout` add the
`Organization`, `WebSite`, and `WebPage` nodes and a `BreadcrumbList` built from
the shared navigation labels. The trail only includes real pages, so sections
such as `/projects/` that are redirects are left out. A page can pass extra
nodes through the layout's `structuredData` prop: the hypervisor page adds a
`SoftwareApplication` with the latest release from the downloads collection,
linked to the Xen item on Wikidata
([Q863957](https://www.wikidata.org/wiki/Q863957)). Wikidata has no separate
item for the Xen Project as an organization, so the `Organization` node does
not link to one.
The `Organization` logo is the square 180x180 `apple-touch-icon.png`, not the
SVG wordmark, because Google expects a raster logo of at least 112x112 pixels.
Pages marked `noindex` render no JSON-LD.

The homepage also carries the Google Search Console verification tag from
`siteMetadata.googleSiteVerification`. Google re-checks it, so removing it
drops access to the Search Console reports; the artifact check fails if the
homepage loses it.

Two endpoints sit beside the sitemap and RSS feed. `src/pages/robots.txt.ts`
allows all crawlers, AI crawlers included, and points to the sitemap index.
It names the main search, AI search and AI training crawlers in the same group
as `*`, so the decision to allow training (issue #5) is explicit and every bot
gets the same rules. The source lists each provider's documentation; check it
again before adding or renaming a token.
It also lists the Ghost blog's sitemap index, `/blog/sitemap.xml`, and repeats
Ghost's crawl rules with the `/blog` prefix. Crawlers only read `robots.txt` at
the site root, so Ghost's own `/blog/robots.txt` has no effect.
`src/pages/llms.txt.ts` writes an [llms.txt](https://llmstxt.org/) summary
from `data/navigation-v2.yaml`, so it follows menu changes without edits. Both
use `SITE_URL`, like the other absolute metadata.

## Beta overrides

`beta.xenproject.org` previews changes before production and must stay out of
search results, so a few files differ in its archive. `deploy/beta/public/`
mirrors the archive root: each file there replaces or adds the file at the same
path. `deploy/beta/remove.txt` lists files to delete. Today beta gets its own
`robots.txt` and no `llms.txt`.

`scripts/deploy/package-archives.js` applies the overrides and fails the
pipeline if beta differs from production in any file that is not declared
there, if an override already matches production, if a removed file does not
exist, or if the beta `robots.txt` declares a sitemap. To change what beta
serves, edit `deploy/beta/`, not the build.

The beta server also sends an `X-Robots-Tag: noindex` header, configured on the
host. Crawlers can only see that header on pages they may fetch, so the beta
`robots.txt` blocks only Ghost's private paths for now. Once Google and Bing
show no beta pages, change its `Allow: /` to `Disallow: /`. Issue #6 tracks
this.

## Ghost header and footer

The Ghost blog consumes `/headerfooter.html` as a stable integration boundary.
Astro owns these fragment elements:

- `#block-assets` for cache-busted legacy CSS and the blog shell script;
- `#block-header` for shared header markup;
- `#block-footer` for shared footer markup.

The fragment has no top-level `html` or `body`. Astro post-build hooks rename
the generated page to the flat-file URL, discover the generated
`LegacyLayout` stylesheet, combine the required menu scripts, and inject their
hashed URLs. Keep `check-public-artifact.js` as the acceptance contract for
this behavior. The fragment remains on the legacy shell until Ghost and all
public pages can move together.

## Verification

Run the checks documented in the root README. `npm run check:artifact` validates
the existing `dist/` and enforces routes, RSS, `headerfooter.html`, redirects,
assets, canonical URLs, JSON-LD, `robots.txt`, `llms.txt`, and the 404 contract. `npm run check:boundaries` checks
source-level design-system isolation; `npm run check:dist` runs both without
rebuilding. Use `npm run test:e2e` to build and test one deterministic browser
artifact end to end.
