import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

test('demo loads without WCAG 2.2 AA violations', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('demo-root')).toBeVisible();

  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();

  expect(results.violations).toEqual([]);
});
