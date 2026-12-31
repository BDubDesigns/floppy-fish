import { expect, test } from '@playwright/test';

test.describe('with a camera', () => {
  // Chrome's pretend camera: a test pattern with nobody in it.
  test.use({ permissions: ['camera'] });

  test('loads the pose model from our own site and looks for her', async ({ page, baseURL }) => {
    test.slow();
    const elsewhere: string[] = [];
    const missing: string[] = [];
    page.on('request', (request) => {
      const url = request.url();
      if (/^https?:/.test(url) && !url.startsWith(String(baseURL))) elsewhere.push(url);
    });
    page.on('response', (response) => {
      if (response.status() >= 400) missing.push(response.url());
    });
    await page.goto('/');
    await page.getByRole('button', { name: 'Turn the camera on' }).click();
    // Only a loaded model that has looked at real pictures gets past "loading".
    await expect(page.locator('body')).toHaveAttribute('data-player', 'looking', {
      timeout: 60_000,
    });
    await expect(page.getByRole('status')).toContainText("I can't see all of you");
    // The box for what the camera sees is up, and V puts it away.
    const box = page.getByRole('img', { name: 'What the camera sees' });
    await expect(box).toBeVisible();
    await page.keyboard.press('KeyV');
    await expect(box).toBeHidden();
    // Nobody there: the fish waits.
    await expect(page.locator('body')).toHaveAttribute('data-distance', '0.00');
    expect(missing).toEqual([]);
    expect(elsewhere).toEqual([]);
  });
});

test('says so when there is no camera to use, and the keyboard still works', async ({ page }) => {
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = () =>
      Promise.reject(new DOMException('blocked', 'NotAllowedError'));
  });
  await page.goto('/');
  await page.getByRole('button', { name: 'Turn the camera on' }).click();
  await expect(page.getByRole('alert')).toContainText('The camera is blocked');
  await page.getByRole('button', { name: 'Play with the keyboard' }).click();
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('body')).toHaveAttribute('data-lane', '1');
});
