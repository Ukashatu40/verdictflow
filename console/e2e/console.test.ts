import { AxeBuilder } from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { expect, runs, test } from './server';

const noSideways = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
const idOf = (story: string) => runs[story]?.payment.transactionId ?? '';
const isPhone = (page: Page) => (page.viewportSize()?.width ?? 0) < 600;
const decision = (page: Page, name: string) => expect(page.getByRole('region', { name: 'Decision' }).getByRole('heading', { name })).toBeVisible();

test('a story is played and explained, in three languages', async ({ page }) => {
  await page.goto('/#/stories');
  await page.getByRole('link', { name: 'SIM swap' }).click();
  await page.getByRole('button', { name: 'Play this story' }).click();
  await decision(page, 'Declined');
  await expect(page.getByText('Transfer shortly after a SIM change', { exact: true })).toBeVisible();
  await expect(page.getByText('We stopped a transfer')).toBeVisible();
  await page.getByRole('radio', { name: 'Hausa' }).last().check();
  await expect(page.getByText('Mun dakatar da tura kuɗi')).toBeVisible();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Sauya layin waya');
  await page.reload();
  await decision(page, 'Declined');
  await expect(page.getByText('Mun dakatar da tura kuɗi'), 'the language is remembered').toBeVisible();
});

test('every story and every investigation can be shown', async ({ page }) => {
  for (const [story, { payment }] of Object.entries(runs)) {
    for (const address of [`/#/stories/${story}?payment=${payment.transactionId}`, `/#/payments/${payment.transactionId}`]) {
      await page.goto(address);
      await expect(page.getByRole('region', { name: 'Decision' })).toBeVisible();
      expect(await noSideways(page), `${address}`).toBe(true);
    }
  }
});

test('the overview counts the day and leads to the payments behind a number', async ({ page }) => {
  await page.goto('/');
  const declined = page.getByRole('main').getByRole('link', { name: /^Declined/ }).first();
  await expect(declined).toContainText('6');
  await declined.click();
  await expect(page).toHaveURL(/verdict=decline/);
  await expect(page.getByRole('radio', { name: /^Declined/ })).toBeChecked();
});

test('a chart can be read as a table', async ({ page }) => {
  await page.goto('/#/analytics');
  await page.getByText('Show as a table').first().click();
  await expect(page.getByRole('columnheader', { name: 'Declined' }).first()).toBeVisible();
  await expect(page.getByText('94.3%')).toBeVisible();
});

test('an analyst takes a case, thinks twice, escalates and decides', async ({ page }) => {
  await page.goto('/#/cases');
  await page.getByRole('link', { name: /Example Electronics/ }).click();
  await expect(page.getByRole('button', { name: 'Confirm fraud' }), 'nobody has taken it').toBeDisabled();
  await page.getByLabel('Who takes it?').selectOption('Analyst 2');
  await expect(page.getByText('Saved. Analyst 2 has it.')).toBeVisible();

  const escalate = page.getByRole('button', { name: 'Escalate' });
  await escalate.click();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(escalate, 'the focus comes back').toBeFocused();
  await escalate.click();
  await page.getByRole('dialog').getByRole('button', { name: 'Escalate' }).click();
  await expect(page.getByText('A specialist has it now.')).toBeVisible();

  await page.getByRole('button', { name: 'Confirm fraud' }).click();
  await page.getByRole('radio', { name: 'It matches a known fraud pattern' }).check();
  await page.getByRole('dialog').getByRole('button', { name: 'Confirm fraud' }).click();
  await expect(page.getByText('This case is decided: fraud confirmed.')).toBeFocused();
});

test('two analysts and one case: the second one is told, and sees the new state', async ({ page, server }) => {
  const id = server.cases[0]?.caseId ?? '';
  await page.goto(`/#/cases/${id}`);
  await expect(page.getByLabel('Who takes it?')).toBeVisible();
  server.somebodyElseTakes(id);
  await page.getByLabel('Who takes it?').selectOption('Analyst 1');
  await expect(page.getByRole('alert')).toContainText('Somebody else changed this case');
  await expect(page.getByRole('combobox')).toHaveValue('analyst-3');
});

test('a rule is read as a sentence', async ({ page }) => {
  await page.goto('/#/rules');
  await page.getByLabel('Kind').selectOption({ label: 'Transfers' });
  await page.getByRole('link', { name: 'Young account collects from many payers' }).click();
  await expect(page.getByText('Age of the receiving account less than 90 days')).toBeVisible();
});

