// E2E: Navigation — app layout, sidebar, route transitions
import { test, expect } from '@playwright/test';

// Helper to bypass auth (sets a mock cookie so authMiddleware passes)
// In a real setup, this would use a seeded test user
async function bypassAuth(page: import('@playwright/test').Page) {
  // Add a cookie that the auth middleware will accept
  // This requires the API server to be running with seeded data
  // For now, we test that unauthenticated users are redirected to login
}

test.describe('Unauthenticated Navigation', () => {
  test('redirects to login page for protected routes', async ({ page }) => {
    await page.goto('/');
    // Should redirect to /auth since no valid token
    await page.waitForURL('**/auth**');
    expect(page.url()).toContain('/auth');
  });
});

test.describe('App Layout (authenticated)', () => {
  test.skip('renders sidebar navigation items', async ({ page }) => {
    // This test requires a running API with seeded user
    // Will be enabled when integration test infrastructure is ready
    await page.goto('/');
    await expect(page.getByText('Documents')).toBeVisible();
    await expect(page.getByText('Projects')).toBeVisible();
    await expect(page.getByText('Tasks')).toBeVisible();
  });
});
