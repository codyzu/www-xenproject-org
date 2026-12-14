import {expect, test} from '@playwright/test';
import {mockGitlabGraphQl} from './fixtures/gitlab-pipelines';

test.describe('React island migration guardrails', () => {
  test('hydrates the Astro-owned CI status dashboard island', async ({page}) => {
    await mockGitlabGraphQl(page);
    await page.goto('/contribute/ci/status/');

    const island = page.locator('#ci-status');
    await expect(island).toBeVisible();
    await expect(island.getByRole('heading', {name: 'Last pipeline'})).toBeVisible();
    await expect(island.getByText('Last pipeline run:')).toBeVisible();
    // The pipeline trends chart also links #123456 once Recharts has drawn its
    // axis, so scope to the last-pipeline summary.
    await expect(island.locator('#last-pipeline').getByRole('link', {name: '#123456', exact: true})).toHaveAttribute(
      'href',
      /gitlab\.com\/xen-project\/hardware\/xen\/-\/pipelines\/123456$/,
    );
    await expect(island.locator('#pipeline-trends').getByRole('link', {name: '#123456', exact: true})).toHaveAttribute(
      'href',
      /gitlab\.com\/xen-project\/hardware\/xen\/-\/pipelines\/123456$/,
    );
    await expect(island.getByRole('heading', {name: 'Test filters'})).toBeVisible();
    await expect(island.getByRole('heading', {name: 'Global test status'})).toBeVisible();
    await expect(island.getByRole('heading', {name: 'Job heatmap'})).toBeVisible();
  });

  test('hydrates the Astro-owned CI hardware grid island', async ({page}) => {
    await mockGitlabGraphQl(page);
    await page.goto('/contribute/ci/');

    const island = page.locator('#hardware-grid');
    await island.scrollIntoViewIfNeeded();
    await expect(island).toBeVisible();
    await expect(island.getByText('Test pipeline triggered at:')).toBeVisible();
    await expect(island.getByText('Intel Alder Lake (i5-12600K)')).toBeVisible();
    await expect(island.getByRole('button', {name: 'Next'})).toBeVisible();
    await expect(island.getByRole('button', {name: 'Prev'})).toBeVisible();
    await expect(island.getByRole('link', {name: 'View Pipeline on GitLab'})).toHaveAttribute(
      'href',
      /gitlab\.com\/xen-project\/hardware\/xen\/-\/pipelines\/123456/,
    );
  });

  test('keeps the redesigned About page free of the retired logo wheel', async ({page}) => {
    await page.goto('/about/');

    await expect(page.locator('#logo-wheel')).toHaveCount(0);
    await expect(page.getByRole('heading', {level: 1, name: 'About the Xen Project'})).toBeVisible();
  });

  test('hydrates the Astro-owned Get started logo wheel island', async ({page}) => {
    await page.goto('/contribute/get-started/');

    const island = page.locator('#logo-wheel');
    await island.scrollIntoViewIfNeeded();
    await expect(island.locator('img')).not.toHaveCount(0);
    await expect(island.locator('img').first()).toHaveAttribute('src', /\S/);
  });

  test('keeps the redesigned homepage free of retired React islands', async ({page}) => {
    await page.goto('/');

    await expect(page.locator('#xen-story')).toHaveCount(0);
    await expect(page.locator('#logo-wheel')).toHaveCount(0);
    await expect(page.locator('[data-latest-news]')).toHaveCount(0);
  });

  test('renders Astro-owned research links without legacy React mounts', async ({page}) => {
    await page.goto('/research/');

    const researchLink = page.getByRole('link', {name: 'Read the Full Paper'}).first();
    await expect(researchLink).toBeVisible();
    await expect(researchLink).toHaveAttribute('href', /^https?:\/\//);
    await expect(page.locator('div[data-component="IconButton"]')).toHaveCount(0);

    const search = page.getByRole('searchbox', {name: 'Search Papers:'});
    await search.fill('no matching paper');
    await expect(page.getByText('No papers found matching your search.')).toBeVisible();
    await search.clear();
    await expect(researchLink).toBeVisible();
  });

  for (const paperId of ['barham2003xen', 'thenot2023fastxenblk', 'vanga2018tableau']) {
    test(`renders Astro-owned ${paperId} link without a legacy React mount`, async ({page}) => {
      await page.goto(`/research/${paperId}/`);

      const paperLink = page.getByRole('link', {name: 'Read the Full Paper'});
      await expect(paperLink).toBeVisible();
      await expect(paperLink).toHaveAttribute('href', /^https?:\/\//);
      await expect(page.locator('div[data-component="IconButton"]')).toHaveCount(0);
    });
  }

  test('renders Astro-owned meetup actions without legacy React mounts', async ({page}) => {
    await page.goto('/resources/past-events/spring-meetup-2026/');

    await expect(page.getByRole('link', {name: 'Register now'}).first()).toHaveAttribute('href', /^https?:\/\//);
    await expect(page.getByRole('link', {name: 'View schedule'})).toHaveAttribute('href', /^https?:\/\//);
    await expect(page.locator('div[data-component="IconButton"]')).toHaveCount(0);
  });

});
