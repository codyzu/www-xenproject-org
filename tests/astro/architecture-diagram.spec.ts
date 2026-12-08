import AxeBuilder from '@axe-core/playwright';
import {expect, test} from '@playwright/test';

const route = '/technology/architecture/';

test.describe('Interactive Xen architecture', () => {
  test('explores components and switches configurations with the keyboard', async ({page}) => {
    await page.goto(route);
    const diagram = page.locator('[data-architecture]');
    const conventional = diagram.locator('[data-view="conventional"]');
    const disaggregated = diagram.locator('[data-view="disaggregated"]');
    await expect(conventional).toBeVisible();
    await expect(disaggregated).toBeHidden();

    for (const id of ['dom0', 'guest', 'xen', 'hardware']) {
      const component = conventional.locator(`[data-component="${id}"]:visible`).first();
      await component.focus();
      await expect(component).toBeFocused();
      await page.keyboard.press('Enter');
      await expect(page.locator(`#architecture-${id}`)).toHaveAttribute('open', '');
      await expect(component).toHaveAttribute('aria-current', 'true');
    }

    const driverView = diagram.getByRole('button', {name: 'Driver domains', exact: true});
    await driverView.focus();
    await page.keyboard.press('Enter');
    await expect(disaggregated).toBeVisible();
    await expect(conventional).toBeHidden();
    await expect(driverView).toHaveAttribute('aria-pressed', 'true');

    const driver = disaggregated.locator('[data-component="driver"]:visible').first();
    await driver.focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('#architecture-driver')).toHaveAttribute('open', '');
    await expect(driver).toHaveAttribute('aria-current', 'true');

    const dom0less = diagram.locator('[data-view="dom0less"]');
    await diagram.getByRole('button', {name: 'Dom0less', exact: true}).click();
    await expect(dom0less).toBeVisible();
    await expect(page.locator('#architecture-driver')).toBeHidden();
    await expect(page.locator('#architecture-boot')).toBeVisible();
    await expect(diagram.locator('[aria-current="true"]')).toHaveCount(0);
    const boot = dom0less.locator('[data-component="boot"]:visible').first();
    await boot.click();
    await expect(page.locator('#architecture-boot')).toHaveAttribute('open', '');
    await expect(dom0less.locator('.scene-desktop .io-path')).toHaveCount(2);

    await diagram.getByRole('link', {name: 'I/O path'}).click();
    await expect(page.locator('#architecture-io')).toHaveAttribute('open', '');

    await diagram.getByRole('button', {name: 'Conventional', exact: true}).click();
    await expect(conventional).toBeVisible();
    await expect(disaggregated).toBeHidden();
    await expect(page.locator('#architecture-driver')).toBeHidden();
    await expect(page.locator('#architecture-boot')).toBeHidden();

    const accessibility = await new AxeBuilder({page}).include('[data-architecture]').analyze();
    expect(accessibility.violations.filter(violation => ['serious', 'critical'].includes(violation.impact ?? ''))).toEqual([]);
  });

  for (const width of [390, 834, 1440]) {
    test(`keeps every configuration readable at ${width}px`, async ({browser}, testInfo) => {
      const context = await browser.newContext({
        viewport: {width, height: 1000},
        hasTouch: true,
        reducedMotion: 'reduce',
        baseURL: String(testInfo.project.use.baseURL),
      });
      const page = await context.newPage();
      try {
        await page.goto(route);
        const diagram = page.locator('[data-architecture]');
        const buttons = {conventional: 'Conventional', disaggregated: 'Driver domains', dom0less: 'Dom0less'};
        for (const [view, button] of Object.entries(buttons)) {
          await diagram.getByRole('button', {name: button, exact: true}).tap();

          await expect(diagram.locator(`[data-view="${view}"]`)).toBeVisible();
          expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
          const overlappingDomains = await diagram.locator(`[data-view="${view}"] svg:visible`).evaluate(svg => {
            const domains = [...svg.querySelectorAll('rect.domain')].map(rect => rect.getBoundingClientRect());
            return domains.some((a, i) => domains.slice(i + 1).some(b => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top));
          });
          expect(overlappingDomains, 'Separate domain boundaries must not overlap').toBe(false);
          const id = {conventional: 'dom0', disaggregated: 'driver', dom0less: 'boot'}[view]!;
          const component = diagram.locator(`[data-view="${view}"] [data-component="${id}"]:visible`).first();
          const bounds = await component.boundingBox();
          expect(bounds).not.toBeNull();
          expect(bounds!.width).toBeGreaterThanOrEqual(44);
          expect(bounds!.height).toBeGreaterThanOrEqual(44);
          await component.tap();
          await expect(page.locator(`#architecture-${id}`)).toHaveAttribute('open', '');
        }
      } finally {
        await context.close();
      }
    });
  }

  test('preserves every diagram and native explanations without JavaScript', async ({browser}, testInfo) => {
    const context = await browser.newContext({javaScriptEnabled: false, baseURL: String(testInfo.project.use.baseURL)});
    const page = await context.newPage();
    try {
      await page.goto(route);
      await expect(page.locator('h1')).toHaveCount(1);
      await expect(page.locator('h1')).toContainText('Xen architecture');
      await expect(page.locator('main')).toContainText('open-source type-1 hypervisor');
      for (const model of ['Driver domains', 'Stub domains', 'Dom0less', 'XSM and FLASK']) {
        await expect(page.locator('#deployment-models').getByRole('heading', {name: model, exact: true})).toBeVisible();
      }

      const diagram = page.locator('[data-architecture]');
      await expect(diagram.locator('[data-view="conventional"]')).toBeVisible();
      await expect(diagram.locator('[data-view="disaggregated"]')).toBeVisible();
      await expect(diagram.locator('[data-view="dom0less"]')).toBeVisible();
      // Each view carries a heading and its I/O path as text, for readers without the drawing.
      const headings = {conventional: 'Conventional deployment', disaggregated: 'Deployment with a driver domain', dom0less: 'Dom0less deployment'};
      for (const [view, heading] of Object.entries(headings)) {
        const section = diagram.locator(`[data-view="${view}"]`);
        await expect(section.getByRole('heading', {level: 3, name: heading, exact: true})).toBeVisible();
        await expect(section.locator('.io-steps li')).toHaveCount(3);
      }
      await expect(diagram.locator('[data-view="disaggregated"] .io-steps')).toContainText('Dom0 is not on this path');
      for (const id of ['dom0', 'guest', 'io', 'driver', 'boot', 'xen', 'hardware']) {
        const view = id === 'driver' ? 'disaggregated' : id === 'boot' ? 'dom0less' : 'conventional';
        // The I/O path is reached from the legend, outside the per-view diagrams.
        const scope = id === 'io' ? diagram : diagram.locator(`[data-view="${view}"]`);
        const component = scope.locator(`[data-component="${id}"]:visible`).first();
        await component.click();
        await expect(page).toHaveURL(new RegExp(`#architecture-${id}$`));
        const explanation = page.locator(`#architecture-${id}`);
        await expect(explanation).toHaveAttribute('data-explanation');
        if (!(await explanation.evaluate(element => (element as HTMLDetailsElement).open))) {
          await explanation.locator('summary').click();
        }
        await expect(explanation).toHaveAttribute('open', '');
        await expect(explanation.locator('a[href^="https://"]').first()).toBeVisible();
      }
    } finally {
      await context.close();
    }
  });
});
