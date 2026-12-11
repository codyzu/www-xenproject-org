import {expect, test} from './helpers/external-requests';
import type {Page} from '@playwright/test';
import {settlePage} from './helpers/high-value';

const ensureSnapshotFonts = async (page: Page) => {
  const fonts = ['400 16px "Inter Variable"', '400 16px "JetBrains Mono Variable"'];

  for (let attempt = 0; attempt < 2; attempt++) {
    const loaded = await page.evaluate(async fontDescriptors => {
      const fontFaces = await Promise.all(fontDescriptors.map(async descriptor => document.fonts.load(descriptor)));
      return fontFaces.every(faces => faces.length > 0);
    }, fonts);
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
        // Waits for fonts and every image that can load, such as the About
        // page's eager group photo, which otherwise races the screenshot.
        await settlePage(page);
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
