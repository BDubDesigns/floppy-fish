import { expect, test, type Page } from '@playwright/test';

const distance = async (page: Page): Promise<number> =>
  Number(await page.locator('body').getAttribute('data-distance'));

/** Starts the river with the keyboard. */
async function play(page: Page): Promise<void> {
  await page.goto('/');
  await expect(page.locator('body')).toHaveAttribute('data-view', 'ready');
  await page.getByRole('button', { name: 'Play with the keyboard' }).click();
}

test('the river waits, and the fish swims only while asked', async ({ page }) => {
  await play(page);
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

test('the arrows change lanes, and stop at the banks', async ({ page }) => {
  await play(page);
  const lane = page.locator('body');
  await expect(lane).toHaveAttribute('data-lane', '0');
  await page.keyboard.press('ArrowRight');
  await expect(lane).toHaveAttribute('data-lane', '1');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowLeft');
  await expect(lane).toHaveAttribute('data-lane', '0');
  await page.keyboard.press('ArrowLeft');
  await expect(lane).toHaveAttribute('data-lane', '-1');
});

test('the rock costs a heart, and stepping aside gets past it', async ({ page }) => {
  test.slow();
  await play(page);
  const body = page.locator('body');
  await expect(page.getByRole('img', { name: '3 of 3 hearts' })).toBeVisible();
  // Straight into the first rock…
  await page.keyboard.down('Space');
  await expect(page.getByRole('img', { name: '2 of 3 hearts' })).toBeVisible({ timeout: 40_000 });
  // …then around it.
  await page.keyboard.press('ArrowRight');
  await expect(body).toHaveAttribute('data-passed', '1', { timeout: 40_000 });
  await expect(body).toHaveAttribute('data-hearts', '2');
});

/** Swims on, pressing up now and then, until the log is behind. A press in the air does nothing. */
async function jumpTheLog(page: Page, passed: string): Promise<void> {
  const body = page.locator('body');
  await expect(body).toHaveAttribute('data-obstacle', 'log', { timeout: 60_000 });
  await expect(page.getByText('Jump over it!')).toBeVisible({ timeout: 60_000 });
  await expect(async () => {
    await page.keyboard.press('ArrowUp');
    await expect(body).toHaveAttribute('data-passed', passed, { timeout: 100 });
  }).toPass({ timeout: 60_000, intervals: [100] });
}

test('the bobcat and the bear come after logs and rocks, and a free lane gets past them', async ({
  page,
}) => {
  test.slow();
  await play(page);
  const body = page.locator('body');
  // Around the first rock on the right, so the bobcat comes from the right bank.
  await page.keyboard.press('ArrowRight');
  await page.keyboard.down('Space');
  await jumpTheLog(page, '2');
  await expect(body).toHaveAttribute('data-obstacle', 'bobcat', { timeout: 60_000 });
  await page.keyboard.press('ArrowLeft');
  // It only reaches the side lane, but now there's a rock in the middle one.
  await expect(body).toHaveAttribute('data-passed', '3', { timeout: 60_000 });
  await page.keyboard.press('ArrowRight');
  await jumpTheLog(page, '5');
  await expect(body).toHaveAttribute('data-obstacle', 'bear', { timeout: 60_000 });
  // The bear reaches two lanes: all the way over.
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowLeft');
  await expect(body).toHaveAttribute('data-passed', '6', { timeout: 60_000 });
  await expect(body).toHaveAttribute('data-hearts', '3');
});

test('Shift with Space goes bananas, and letting go calms the fish down', async ({ page }) => {
  await play(page);
  const body = page.locator('body');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.down('Shift');
  await page.keyboard.down('Space');
  await expect(body).toHaveAttribute('data-wild', '1.00', { timeout: 20_000 });
  await page.keyboard.up('Shift');
  await expect(body).toHaveAttribute('data-wild', '0.00', { timeout: 20_000 });
});

test('up jumps, and it is only a hop when there is no log', async ({ page }) => {
  await play(page);
  const body = page.locator('body');
  await page.keyboard.press('ArrowUp');
  await expect(body).toHaveAttribute('data-air', 'true');
  await expect(body).toHaveAttribute('data-air', 'false');
  expect(await distance(page)).toBe(0);
});
