# CI pipeline and test performance

This page explains how `.gitlab-ci.yml` is laid out, what the deployment hook
depends on, and why the build and browser tests are tuned the way they are.
Read it before changing CI jobs, the Playwright configuration, or the
performance settings in `astro.config.mjs` and `uno.config.ts`.

## Pipeline layout

Merge request and `main` pipelines run on GitLab SaaS runners
(`saas-linux-small-amd64`: 2 vCPUs, 8 GB).

| Job | Runs | Purpose |
| --- | --- | --- |
| `check` | every pipeline | Lint, typecheck, documentation links, and unit tests. Runs beside the build. |
| `deploy` | `main` and merge requests | Builds the site and packages it twice: `site.tar.gz` for beta, with the overrides in `deploy/beta/`, and `site-production.tar.gz`, unchanged. Despite its name, it does not deploy anything. |
| `test` | branch pushes without a merge request | Builds and validates the site without packaging it. |
| `playwright:high-value` | `main` and merge requests | Responsive, navigation, and homepage browser tests against `site-production.tar.gz`. |
| `playwright:search` | `main` and merge requests | Re-indexes the artifact with synthetic Ghost records and runs the search tests. |
| `playwright:fixture 1/2`, `2/2` | `main` and merge requests | Builds the fixture site (`build:test`) and runs every other browser test, including all screenshots and copy parity, split over two runners. |
| `publish` | `main` | Renames the tested `site-production.tar.gz` to `site.tar.gz` for production, without changing it. |

The two artifact Playwright jobs start as soon as `deploy` finishes and run
in parallel. `playwright:fixture` needs no upstream job and starts at once.
`publish` waits for `deploy`, `check`, and every Playwright job.

`playwright:fixture` tests its own fixture build rather than the `deploy`
artifact because download data and Ghost posts are rendered into the HTML at
build time, and the screenshot baselines are generated from the fixture
build. Each shard takes about 3.3 minutes, so both finish before
`playwright:high-value` (about 4 minutes after the pipeline starts) and add no
wall time. Benchmarked over three pipelines each: median 239 seconds without
the job, 240 seconds with it, at the cost of about 6.5 extra runner-minutes
per pipeline. If the suite grows until a shard finishes last, raise
`parallel:` rather than moving tests back out of CI.

## Deployment hook constraints

The hosting servers deploy from a GitLab pipeline webhook, not from a CI job
([Deployment hook](deployment-hook.md) has the details and a reconstructed
copy of the script):

- The hook acts only when the **whole pipeline** succeeds. Any failing job,
  including `check` and any Playwright job, blocks both beta and production.
- Merge request pipelines and `main` deploy beta from the `site.tar.gz`
  artifact of the job named `deploy`. `main` also deploys production from the
  job named `publish`.
- The hook selects jobs **by name only**. The stage does not matter.

So when changing CI:

- Keep exactly one job named `deploy` and one named `publish`, each with
  `site.tar.gz` (containing a top-level `public/` directory) as an artifact.
  The hook only reads that file name, so `deploy`'s `site.tar.gz` must stay
  the beta archive and `publish`'s the production one.
  Never use `parallel:` on them: GitLab would rename them (`deploy 1/2`).
- Renaming `deploy` needs a coordinated change to the hook script.
- New jobs may be added freely. They gate deployment automatically.
- `allow_failure` or manual jobs change what "pipeline succeeded" means.
  Consider the hook before adding one.

## Build performance

- **Image cache.** Astro stores optimized images in
  `node_modules/.astro/assets/`, which `npm ci` deletes. CI persists them in
  `.cache/astro-assets/` and prunes entries the build did not emit. A cache
  miss re-encodes all images (about 40 seconds on SaaS runners); a hit takes
  about 1 second. Entries are content-addressed, so a hit yields the same
  bytes as a fresh encode.
- **No tree-shaking in the prerender bundle.** `astro.config.mjs` disables
  Rollup tree-shaking for the build-time-only prerender environment. Deeply
  nested composed pages made tree-shaking cost about 20 seconds. Client
  bundles keep normal tree-shaking.
- **UnoCSS extraction** (`uno.config.ts`):
  - `node_modules` is excluded from the extraction pipeline.
  - Icon collections are registered explicitly.
  - A blocklist skips tokens that contain none of `uno-`, `xen-`, or `i-`.
    **A new utility, rule, or shortcut without one of these prefixes is
    silently ignored.** Extend the blocklist pattern when adding one.

## Browser test performance

### Two workers in CI

`playwright.astro.config.ts` runs two workers in CI. On a benchmark pinned to
two CPUs, the high-value job dropped from 3m30s to 2m11s with identical
results. Each test uses its own browser context. CI keeps two retries as a
backstop for timing-sensitive screenshots.

