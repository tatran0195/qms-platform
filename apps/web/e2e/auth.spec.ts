// E2E: Login page — renders correctly, form validation, error display
import { test, expect } from '@playwright/test';

test.describe('Login Page', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/auth');
  });

  test('renders login form with correct heading', async ({ page }) => {
    await expect(page.getByRole('heading', { level: 2 })).toContainText('Sign In');
  });

  test('has email and password inputs', async ({ page }) => {
    // Mantine TextInput renders as a textbox with the label as accessible name
    await expect(page.getByRole('textbox', { name: 'Email' })).toBeVisible();
    // PasswordInput inner input is a textbox; use placeholder to disambiguate from toggle button
    await expect(page.getByPlaceholder('Your password')).toBeVisible();
  });

  test('form validation shows error on empty submit', async ({ page }) => {
    await page.getByRole('button', { name: 'Sign In' }).click();
    // LoginPage uses custom validation that displays error in an Alert
    await expect(page.getByText('Email is required')).toBeVisible();
  });

  test('form validation shows error for invalid email', async ({ page }) => {
    await page.getByRole('textbox', { name: 'Email' }).fill('not-an-email');
    await page.getByPlaceholder('Your password').fill('somepassword');
    await page.getByRole('button', { name: 'Sign In' }).click();

    await expect(page.getByText('Invalid email')).toBeVisible();
  });

  test('form validation shows error for short password', async ({ page }) => {
    await page.getByRole('textbox', { name: 'Email' }).fill('test@example.com');
    await page.getByPlaceholder('Your password').fill('short');
    await page.getByRole('button', { name: 'Sign In' }).click();

    await expect(page.getByText('Min 8 characters')).toBeVisible();
  });
});
