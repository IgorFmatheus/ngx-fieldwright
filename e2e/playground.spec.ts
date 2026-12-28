import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

/** Axe violations, once animations settle (a message fading in has no final contrast yet). */
const audit = async (page: Page) => {
  await page.waitForFunction(() =>
    document.getAnimations().every((a) => a.playState !== 'running'),
  );
  return (
    await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .analyze()
  ).violations;
};

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('fw-form')).toBeVisible();
});

test('the "All kinds" form is filled in and submitted with the keyboard alone', async ({
  page,
}) => {
  const preview = page.locator('fw-form');
  await page.getByLabel('Definition (JSON)').focus();
  const tab = () => page.keyboard.press('Tab');

  await tab();
  await expect(preview.getByLabel('Full name')).toBeFocused();
  await page.keyboard.type('Ana Souza');
  await tab();
  await expect(preview.getByLabel('Age')).toBeFocused();
  await page.keyboard.type('30');
  await tab();
  await expect(preview.getByRole('combobox', { name: 'Plan' })).toBeFocused();
  await page.keyboard.press('Enter');
  await page.getByRole('option', { name: 'Pro' }).waitFor();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect(preview.getByRole('combobox', { name: 'Plan' })).toContainText('Pro');
  await tab();
  await expect(preview.getByLabel('Start date')).toBeFocused();
  await page.keyboard.type('1/15/2026');
  await tab(); // calendar button
  await tab();
  await expect(preview.getByLabel('End date')).toBeFocused();
  await page.keyboard.type('1/20/2026');
  await tab(); // calendar button
  await tab();
  await expect(preview.getByLabel('CEP', { exact: true })).toBeFocused();
  await page.keyboard.type('01310-100');
  await tab();
  await expect(preview.getByLabel('City', { exact: true })).toBeFocused();
  await page.keyboard.type('São Paulo');
  await tab();
  await expect(preview.getByLabel('I accept the terms')).toBeFocused();
  await page.keyboard.press('Space');
  await tab();
  await expect(preview.getByRole('button', { name: 'Submit' })).toBeFocused();
  await page.keyboard.press('Enter');

  const submitted = JSON.parse((await page.locator('.submitted').textContent()) ?? '{}');
  expect(submitted).toEqual({
    name: 'Ana Souza',
    age: 30,
    plan: 'pro',
    start: '2026-01-15',
    end: '2026-01-20',
    address: { cep: '01310-100', city: 'São Paulo' },
    terms: true,
  });
});

test('Enter in a text box submits a valid form', async ({ page }) => {
  const editor = page.getByLabel('Definition (JSON)');
  await editor.fill(
    JSON.stringify({
      schemaVersion: 1,
      id: 'one',
      fields: [{ kind: 'text', name: 'nick', label: 'Nickname' }],
    }),
  );
  const box = page.locator('fw-form').getByLabel('Nickname');
  await box.fill('  Ana  ');
  await box.press('Enter');
  await expect(page.locator('.submitted')).toContainText('"nick": "Ana"');
});

test('a failed submit focuses the first error', async ({ page }) => {
  await page.locator('fw-form').getByRole('button', { name: 'Submit' }).click();
  await expect(page.locator('fw-form').getByLabel('Full name')).toBeFocused();
  await expect(page.locator('fw-form')).toContainText('Full name is required');
  await expect(page.locator('.submitted')).toHaveCount(0);
});

test('no WCAG 2.2 AA violations before and after a failed submit', async ({ page }) => {
  expect(await audit(page)).toEqual([]);
  await page.locator('fw-form').getByRole('button', { name: 'Submit' }).click();
  await expect(page.locator('fw-form')).toContainText('Full name is required');
  expect(await audit(page)).toEqual([]);
});