test('the map of the services is worked with the keyboard and says that it measures nothing', async ({ page }) => {
  await page.goto('/#/services');
  await expect(page.getByText(/not a health display/)).toBeVisible();
  await page.getByRole('button', { name: /^rule-engine/ }).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'rule-engine' })).toBeVisible();
});

test('while the server sleeps the recording is shown, then the live console', async ({ page, server }) => {
  server.asleep = true;
  await page.goto('/#/stories/mule-account');
  await expect(page.getByText(/The free server is waking up/)).toBeVisible();
  await page.getByRole('button', { name: 'Play this story' }).click();
  await decision(page, 'Declined');
  await page.goto(`/#/cases/${server.cases[0]?.caseId}`);
  await expect(page.getByText(/This is a recorded case/)).toBeVisible();
  await expect(page.getByLabel('Who takes it?')).toBeDisabled();
  server.asleep = false;
  await expect(page.getByText(/The free server is waking up/)).toBeHidden();
  await expect(page.getByLabel('Who takes it?')).toBeEnabled();
});

test('a failure says what to do, and the next attempt works', async ({ page, server }) => {
  server.broken.set('/scenarios/ordinary/runs', 429);
  await page.goto('/#/stories/ordinary');
  await page.getByRole('button', { name: 'Play this story' }).click();
  await expect(page.getByRole('alert')).toContainText('Too many requests');
  server.broken.clear();
  await page.getByRole('button', { name: 'Try again' }).click();
  await decision(page, 'Approved');
  await expect(page.getByText('What the customer is told')).toBeHidden();
});

test('one broken part leaves the rest of the overview alone', async ({ page, server }) => {
  server.broken.set('/cases', 500);
  await page.goto('/');
  await expect(page.getByRole('alert').first()).toBeVisible({ timeout: 15_000 });
  await expect(page.getByRole('heading', { name: 'Risk pulse' })).toBeVisible();
});

test('the payments get new ones, are filtered, sorted and opened', async ({ page }) => {
  await page.goto('/#/live');
  const rows = page.getByRole('main').locator('tbody tr');
  await expect(rows).toHaveCount(11); // ten recorded, one from the stream
  await page.getByRole('radio', { name: /^Sent to review/ }).check();
  await expect(rows).toHaveCount(1);
  await expect(page).toHaveURL(/verdict=review/);
  await page.getByLabel('Payment type').selectOption({ label: 'USSD transfer' });
  await expect(page.getByText('No payment fits these filters')).toBeVisible();
  await page.getByRole('button', { name: 'Show all payments' }).click();
  const town = runs['new-phone']?.payment.city ?? ''; // the recording falls into other towns every time
  await page.getByLabel('Filter by text').pressSequentially(`electronics ${town.toLowerCase()}`);
  await expect(page.getByLabel('Filter by text'), 'no key is lost').toHaveValue(`electronics ${town.toLowerCase()}`);
  await expect(rows).not.toHaveCount(11);
  await expect(rows.first()).toContainText('Example Electronics');
  await page.getByLabel('Filter by text').fill('');
  await page.getByRole('button', { name: 'Pause' }).click();
  await expect(page.getByText('Paused')).toBeVisible();
  if (!isPhone(page)) {
    await page.getByRole('button', { name: 'Amount' }).click();
    await expect(rows.first()).toContainText('₦190,000');
    await expect(page.getByRole('columnheader', { name: 'Amount' })).toHaveAttribute('aria-sort', 'descending');
  }
  await page.keyboard.press('/');
  await expect(page.getByLabel('Find a payment')).toBeFocused();
  await page.keyboard.type('trf-001');
  await page.keyboard.press('Enter');
  await expect(rows).toHaveCount(1);
  await rows.getByRole('link').click();
  await decision(page, 'Declined');
});

test('the risk pulse as a trend, one verdict switched off, and the choice is remembered', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('radio', { name: 'Trend' }).check();
  const approved = page.getByRole('list', { name: 'Lines of the chart' }).getByRole('button', { name: 'Approved' });
  await expect(approved).toHaveAttribute('aria-pressed', 'true');
  await approved.click();
  await expect(approved).toHaveAttribute('aria-pressed', 'false');
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.map((v) => v.id)).toEqual([]);
  expect(await noSideways(page)).toBe(true);
  await page.reload();
  await expect(page.getByRole('radio', { name: 'Trend' })).toBeChecked();
});

