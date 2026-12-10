# Maintainer documentation

Start with the guide that matches the work you are doing.

## Contribute content

- [Add a page](adding-pages.md): MDX, Astro, routes, redirects, and navigation.
- [Use images](images.md): asset locations, formats, and accessibility.
- [Add a research paper](../research/README.md): BibTeX requirements.

## Build and design

- [Site architecture](architecture.md): build output, layouts, legacy boundaries,
  routing, deployment, and the Ghost shell.
- [npm scripts](scripts.md): primary workflows, run-only checks, and focused
  browser commands.
- [Design system](design-system.md): current components, tokens, page composition,
  writing, responsive behavior, and navigation interaction.
- [Illustration system](illustration-system.md): reusable scene architecture and
  art direction.

## Operate and verify

- [CI pipeline and test performance](ci.md): job layout, deployment hook
  constraints, and why builds and browser tests are tuned the way they are.
- [Deployment hook](deployment-hook.md): how the hosting servers deploy beta
  and production from pipeline webhooks, with a reconstructed copy of the script.
- [Download data](downloads.md)
- [Unified search](search.md)
- [Screenshot review](screenshots.md)
- [Copy-parity regression tests](copy-parity.md)

Run `npm run test:docs` after changing documentation. The repository-level
[README](../README.md) contains the short setup and verification path.
