import {expect} from '@playwright/test';
import {test} from './helpers/external-requests';

test.use({javaScriptEnabled: false});

test('the decision guide and sourced comparisons work without JavaScript', async ({page}) => {
  await page.goto('/technology/when-to-choose-xen/');
  await expect(page.getByRole('heading', {level: 1})).toHaveText('When to choose Xen');
  await expect(page.locator('main')).toContainText('Xen is an open source type-1 hypervisor');
  await expect(page.locator('#private-cloud')).toContainText('quotas');
  await expect(page.locator('#platform-support tbody tr td:last-child a')).toHaveCount(3);
  const guide = page.getByRole('table', {name: 'Workload recommendations'});
  const choices = guide.getByRole('link');
  await expect(choices).toHaveCount(10);
  for (const choice of await choices.all()) {
    const target = await choice.getAttribute('href');
    await expect(page.locator(String(target))).toBeVisible();
  }

  for (const [id, count] of [['xen-vs-kvm', 2], ['server-platforms', 3], ['embedded-hypervisors', 6]] as const) {
    const rows = page.locator('#' + id + ' tbody tr');
    await expect(page.locator('#' + id + ' caption')).toBeVisible();
    await expect(rows).toHaveCount(count);
    for (const row of await rows.all()) {
      await expect(row.getByRole('link').first()).toHaveAccessibleName(/.+/);
    }
  }

  await expect(page.locator('#embedded-hypervisors')).toContainText('seL4');
  for (const width of [320, 390, 820, 1024, 1440]) {
    await page.setViewportSize({width, height: 900});
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    const cellsFit = await page.locator('main table td').evaluateAll(cells => cells.every(cell => {
      const bounds = cell.getBoundingClientRect();
      return bounds.width > 0 && bounds.left >= 0 && bounds.right <= globalThis.innerWidth;
    }));
    expect(cellsFit).toBe(true);
    if (width >= 1024) {
      const wrapped = await guide.locator('tbody th').evaluateAll(headers => headers.filter(header => {
        const range = document.createRange();
        range.selectNodeContents(header);
        return range.getClientRects().length > 1;
      }).map(header => header.textContent));
      expect(wrapped).toEqual([]);
    }
  }
});

test('the opening and comparisons stand alone in extracted HTML text', async ({page}) => {
  await page.goto('/technology/when-to-choose-xen/');
  const opening = (await page.locator('main h1 + p').textContent())?.trim();
  expect(opening).toMatch(/^Xen is an open source type-1 hypervisor that runs directly on hardware\./);
  expect(opening?.split(/(?<=\.)\s+/).length).toBeLessThanOrEqual(4);
  expect(opening).toContain('Choose Xen');

  const description = await page.locator('meta[name="description"]').getAttribute('content');
  for (const name of ['pKVM', 'ACRN', 'Jailhouse', 'Bao', 'seL4']) {
    expect(description).toContain(name);
  }

  for (const [id, heading, caption] of [
    ['xen-vs-kvm', /Xen vs KVM/, /VM management/],
    ['server-platforms', /XCP-ng vs XenServer vs Proxmox VE/, /commercial support/],
    ['embedded-hypervisors', /Xen vs pKVM, ACRN, Jailhouse, Bao and seL4/, /Isolation models/],
  ] as const) {
    const section = page.locator('#' + id);
    await expect(section.getByRole('heading', {level: 2})).toHaveText(heading);
    await expect(section.getByRole('table', {name: caption})).toBeVisible();
  }

  await page.setViewportSize({width: 390, height: 844});
  // textContent includes visually hidden and aria-hidden nodes, as a simple HTML extractor would.
  const cells = await page.locator('table.comparison td').evaluateAll(elements => elements.map(cell => {
    const column = cell.closest('table')?.querySelectorAll('thead th')[(cell as HTMLTableCellElement).cellIndex];
    return {
      heading: column?.textContent,
      label: cell.getAttribute('data-label'),
      text: cell.textContent?.trim(),
      mobileLabel: getComputedStyle(cell, '::before').content,
    };
  }));
  expect(cells.length).toBeGreaterThan(0);
  for (const {heading, label, text, mobileLabel} of cells) {
    expect(label).toBe(heading);
    expect(text).not.toContain(heading);
    expect(mobileLabel).toContain(heading);
  }
});

test('each citation matches its source and keeps its first appearance number', async ({page}) => {
  await page.goto('/technology/when-to-choose-xen/');
  const links = await page.locator('main .refs a').evaluateAll(nodes => nodes.map(node => ({
    href: node.getAttribute('href'),
    number: node.textContent,
  })));
  const urls = [...new Set(links.map(link => link.href))];
  expect(urls).toContain('https://www.proxmox.com/en/products/proxmox-virtual-environment/pricing');

  const correction = page.getByRole('link', {name: /Suggest a correction/});
  const feedback = page.getByRole('link', {name: 'Have a suggestion?'});
  await expect(correction).toHaveAttribute('href', String(await feedback.getAttribute('href')));
  expect(await page.locator('#sources ol a').evaluateAll(nodes => nodes.map(node => node.getAttribute('href')))).toEqual(urls);
  for (const {href, number} of links) {
    expect(number).toBe('[' + String(urls.indexOf(href) + 1) + ']');
  }
});
