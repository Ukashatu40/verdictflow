import { AxeBuilder } from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { expect, runs, test } from './server';

const noSideways = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);

test('a story is played and explained, in three languages', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('link', { name: 'SIM swap' }).click();
  await page.getByRole('button', { name: 'Play this story' }).click();
  await expect(page.getByRole('heading', { name: 'Declined' })).toBeVisible();
  await expect(page.getByText('Transfer shortly after a SIM change', { exact: true })).toBeVisible();
  await expect(page.getByText('We stopped a transfer')).toBeVisible();
  await page.getByRole('radio', { name: 'Hausa' }).last().check();
  await expect(page.getByText('Mun dakatar da tura kuɗi')).toBeVisible();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Sauya layin waya');
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Declined' }), 'the address keeps the payment').toBeVisible();
  await expect(page.getByText('Mun dakatar da tura kuɗi'), 'the language is remembered').toBeVisible();
});

test('every story can be shown', async ({ page }) => {
  for (const [story, { payment }] of Object.entries(runs)) {
    await page.goto(`/#/stories/${story}?payment=${payment.transactionId}`);
    await expect(page.getByRole('region', { name: 'Decision' })).toBeVisible();
    expect(await noSideways(page), story).toBe(true);
  }
});

test('while the server sleeps the recording is shown, then the live console', async ({ page, server }) => {
  server.asleep = true;
  await page.goto('/#/stories/mule-account');
  await expect(page.getByText('The free server is waking up')).toBeVisible();
  await page.getByRole('button', { name: 'Play this story' }).click();
  await expect(page.getByRole('heading', { name: 'Declined' })).toBeVisible();
  await expect(page.getByText(/^Recorded /)).toBeVisible();
  server.asleep = false;
  await expect(page.getByText('The free server is waking up')).toBeHidden();
  await expect(page.getByRole('heading', { name: 'Declined' })).toBeVisible();
});

test('a failure says what to do, and the next attempt works', async ({ page, server }) => {
  server.broken.set('/scenarios/ordinary/runs', 429);
  await page.goto('/#/stories/ordinary');
  await page.getByRole('button', { name: 'Play this story' }).click();
  await expect(page.getByRole('alert')).toContainText('Too many requests');
  server.broken.clear();
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByRole('heading', { name: 'Approved' })).toBeVisible();
  await expect(page.getByText('What the customer is told')).toBeHidden();
});

test('the feed gets new payments, filters them and opens one', async ({ page }) => {
  await page.goto('/#/live');
  const rows = page.getByRole('row').filter({ has: page.getByRole('link') });
  await expect(rows).toHaveCount(11); // ten recorded, one from the stream
  await page.getByLabel('Decision').selectOption({ label: 'Sent to review' });
  await expect(rows).toHaveCount(1);
  await expect(page).toHaveURL(/verdict=review/);
  await page.getByLabel('Payment type').selectOption({ label: 'USSD transfer' });
  await expect(page.getByText('No payment fits this choice')).toBeVisible();
  await page.getByRole('button', { name: 'Show all payments' }).click();
  await page.getByRole('button', { name: 'Pause' }).click();
  await expect(page.getByText('Paused')).toBeVisible();
  await page.getByRole('link', { name: '₦190,000, Example Electronics' }).click();
  await expect(page.getByRole('heading', { name: 'Declined' })).toBeVisible();
});

test('unknown addresses lead somewhere', async ({ page }) => {
  await page.goto('/#/payments/none');
  await expect(page.getByRole('alert')).toContainText('This payment is not here');
  await page.goto('/#/stories/none');
  await expect(page.getByText('There is no such story')).toBeVisible();
  await page.goto('/#/nowhere');
  await expect(page.getByText('There is no such page')).toBeVisible();
});

test('works with the keyboard alone', async ({ page }) => {
  await page.goto('/#/stories/sim-swap');
  const play = page.getByRole('button', { name: 'Play this story' });
  await expect(play).toBeVisible();
  for (let i = 0; i < 30 && !(await play.evaluate((b) => b === document.activeElement)); i++) await page.keyboard.press('Tab');
  await expect(play).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'Declined' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Play it again' }), 'the focus stays').toBeFocused();
});

test('no known accessibility faults, in both themes', async ({ page }) => {
  for (const address of ['/', `/#/stories/card-testing?payment=${runs['card-testing']?.payment.transactionId}`, '/#/live']) {
    await page.goto(address);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    if (address.includes('payment')) await expect(page.getByRole('region', { name: 'Decision' })).toBeVisible();
    for (let theme = 0; theme < 2; theme++) {
      const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
      expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(', ')}`), address).toEqual([]);
      await page.getByRole('button', { name: /colours/ }).click();
    }
    expect(await noSideways(page)).toBe(true);
  }
});
