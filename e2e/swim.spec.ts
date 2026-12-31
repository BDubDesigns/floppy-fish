import { expect, test, type Page } from '@playwright/test';

const distance = async (page: Page): Promise<number> =>
  Number(await page.locator('body').getAttribute('data-distance'));

test('the river waits, and the fish swims only while asked', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('body')).toHaveAttribute('data-view', 'ready');
  await page.waitForTimeout(500);
  expect(await distance(page)).toBe(0);

  await page.keyboard.down('Space');
  await expect.poll(() => distance(page)).toBeGreaterThan(3);
  await page.keyboard.up('Space');

  // It glides to a stop, then stays there.
  await expect
    .poll(async () => {
      const before = await distance(page);
      await page.waitForTimeout(300);
      return (await distance(page)) - before;
    })
    .toBe(0);
});
