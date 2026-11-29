import { test, expect } from '@playwright/test';

test('strona główna przekierowuje na /stats', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveURL(/\/stats$/);
  await expect(
    page.getByRole('heading', { name: /DIAGNOSTYKA/i })
  ).toBeVisible();
});

test('nawigacja między zakładkami działa', async ({ page }) => {
  await page.goto('/stats');
  await page.getByRole('link', { name: /chat/i }).click();
  await expect(page).toHaveURL(/\/chat$/);
  await page.getByRole('link', { name: /galeria/i }).click();
  await expect(page).toHaveURL(/\/gallery$/);
});
