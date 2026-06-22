# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: auth.spec.ts >> Login Page >> renders login form with correct heading
- Location: e2e/auth.spec.ts:9:3

# Error details

```
Error: expect(locator).toContainText(expected) failed

Locator: getByRole('heading', { level: 2 })
Expected substring: "Sign In"
Received string:    "Unexpected Application Error!"
Timeout: 5000ms

Call log:
  - Expect "toContainText" with timeout 5000ms
  - waiting for getByRole('heading', { level: 2 })
    13 × locator resolved to <h2>Unexpected Application Error!</h2>
       - unexpected value "Unexpected Application Error!"

```

```yaml
- heading "Unexpected Application Error!" [level=2]
```

# Test source

```ts
  1  | // E2E: Login page — renders correctly, i18n works, form validation, error display
  2  | import { test, expect } from '@playwright/test';
  3  | 
  4  | test.describe('Login Page', () => {
  5  |   test.beforeEach(async ({ page }) => {
  6  |     await page.goto('/auth');
  7  |   });
  8  | 
  9  |   test('renders login form with correct heading', async ({ page }) => {
> 10 |     await expect(page.getByRole('heading', { level: 2 })).toContainText('Sign In');
     |                                                           ^ Error: expect(locator).toContainText(expected) failed
  11 |   });
  12 | 
  13 |   test('shows QMS Platform branding', async ({ page }) => {
  14 |     await expect(page.getByText('QMS Platform')).toBeVisible();
  15 |   });
  16 | 
  17 |   test('has email and password inputs', async ({ page }) => {
  18 |     await expect(page.getByLabel('Email')).toBeVisible();
  19 |     await expect(page.getByLabel('Password')).toBeVisible();
  20 |   });
  21 | 
  22 |   test('has language switcher', async ({ page }) => {
  23 |     // The LanguageSwitcher renders a Mantine Select with locale options
  24 |     await expect(page.getByRole('combobox')).toBeVisible();
  25 |   });
  26 | 
  27 |   test('switching language changes UI text', async ({ page }) => {
  28 |     // Verify English text first
  29 |     await expect(page.getByRole('heading', { level: 2 })).toContainText('Sign In');
  30 | 
  31 |     // Switch to Vietnamese
  32 |     const switcher = page.getByRole('combobox');
  33 |     await switcher.click();
  34 |     await page.getByText('Tiếng Việt').click();
  35 | 
  36 |     // Wait for i18next to re-render
  37 |     await expect(page.getByRole('heading', { level: 2 })).toContainText('Đăng nhập');
  38 |   });
  39 | 
  40 |   test('form validation shows error on empty submit', async ({ page }) => {
  41 |     await page.getByRole('button', { name: 'Sign In' }).click();
  42 | 
  43 |     // Mantine shows validation messages
  44 |     await expect(page.getByText('Email is required')).toBeVisible();
  45 |   });
  46 | 
  47 |   test('form validation shows error for invalid email', async ({ page }) => {
  48 |     await page.getByLabel('Email').fill('not-an-email');
  49 |     await page.getByLabel('Password').fill('somepassword');
  50 |     await page.getByRole('button', { name: 'Sign In' }).click();
  51 | 
  52 |     await expect(page.getByText('Invalid email')).toBeVisible();
  53 |   });
  54 | 
  55 |   test('form validation shows error for short password', async ({ page }) => {
  56 |     await page.getByLabel('Email').fill('test@example.com');
  57 |     await page.getByLabel('Password').fill('short');
  58 |     await page.getByRole('button', { name: 'Sign In' }).click();
  59 | 
  60 |     await expect(page.getByText('Min 8 characters')).toBeVisible();
  61 |   });
  62 | });
  63 | 
```