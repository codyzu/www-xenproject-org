import {expect, test} from './helpers/external-requests';
import type {Page} from '@playwright/test';

const ensureSnapshotFonts = async (page: Page) => {
  // Astro's <Font> component gives each self-hosted family a hashed name, so
  // read the primary family from the design tokens instead of naming it.
  const tokens = ['--xp-font-sans', '--xp-font-mono'];

  for (let attempt = 0; attempt < 2; attempt++) {
    const loaded = await page.evaluate(async fontTokens => {
      const styles = getComputedStyle(document.documentElement);
      const families = fontTokens.map(token => styles.getPropertyValue(token).split(',')[0].trim());
      const fontFaces = await Promise.all(families.map(async family => document.fonts.load(`400 16px ${family}`)));
      return families.every(Boolean) && fontFaces.every(faces => faces.length > 0);
    }, tokens);
    if (loaded) return;
    await page.reload({waitUntil: 'load'});
  }

  expect(false, 'Visual snapshots require Inter and JetBrains Mono to load').toBe(true);
};

const highValuePages = [
  {
    name: 'home',
    path: '/',
    title: /Xen Project/i,
    heading: /Open source virtualization for systems that demand isolation and control/i,
    screenshot: undefined,
  },
  {
    name: 'about',
    path: '/about/',
    title: /About Xen Project/i,
    heading: /^About the Xen Project$/i,
    screenshot: 'about-page.png',
  },
  {
    name: 'become a member',
    path: '/about/become-a-member/',
    title: /Become a member/i,
    heading: /Support the shared foundation behind Xen/i,
    screenshot: undefined,
  },
  {
    name: 'project members',
    path: '/about/project-members/',
    title: /Project members/i,
    heading: /Organizations sustaining the Xen Project/i,
    screenshot: undefined,
  },
  {
    name: 'all projects',
    path: '/projects/all-projects/',
    title: /All projects/i,
    heading: /All projects/i,
    screenshot: 'all-projects-page.png',
  },
  {
    name: 'hypervisor',
    path: '/projects/hypervisor/',
    title: /Xen Hypervisor/i,
    heading: /^The Xen hypervisor\./i,
    screenshot: 'hypervisor-page.png',
  },
  {
    name: 'downloads',
    path: '/resources/downloads/',
    title: /Downloads/i,
    heading: /Downloads/i,
    screenshot: 'downloads-page.png',
  },
  {
    name: 'cloud infrastructure',
    path: '/resources/use-cases/',
    title: /Cloud & Infrastructure/i,
    heading: /Open virtualization for cloud and infrastructure platforms/i,
    screenshot: undefined,
  },
  {
    name: 'summit 2026',
    path: '/resources/summit-2026/',
    title: /Xen Summit 2026/i,
    heading: /^Xen Summit 2026$/i,
    screenshot: 'summit-2026-page.png',
  },
  {
    name: 'past events',
    path: '/resources/past-events/',
    title: /Past Events/i,
    heading: /Past Events Archive/i,
    screenshot: 'past-events-page.png',
  },
  {
    name: 'research',
    path: '/research/',
    title: /Academic Research/i,
    heading: /Academic Research/i,
    screenshot: 'research-page.png',
  },
  {
    name: 'continuous integration',
    path: '/contribute/ci/',
    title: /Continuous Integration/i,
    heading: /Continuous Integration/i,
    screenshot: 'continuous-integration-page.png',
  },
];

test.describe('Astro spike high-value page guardrails', () => {
  for (const pageContract of highValuePages) {
    test(`renders ${pageContract.name}`, async ({page}) => {
      if (pageContract.name === 'summit 2026') {
        await page.route('https://www.youtube.com/embed/**', (route) => route.abort());
      }
      await page.goto(pageContract.path);

      const main = page.locator('main');

      await expect(page).toHaveTitle(pageContract.title);
      await expect(main.getByRole('heading', {name: pageContract.heading})).toBeVisible();
      await expect(page.getByRole('banner')).toBeVisible();
      await expect(main).toBeVisible();
      await expect(page.getByRole('contentinfo')).toBeVisible();
      await expect(page.getByRole('heading', {name: /404/i})).toHaveCount(0);

      if (pageContract.screenshot) {
        if (pageContract.name === 'downloads') await ensureSnapshotFonts(page);
        await page.evaluate(async () => document.fonts.ready);
        await expect(page).toHaveScreenshot(pageContract.screenshot, {
          fullPage: true,
          // Third-party player content varies; protect the recap layout independently.
          mask: pageContract.name === 'summit 2026' ? [page.locator('#highlights iframe')] : [],
          maskColor: '#101828',
          maxDiffPixelRatio: 0.01,
          timeout: 10_000,
        });
      }
    });
  }
});
