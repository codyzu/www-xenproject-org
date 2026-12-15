import {expect} from '@playwright/test';
import {test} from './helpers/external-requests';

test.use({javaScriptEnabled: false});

test('the decision guide and sourced comparisons work without JavaScript', async ({page}) => {
  await page.goto('/technology/when-to-choose-xen/');
  await expect(page.getByRole('heading', {level: 1})).toHaveText('When to choose Xen');
  const guide = page.getByRole('table', {name: 'Workload recommendations'});
  const choices = guide.getByRole('link');
  await expect(choices).toHaveCount(7);
  for (const choice of await choices.all()) {
    const target = await choice.getAttribute('href');
    await expect(page.locator(String(target))).toBeVisible();
  }

  for (const [id, count] of [['xen-vs-kvm', 2], ['server-platforms', 3], ['embedded-hypervisors', 6]] as const) {
    const rows = page.locator('#' + id + ' tbody tr');
    await expect(rows).toHaveCount(count);
    for (const row of await rows.all()) {
      await expect(row.getByRole('link').first()).toHaveAccessibleName(/.+/);
    }
  }

  await expect(page.locator('#embedded-hypervisors')).toContainText('seL4');
  for (const width of [320, 390, 820, 1024, 1440]) {
    await page.setViewportSize({width, height: 900});
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  }
});
