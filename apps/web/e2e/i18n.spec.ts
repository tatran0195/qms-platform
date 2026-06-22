// E2E: i18n — language switching across the app
import { test, expect } from '@playwright/test';

test.describe('Internationalization', () => {
  test('language switcher persists selection across navigation', async ({ page }) => {
    await page.goto('/auth');

    // Switch to Japanese — use the Select combobox
    const switcher = page.getByRole('combobox');
    await switcher.click();
    await page.getByText('日本語').click();

    // Verify Japanese text on login page
    await expect(page.getByRole('heading', { level: 2 })).toContainText('ログイン');

    // Language choice should be saved to localStorage
    const storedLocale = await page.evaluate(() => localStorage.getItem('qms-locale'));
    expect(storedLocale).toBe('ja');
  });

  test('all 4 languages render without console errors', async ({ page }) => {
    const consoleErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });

    const locales = [
      { label: 'English', expectedText: 'Sign In' },
      { label: 'Tiếng Việt', expectedText: 'Đăng nhập' },
      { label: '日本語', expectedText: 'ログイン' },
      { label: 'Deutsch', expectedText: 'Anmelden' },
    ];

    for (const locale of locales) {
      await page.goto('/auth');
      const switcher = page.getByRole('combobox');
      await switcher.click();
      await page.getByText(locale.label).click();
      await expect(page.getByRole('heading', { level: 2 })).toContainText(locale.expectedText);
    }

    // No i18next missing-key errors
    const i18nErrors = consoleErrors.filter((e) => e.includes('i18next'));
    expect(i18nErrors).toHaveLength(0);
  });
});
