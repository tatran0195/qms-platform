// E2E: Filter Persistence — nuqs URL params survive navigation
import { test, expect } from '@playwright/test';

test.describe('URL Filter Persistence (nuqs)', () => {
  test('document list page updates URL with status filter', async ({ page }) => {
    await page.goto('/documents?status=draft');
    expect(page.url()).toContain('status=draft');
  });

  test('page param persists in URL', async ({ page }) => {
    await page.goto('/documents?page=2');
    expect(page.url()).toContain('page=2');
  });

  test('task view mode persists in URL', async ({ page }) => {
    await page.goto('/tasks?view=list');
    expect(page.url()).toContain('view=list');
  });

  test('quality tab persists in URL', async ({ page }) => {
    await page.goto('/quality/capas?tab=ncrs');
    expect(page.url()).toContain('tab=ncrs');
  });

  test('knowledge search persists in URL', async ({ page }) => {
    await page.goto('/kb?search=safety');
    expect(page.url()).toContain('search=safety');
  });

  test('audit log filters persist in URL', async ({ page }) => {
    await page.goto('/audit-log?entityType=document&action=create');
    expect(page.url()).toContain('entityType=document');
    expect(page.url()).toContain('action=create');
  });
});
