import {test as base} from '@playwright/test';
import type {BrowserContext} from '@playwright/test';

// A transparent image keeps the element's box without drawing anything, so a
// third-party image renders the same in every environment.
const blankSvg = '<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"/>';

/**
 * Keep a browser context on the site under test.
 *
 * Visual baselines must not depend on what other hosts return, or on whether
 * the machine taking the screenshot can reach them: CI runners can, while
 * cloud sessions and `docker run --network none` cannot. Requests to other
 * origins are therefore answered locally: images with a blank SVG and
 * everything else (embeds, scripts, analytics) with a network error.
 *
 * Routes registered on a page take precedence over these context routes, so
 * a test can still stub a specific third-party response.
 */
export async function isolateFromExternalHosts(context: BrowserContext, baseUrl: string) {
  const siteOrigin = new URL(baseUrl).origin;

  await context.route(
    url => url.origin !== siteOrigin,
    async route => {
      if (route.request().resourceType() === 'image') {
        await route.fulfill({body: blankSvg, contentType: 'image/svg+xml'});
        return;
      }

      await route.abort('blockedbyclient');
    },
  );
}

/**
 * `test` for specs that take screenshots: every page it creates is isolated
 * from external hosts.
 */
export const test = base.extend({
  async context({context, baseURL}, use) {
    if (!baseURL) {
      throw new Error('Visual tests need a baseURL to tell the site under test from external hosts.');
    }

    await isolateFromExternalHosts(context, baseURL);
    await use(context);
  },
});

export {expect} from '@playwright/test';
