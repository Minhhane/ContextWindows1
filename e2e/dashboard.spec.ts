import { expect, test } from '@playwright/test';

test.describe('Personal Dashboard — Liquid Glass E2E', () => {
  test('renders 3-column dashboard cleanly without console/page errors', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'Personal Dashboard' })).toBeVisible();
    await expect(page.getByTestId('dashboard-grid')).toBeVisible();
    await expect(page.getByTestId('widget-clock')).toBeVisible();
    await expect(page.getByTestId('widget-weather')).toBeVisible();
    await expect(page.getByTestId('widget-pomodoro')).toBeVisible();
    await expect(page.getByTestId('widget-ai-usage')).toBeVisible();
    await expect(page.getByTestId('widget-computer')).toBeVisible();
    await expect(page.getByTestId('widget-vps')).toBeVisible();
    expect(errors).toEqual([]);
  });

  test('Customize drawer: live preview, Escape rollback, presets, Save persistence & Reset', async ({
    page,
  }) => {
    await page.goto('/');

    // Live preview toggle Weather off -> Escape cancels and restores Weather
    await page.getByTestId('customize-button').click();
    await expect(page.getByTestId('customize-drawer')).toBeVisible();
    await page.getByTestId('toggle-widget-weather').click();
    await expect(page.getByTestId('widget-weather')).toHaveCount(0);
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('customize-drawer')).toHaveCount(0);
    await expect(page.getByTestId('widget-weather')).toBeVisible();

    // Minimal preset -> Save persists across full reload
    await page.getByTestId('customize-button').click();
    await page.getByTestId('preset-minimal').click();
    await expect(page.getByTestId('widget-weather')).toHaveCount(0);
    await expect(page.getByTestId('widget-computer')).toHaveCount(0);
    await expect(page.getByTestId('widget-vps')).toHaveCount(0);
    await page.getByTestId('save-customize-button').click();
    await expect(page.getByTestId('customize-drawer')).toHaveCount(0);

    await page.reload();
    await expect(page.getByTestId('widget-clock')).toBeVisible();
    await expect(page.getByTestId('widget-weather')).toHaveCount(0);
    await expect(page.getByTestId('widget-computer')).toHaveCount(0);
    await expect(page.getByTestId('widget-vps')).toHaveCount(0);

    // Reset to Reference -> Save restores all 6 widgets across reload
    await page.getByTestId('customize-button').click();
    await page.getByTestId('reset-default-button').click();
    await page.getByTestId('save-customize-button').click();

    await page.reload();
    await expect(page.getByTestId('widget-weather')).toBeVisible();
    await expect(page.getByTestId('widget-computer')).toBeVisible();
    await expect(page.getByTestId('widget-vps')).toBeVisible();
  });

  test('switches themes dark -> light -> system and persists across reload', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');

    await page.getByRole('button', { name: /Switch theme/i }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');

    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');

    // Switch to system and back to dark
    await page.getByRole('button', { name: /Switch theme/i }).click();
    await page.getByRole('button', { name: /Switch theme/i }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  });

  test('fits single screen at 1366x768 and has zero horizontal overflow at 390px', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1366, height: 768 });
    await page.goto('/');
    const demoBtn = page.getByRole('button', { name: /^demo$/i });
    if ((await demoBtn.count()) > 0) await demoBtn.click();
    await page.waitForTimeout(300);

    const desktopMetrics = await page.evaluate(() => ({
      scrollH: document.documentElement.scrollHeight,
      scrollW: document.documentElement.scrollWidth,
    }));
    expect(desktopMetrics.scrollH).toBeLessThanOrEqual(768);
    expect(desktopMetrics.scrollW).toBeLessThanOrEqual(1366);

    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(250);
    const mobileMetrics = await page.evaluate(() => ({
      scrollW: document.documentElement.scrollWidth,
    }));
    expect(mobileMetrics.scrollW).toBeLessThanOrEqual(390);
  });

  test('security: config hides tokens and rejects unauthenticated PUT', async ({ request }) => {
    const cfgRes = await request.get('/api/config');
    expect(cfgRes.ok()).toBe(true);
    const raw = await cfgRes.text();
    expect(raw).not.toContain('"token"');

    const unauthPut = await request.put('/api/config', {
      data: await cfgRes.json(),
    });
    expect(unauthPut.status()).toBe(401);
  });
});