### Waiting for images

`settlePage` in `tests/astro/helpers/high-value.ts` skips lazy images below the
viewport that have not loaded, and only decodes images that have. Lazy images
below the fold never start loading, so waiting for them cost about 5 seconds
per page load. Every image that can load, including all hero media captured by
screenshots, is still awaited.

### WebKit emulates an iPhone

The `webkit-mobile` project uses the iPhone 13 device profile, which renders at
a 3x device scale factor. Headless WebKit paints in software, and the visually
rich pages (the homepage and the safety page) render at roughly one frame
per second at that scale. Widening the viewport makes it much worse: a
1440-pixel viewport becomes a 4320-pixel-wide surface. Playwright waits for
animation frames before most actions, so these tests spend most of their time
waiting.

That is why:

- `homepage-latest.spec.ts` runs its tablet and desktop widths only in
  `chromium-desktop`. WebKit keeps the narrow mobile case, the only width that
  matches a real iPhone.
- `search.spec.ts` starts on `/about/governance/`, a light page with the same
  shared header and search dialog, instead of the homepage.
- The `homepage on mobile WebKit` high-value test is marked `test.slow()`
  (90s instead of 30s). It took 32s once on `main` while sharing the runner's
  two CPUs with a Chromium worker, and passed in 19s on retry.

When adding WebKit tests, stay at phone widths and prefer light pages unless
the test is specifically about a heavy page.

## Visual baselines

Screenshot baselines exist only for Linux (`*-linux.png`), generated in the
Playwright Docker image that CI uses. On other platforms, such as macOS,
`npm run test:e2e` still runs every functional assertion but skips screenshot
comparisons (`ignoreSnapshots` in `playwright.astro.config.ts`). Copy-parity
ARIA snapshots are platform independent and have their own `copy-parity`
project, so they are always compared.

Screenshots must render the same in CI, in a cloud session, and on a
developer's machine. Three things make that true:

- **One renderer.** Baselines come from CI's image
  (`mcr.microsoft.com/playwright:v<version>-noble`, the version taken from
  the pinned `@playwright/test`), always as `linux/amd64` like CI's runners.
  Installed system fonts, font rendering settings, and CPU architecture vary
  between machines; the image does not.
- **Self-hosted fonts.** Inter and JetBrains Mono ship with the site (see the
  [design system](design-system.md)). A Google Fonts outage or an upstream
  font update can no longer change a screenshot.
- **No external hosts.** Screenshot specs import `test` from
  `tests/astro/helpers/external-requests.ts`, and `createProfilePage`
  applies the same isolation. Requests to other origins get a blank image
  (for images) or a network error (for everything else), so third-party
  images and embeds render identically whether or not the machine can reach
  them. Use that `test` in any new spec that takes screenshots.

To check or regenerate the baselines, from any machine with Docker, build the
fixture artifact and then run the suite in the image:

```sh
npm run build:test
npm run test:e2e:snapshots          # check
npm run test:e2e:snapshots:update   # rewrite changed baselines
```

Like the other focused commands, these test the existing `dist/`; the built
site is static files, so it can come from any machine. They run every
browser test except copy parity and search. Extra arguments go to
Playwright, for example
`npm run test:e2e:snapshots:update -- tests/astro/matrix.spec.ts`.
When `playwright:fixture` fails on a screenshot, its job artifacts hold the
expected, actual, and diff images under `tests/astro-results/`.
Test dependencies (Playwright, axe, `astro preview`) contain native binaries,
so they are installed inside the container, in a Docker volume; a macOS
`node_modules` is never used. Review the changed PNGs before committing them.

On Apple Silicon, the amd64 image runs through Rosetta: enable it in Docker
Desktop, or start Colima with `colima start --vm-type vz --vz-rosetta`.
`PLAYWRIGHT_DOCKER_PLATFORM=linux/arm64` runs the native image instead, which
is faster but may not match CI pixel for pixel.

When bumping `@playwright/test`, update the `.playwright` and
`playwright:fixture` job images in `.gitlab-ci.yml` to the same version and
regenerate the baselines.

## Measure before tuning

Compare per-job and per-step timings in the GitLab job logs (each script
command is timestamped). A reference point for the changes above:

| | Before | After |
| --- | --- | --- |
| Merge request pipeline | 11m03s | 7m11s (including a 2m15s image pull) |
| `npm run build` in `deploy` | 89s | 23s (warm image cache) |
| High-value tests | 4m36s | 2.2 min |

These figures predate the WebKit and two-worker changes. The Playwright Docker
image pull varies between about 25 seconds and over 2 minutes per job and is
now one of the largest remaining costs.
