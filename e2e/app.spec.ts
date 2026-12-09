import { test, expect, type Page } from '@playwright/test';

async function registerAndLogin(page: Page) {
  const id = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  await page.goto('/register');
  await page.getByLabel('Display Name').fill(`E2E User ${id}`);
  await page.getByLabel('Email').fill(`e2e_${id}@example.com`);
  await page.getByLabel('Password', { exact: true }).fill('Password123!');
  await page.getByLabel('Confirm Password', { exact: true }).fill('Password123!');
  await page.getByRole('button', { name: 'Next: Choose Games' }).click();
  await expect(page.getByText(/which games do you want to track/i)).toBeVisible({ timeout: 5000 });
  await page.locator('button[aria-pressed]').filter({ hasText: /honkai: star rail/i }).click();
  await page.locator('button[aria-pressed]').filter({ hasText: /wuthering waves/i }).click();
  await page.getByRole('button', { name: /create account/i }).first().click();
  await expect(page).toHaveURL(/\/workspace/, { timeout: 10000 });
}

test.describe('TrackurGacha E2E Suite', () => {
  test('1. Auth flow: register, persist session across reload, and logout', async ({ page }) => {
    await registerAndLogin(page);
    await page.reload();
    await expect(page).toHaveURL(/\/workspace/);

    await page.getByRole('button', { name: /logout|sign out/i }).click();
    await page.locator('.ant-modal-footer button.ant-btn-primary').click();
    await expect(page).toHaveURL(/\/login/, { timeout: 10000 });
  });

  test('2. Workspace & Pity Tracking: guest preview, manual pull on /history, search', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('body')).toBeVisible();

    await registerAndLogin(page);
    await expect(page).toHaveURL(/\/workspace/);

    await page.goto('/history');
    await expect(page).toHaveURL(/\/history/);

    await page.getByRole('button', { name: /add manual pull/i }).first().click();
    await page.getByLabel('Item Name').fill('Jinhsi E2E');
    await page.locator('.ant-modal-footer button.ant-btn-primary').click();
    await expect(page.getByText('Jinhsi E2E')).toBeVisible({ timeout: 5000 });

    await page.getByPlaceholder('Search item...').fill('Jinhsi E2E');
    await expect(page.getByText('Jinhsi E2E')).toBeVisible();
  });

  test('3. Pull Planner & Currency Ledger (/planner): update income and verify 14-day chart', async ({ page }) => {
    await registerAndLogin(page);
    await page.goto('/planner');
    await expect(page).toHaveURL(/\/planner/);

    await page.getByLabel('Event Bonus').fill('1600');
    await page.getByLabel('Daily Income').fill('150');
    await page.locator('button[type="submit"]').click();

    await expect(page.getByLabel('14-day cumulative pull projection chart')).toBeVisible();
  });

  test('4. Import/Export, Notifications, and Sync Logs', async ({ page }) => {
    await registerAndLogin(page);

    await page.goto('/import-export');
    await expect(page).toHaveURL(/\/import-export/);
    await expect(page.getByText('Drop Client.log', { exact: true })).toBeVisible();
    await expect(page.getByPlaceholder('Paste JSON array or CSV lines...')).toBeVisible();
    await page.locator('input[type="file"]').setInputFiles({
      name: 'pulls.json',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify([{ bannerType: 'featured_character', itemName: 'DropTestUnit', rarity: 5, isFeatured: true, pityAtPull: 45 }])),
    });
    await expect(page.getByText(/Synced 1 pull\(s\)/i)).toBeVisible({ timeout: 5000 });

    await page.goto('/notifications');
    await expect(page).toHaveURL(/\/notifications/);
    await expect(page.locator('body')).toContainText(/notification/i);

    await page.goto('/sync-logs');
    await expect(page).toHaveURL(/\/sync-logs/);
    await expect(page.locator('body')).toContainText(/sync/i);
  });

  test('5. RBAC & Profile: /banners, /profile, /profile/edit, and /settings', async ({ page }) => {
    await registerAndLogin(page);

    await page.goto('/banners');
    await expect(page).toHaveURL(/\/banners/);
    await expect(page.locator('body')).toContainText(/banner/i);

    await page.goto('/profile');
    await expect(page).toHaveURL(/\/profile/);
    await expect(page.getByText('Account Details')).toBeVisible();
    await expect(page.getByText('Linked Game Accounts')).toBeVisible();
    await page.getByRole('button', { name: 'Edit Profile' }).click();
    await expect(page).toHaveURL(/\/profile\/edit/);
    await expect(page.getByText('Profile Information')).toBeVisible();
    await expect(page.getByText('Preferences & Security')).toBeVisible();

    await page.getByLabel('Bio').fill('Updated E2E bio');
    await page.locator('button[type="submit"]').first().click();

    await page.goto('/settings');
    await expect(page).toHaveURL(/\/settings/);
    await expect(page.getByText('Language & Appearance')).toBeVisible();
    await expect(page.getByText('Backup & Server Region')).toBeVisible();
    await expect(page.getByRole('combobox', { name: 'Language' })).toBeVisible();
    await expect(page.getByRole('combobox', { name: 'Theme' })).toBeVisible();
  });

  test('6. Weapon Banner Filter & Multi-Copy Eidolon/Signature Planner (E0 vs E1S1 vs E2S1)', async ({ page }) => {
    await registerAndLogin(page);

    // Verify weapon banners can be filtered on /banners
    await page.goto('/banners');
    await expect(page).toHaveURL(/\/banners/);
    const categoryCombo = page.getByRole('combobox', { name: 'Banner Category' });
    await expect(categoryCombo).toBeVisible({ timeout: 10000 });
    await categoryCombo.click();
    await page.getByTitle(/Featured Weapon/i).click();
    await expect(page.locator('body')).toContainText(/Featured Weapon|Petal of Dreamsoil/i);

    // Switch profile or test WuWa multi-copy presets & compare E0 vs E1S1 vs E2S1 math on /planner
    await page.goto('/planner');
    await expect(page).toHaveURL(/\/planner/);

    const s0Worst = await page.getByText(/Worst-Case \(S0\)/i).locator('..').locator('.kpi-card-value').textContent();
    await page.getByRole('button', { name: 'S1R1', exact: true }).click();
    await expect(page.getByText(/Target Copy & Weapon Planner \(S1R1\)/i)).toBeVisible();
    const s1r1Worst = await page.getByText(/Worst-Case \(S1R1\)/i).locator('..').locator('.kpi-card-value').textContent();

    await page.getByRole('button', { name: 'S2R1', exact: true }).click();
    await expect(page.getByText(/Target Copy & Weapon Planner \(S2R1\)/i)).toBeVisible();
    const s2r1Worst = await page.getByText(/Worst-Case \(S2R1\)/i).locator('..').locator('.kpi-card-value').textContent();

    expect(Number(s1r1Worst)).toBeGreaterThan(Number(s0Worst));
    expect(Number(s2r1Worst)).toBeGreaterThan(Number(s1r1Worst));
  });
});