test('analytics as bars or as a trend, with the numbers in a table both ways', async ({ page }) => {
  await page.goto('/#/analytics');
  await page.getByRole('radio', { name: 'Trend' }).check();
  await expect(page.getByRole('list', { name: 'Lines of the chart' })).toHaveCount(3);
  await page.getByRole('region', { name: 'By type of payment' }).getByRole('button', { name: 'Bank transfer' }).click();
  await page.getByRole('region', { name: 'By type of payment' }).getByText('Show as a table').click();
  await expect(page.getByRole('columnheader', { name: 'USSD transfer' })).toBeVisible();
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.map((v) => v.id)).toEqual([]);
  expect(await noSideways(page)).toBe(true);
  await page.reload();
  await expect(page.getByRole('radio', { name: 'Trend' })).toBeChecked();
});

test('light or dark, and the choice is remembered', async ({ page }) => {
  await page.goto('/');
  const ground = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  const dark = await ground();
  await page.getByRole('button', { name: 'Use light colours' }).click();
  await expect.poll(ground).not.toBe(dark);
  await page.reload();
  expect(await ground(), 'before anybody clicks again').not.toBe(dark);
  await page.getByRole('button', { name: 'Use dark colours' }).click();
  await expect.poll(ground).toBe(dark);
});

test('the menu', async ({ page }) => {
  await page.goto('/');
  if (isPhone(page)) {
    await page.getByRole('button', { name: 'Open the menu' }).click();
    await page.getByRole('dialog').getByRole('link', { name: 'Rules' }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
  } else {
    await page.getByRole('button', { name: 'Narrow the menu' }).click();
    await page.reload();
    await expect(page.getByRole('button', { name: 'Widen the menu' }), 'the choice is remembered').toBeVisible();
    await page.getByRole('navigation', { name: 'Console' }).getByRole('link', { name: 'Rules' }).click();
  }
  await expect(page.getByRole('heading', { level: 1, name: 'Rules' })).toBeVisible();
});

test('unknown addresses lead somewhere', async ({ page }) => {
  for (const [address, words] of Object.entries({ 'payments/none': 'This is not here any more', 'stories/none': 'There is no such story', 'cases/none': 'This case is not here any more', 'rules/none': 'There is no such rule', nowhere: 'There is no such page' })) {
    await page.goto(`/#/${address}`);
    await expect(page.getByRole('main').getByText(words).first()).toBeVisible();
  }
});

test('works with the keyboard alone', async ({ page }) => {
  await page.goto('/#/stories/sim-swap');
  const play = page.getByRole('button', { name: 'Play this story' });
  await expect(play).toBeVisible();
  for (let i = 0; i < 40 && !(await play.evaluate((b) => b === document.activeElement)); i++) await page.keyboard.press('Tab');
  await expect(play).toBeFocused();
  await page.keyboard.press('Enter');
  await decision(page, 'Declined');
  await expect(page.getByRole('button', { name: 'Play it again' }), 'the focus stays').toBeFocused();
});

const SCREENS: Record<string, string> = {
  overview: '/',
  payments: '/#/live',
  investigation: `/#/payments/${idOf('mule-account')}`,
  'review queue': '/#/cases',
  rules: '/#/rules',
  'one rule': '/#/rules/TRF-004',
  analytics: '/#/analytics',
  stories: '/#/stories',
  'played story': `/#/stories/card-testing?payment=${idOf('card-testing')}`,
  services: '/#/services',
};
for (const [name, address, theme] of Object.entries(SCREENS).flatMap((screen) => [[...screen, 'dark'] as const, [...screen, 'light'] as const])) {
  test(`${name}, ${theme}: no known accessibility faults, nothing sticks out`, async ({ page }) => {
    await page.addInitScript((chosen) => localStorage.setItem('theme', chosen), theme);
    await page.goto(address);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.getByText(/^Loading/)).toHaveCount(0);
    const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
    expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(', ')}`)).toEqual([]);
    expect(await noSideways(page)).toBe(true);
  });
}

test('a case with its dialog has no known accessibility faults', async ({ page, server }) => {
  await page.goto(`/#/cases/${server.cases[0]?.caseId}`);
  await page.getByLabel('Who takes it?').selectOption('Analyst 1');
  await page.getByRole('button', { name: 'Mark as honest' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  expect((await new AxeBuilder({ page }).analyze()).violations.map((v) => v.id)).toEqual([]);
});
