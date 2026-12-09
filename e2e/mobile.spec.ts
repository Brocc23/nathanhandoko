import path from 'node:path';
import { test, expect, type Page } from '@playwright/test';

const SCREENSHOT_DIR = process.env.MOBILE_SCREENSHOT_DIR || '';

async function maybeScreenshot(page: Page, filename: string) {
  if (!SCREENSHOT_DIR) return;
  await page.screenshot({
    path: path.join(SCREENSHOT_DIR, filename),
    fullPage: false,
  });
}

async function setupApiMocks(page: Page, initialAuth = false) {
  let isAuthenticated = initialAuth;
  await page.route('**/api/v1/**', async (route) => {
    const url = route.request().url();
    const method = route.request().method();

    const mockUser = {
      id: 'user-1',
      email: 'mobile@example.com',
      displayName: 'Mobile Tester',
      role: 'Member',
      bio: 'Mobile E2E tester',
      language: 'en',
      theme: 'light',
      reducedMotion: false,
      compactMode: false,
      backupFrequency: 'manual',
      defaultRegion: 'Asia',
      createdAt: '2026-11-01T00:00:00Z',
    };

    const pathname = new URL(url).pathname;

    if (pathname === '/api/v1/auth/register' || pathname === '/api/v1/auth/login') {
      isAuthenticated = true;
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          accessToken: 'mock-access-token',
          user: mockUser,
        }),
      });
    }

    if (pathname === '/api/v1/auth/me') {
      if (!isAuthenticated) {
        return route.fulfill({
          status: 401,
          contentType: 'application/json',
          body: JSON.stringify({ error: 'unauthorized' }),
        });
      }
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(mockUser),
      });
    }

    if (pathname === '/api/v1/profiles') {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify([
          {
            id: 'prof-1',
            userId: 'user-1',
            gameKey: 'wuwa',
            serverRegion: 'Asia',
            uidLabel: '600123456',
            isActive: true,
            createdAt: '2026-11-01T00:00:00Z',
          },
        ]),
      });
    }

    if (pathname === '/api/v1/banners/stream') {
      return route.fulfill({
        status: 200,
        headers: {
          'Content-Type': 'text/event-stream',
          'Cache-Control': 'no-cache',
        },
        body: 'event: heartbeat\ndata: {"serverTime":"2026-12-01T06:00:00Z"}\n\n',
      });
    }

    if (pathname === '/api/v1/banners') {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify([
          {
            id: 'banner-1',
            gameKey: 'wuwa',
            bannerType: 'featured_character',
            title: 'Thaw of Eons',
            featuredUnit: 'Jinhsi',
            status: 'active',
            startsAt: '2026-11-01T00:00:00Z',
            endsAt: '2026-12-15T00:00:00Z',
          },
          {
            id: 'banner-2',
            gameKey: 'wuwa',
            bannerType: 'featured_weapon',
            title: 'Absolute Pulsation: Jinhsi',
            featuredUnit: 'Ages of Harvest',
            status: 'active',
            startsAt: '2026-11-01T00:00:00Z',
            endsAt: '2026-12-15T00:00:00Z',
          },
        ]),
      });
    }

    if (url.includes('/pulls')) {
      if (method === 'POST') {
        return route.fulfill({
          status: 201,
          contentType: 'application/json',
          body: JSON.stringify({
            id: 'pull-new',
            gameProfileId: 'prof-1',
            bannerType: 'featured_character',
            itemName: 'Jinhsi',
            rarity: 5,
            isFeatured: true,
            pityAtPull: 45,
            source: 'manual',
            pulledAt: '2026-11-26T00:00:00Z',
          }),
        });
      }
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          items: [
            {
              id: 'pull-1',
              gameProfileId: 'prof-1',
              bannerType: 'featured_character',
              itemName: 'Jinhsi',
              rarity: 5,
              isFeatured: true,
              pityAtPull: 45,
              source: 'manual',
              pulledAt: '2026-11-25T12:00:00Z',
            },
            {
              id: 'pull-2',
              gameProfileId: 'prof-1',
              bannerType: 'featured_character',
              itemName: 'Sanhua',
              rarity: 4,
              isFeatured: true,
              pityAtPull: 10,
              source: 'manual',
              pulledAt: '2026-11-25T11:55:00Z',
            },
          ],
        }),
      });
    }

    if (url.includes('/pity')) {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify([
          {
            id: 'pity-1',
            gameProfileId: 'prof-1',
            bannerType: 'featured_character',
            currentPity: 45,
            hardPity: 80,
            softPityStart: 65,
            guaranteedNext: false,
            updatedAt: '2026-11-26T00:00:00Z',
          },
        ]),
      });
    }

    if (url.includes('/ledger')) {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          id: 'led-1',
          gameProfileId: 'prof-1',
          premiumCurrency: 6720,
          pullTickets: 10,
          exchangeCurrency: 120,
          eventBonus: 1600,
          dailyIncome: 150,
          monthlyPassDays: 15,
          updatedAt: '2026-11-26T00:00:00Z',
        }),
      });
    }

    if (url.includes('/forecast')) {
      if (method === 'POST') {
        return route.fulfill({
          status: 201,
          contentType: 'application/json',
          body: JSON.stringify({
            id: 'fp-1',
            gameProfileId: 'prof-1',
            bannerId: 'banner-1',
            weaponBannerId: 'banner-2',
            targetCopies: 2,
            targetWeaponCopies: 1,
            ownedCharCopies: 0,
            ownedWeaponCopies: 0,
            plannedPulls: 13,
            projectedCurrency: 10400,
            expectedPulls: 165,
            worstCasePulls: 315,
            verdict: 'shortfall',
            updatedAt: '2026-11-26T00:00:00Z',
          }),
        });
      }
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify([
          {
            id: 'fp-1',
            gameProfileId: 'prof-1',
            bannerId: 'banner-1',
            weaponBannerId: 'banner-2',
            targetCopies: 1,
            targetWeaponCopies: 0,
            ownedCharCopies: 0,
            ownedWeaponCopies: 0,
            plannedPulls: 13,
            projectedCurrency: 10400,
            expectedPulls: 42,
            worstCasePulls: 115,
            verdict: 'shortfall',
            updatedAt: '2026-11-26T00:00:00Z',
          },
        ]),
      });
    }

    if (url.includes('/summary')) {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          totalPulls: 45,
          fiveStarCount: 2,
          avgFiveStarPity: 41.5,
          fiftyFiftyWinRate: 100,
        }),
      });
    }

    if (url.includes('/notifications')) {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify([
          {
            id: 'notif-1',
            userId: 'user-1',
            category: 'pity',
            gameKey: 'wuwa',
            title: 'Soft Pity Approaching',
            message: 'Featured Character banner is at 45/80 pity.',
            isRead: false,
            createdAt: '2026-11-26T00:00:00Z',
          },
        ]),
      });
    }

    if (url.includes('/sync-logs')) {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          items: [
            {
              id: 'sync-1',
              userId: 'user-1',
              gameProfileId: 'prof-1',
              syncName: 'Client.log import',
              status: 'ok',
              payloadMeta: { imported: 12 },
              createdAt: '2026-11-26T00:00:00Z',
            },
          ],
          total: 1,
        }),
      });
    }

    return route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ ok: true }),
    });
  });
}

async function assertNoHorizontalOverflow(page: Page) {
  const overflow = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.innerWidth);
}

test.describe('TrackurGacha Mobile Web Interface', () => {
  test('1. Auto-detection: Desktop vs Mobile viewports', async ({ browser }) => {
    const desktopContext = await browser.newContext({
      viewport: { width: 1280, height: 720 },
      hasTouch: false,
    });
    const desktopPage = await desktopContext.newPage();
    await setupApiMocks(desktopPage, true);
    await desktopPage.goto('/workspace');

    await expect(desktopPage.locator('.desktop-sider')).toBeVisible();
    await expect(desktopPage.locator('.gg-mobile-bottom-nav')).not.toBeVisible();

    for (const label of [
      /Toggle theme|Switch to/i,
      /Select Language/i,
      'Notifications',
    ]) {
      await expect(
        desktopPage.getByRole('button', { name: label }).first()
      ).toBeVisible();
    }
    await desktopContext.close();

    for (const viewport of [
      { width: 390, height: 844 },
      { width: 360, height: 800 },
    ]) {
      const mobileContext = await browser.newContext({
        viewport,
        hasTouch: true,
      });
      const mobilePage = await mobileContext.newPage();
      await setupApiMocks(mobilePage, true);
      await mobilePage.goto('/workspace');

      await expect(mobilePage.locator('.desktop-sider')).toBeHidden();
      const bottomNav = mobilePage.locator('.gg-mobile-bottom-nav');
      await expect(bottomNav).toBeVisible();
      await expect(bottomNav.locator('.gg-mobile-tab')).toHaveCount(5);

      const headerBtns = mobilePage.locator('.gg-header-btn:visible');
      const count = await headerBtns.count();
      expect(count).toBeGreaterThan(0);
      for (let i = 0; i < count; i++) {
        const box = await headerBtns.nth(i).boundingBox();
        expect(box).not.toBeNull();
        expect(box!.width).toBeGreaterThanOrEqual(44);
        expect(box!.height).toBeGreaterThanOrEqual(44);
      }

      await assertNoHorizontalOverflow(mobilePage);
      await mobileContext.close();
    }
  });

  test('2. Mobile click-through across all 13 routes, states, and Light/Dark themes', async ({
    browser,
  }) => {
    test.setTimeout(120000);
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
    });
    const page = await context.newPage();
    await setupApiMocks(page, true);

    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        consoleErrors.push(msg.text());
      }
    });
    page.on('pageerror', (err) => {
      pageErrors.push(err.message);
    });

    await page.goto('/workspace');
    await expect(page).toHaveURL(/\/workspace/);
    await expect(page.getByText('Every pull, recorded. Every target, planned.')).toBeVisible({ timeout: 10000 });

    await assertNoHorizontalOverflow(page);
    await maybeScreenshot(page, 'mobile-workspace-light.png');

    const bottomNav = page.locator('.gg-mobile-bottom-nav');
    await expect(bottomNav).toBeVisible({ timeout: 10000 });
    const tabs = bottomNav.locator('.gg-mobile-tab');
    const tabCount = await tabs.count();
    expect(tabCount).toBe(5);
    for (let i = 0; i < tabCount; i++) {
      const box = await tabs.nth(i).boundingBox();
      expect(box).not.toBeNull();
      expect(box!.width).toBeGreaterThanOrEqual(44);
      expect(box!.height).toBeGreaterThanOrEqual(44);
    }

    await bottomNav.locator('a[href="/history"]').click();
    await expect(page).toHaveURL(/\/history/);
    await expect(page.getByText('Jinhsi')).toBeVisible({ timeout: 10000 });
    await assertNoHorizontalOverflow(page);
    await maybeScreenshot(page, 'mobile-history-light.png');

    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    const navBox = await bottomNav.boundingBox();
    expect(navBox).not.toBeNull();
    const clearanceOk = await page.evaluate((navHeight) => {
      const padBottom = parseFloat(getComputedStyle(document.querySelector('main') || document.body).paddingBottom || '0');
      return padBottom >= navHeight || document.documentElement.scrollHeight <= window.innerHeight;
    }, navBox!.height);
    expect(clearanceOk).toBe(true);

    await bottomNav.locator('a[href="/planner"]').click();
    await expect(page).toHaveURL(/\/planner/);
    await expect(page.getByLabel('14-day cumulative pull projection chart')).toBeVisible({ timeout: 10000 });
    await assertNoHorizontalOverflow(page);

    await bottomNav.locator('a[href="/stats"]').click();
    await expect(page).toHaveURL(/\/stats/);
    await assertNoHorizontalOverflow(page);

    await bottomNav.locator('a[href="/workspace"]').click();
    await expect(page).toHaveURL(/\/workspace/);

    const moreBtn = bottomNav.locator('button.gg-mobile-tab').last();
    await moreBtn.click();
    const drawer = page.locator('.ant-drawer').first();
    await expect(drawer.getByRole('link', { name: /Banners/i })).toBeVisible();
    await page.waitForTimeout(400);
    await maybeScreenshot(page, 'mobile-more-drawer.png');

    const langBtn = drawer.getByRole('button', {
      name: /Language|Bahasa/i,
    });
    if ((await langBtn.count()) > 0) {
      await langBtn.first().click();
      const langModal = page.locator('.ant-modal').last();
      await expect(langModal).toBeVisible();
      await langModal.getByText(/Bahasa Indonesia|\bID\b/i).first().click();
      await expect(langModal).toBeHidden();
      await moreBtn.click();
      await langBtn.first().click();
      await expect(langModal).toBeVisible();
      await langModal.getByText(/English|\bEN\b/i).first().click();
      await expect(langModal).toBeHidden();
    }
    await page.keyboard.press('Escape');
    await expect(page.locator('.ant-drawer-open')).toHaveCount(0);

    await page.getByRole('button', { name: /Notifications|Notifikasi/i }).first().click();
    const notifModal = page.locator('.ant-modal').last();
    await expect(notifModal).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(notifModal).toBeHidden();

    const themeBtn = page.getByRole('button', { name: 'Toggle theme' }).first();
    await themeBtn.click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');

    await bottomNav.locator('a[href="/planner"]').click();
    await expect(page).toHaveURL(/\/planner/);
    await page.waitForTimeout(300);
    await maybeScreenshot(page, 'mobile-planner-dark.png');

    await themeBtn.click();
    await expect(page.locator('html')).not.toHaveAttribute('data-theme', 'dark');

    const routes = [
      '/workspace',
      '/history',
      '/planner',
      '/stats',
      '/banners',
      '/import-export',
      '/sync-logs',
      '/profile',
      '/profile/edit',
      '/settings',
      '/notifications',
      '/login',
      '/register',
    ];
    for (const route of routes) {
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto(route);
      await assertNoHorizontalOverflow(page);

      await page.setViewportSize({ width: 360, height: 800 });
      await assertNoHorizontalOverflow(page);
    }

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
    await context.close();
  });

  test('3. Guest Preview Mode alert & Card headers/actions do not squish on 360px mobile', async ({
    browser,
  }) => {
    for (const viewport of [
      { width: 390, height: 844 },
      { width: 360, height: 800 },
    ]) {
      const context = await browser.newContext({ viewport, hasTouch: true });
      const page = await context.newPage();
      await setupApiMocks(page, false);

      await page.goto('/workspace');
      const previewTitle = page.getByText('Preview Mode: Sign in to track pulls and save pity');
      await expect(previewTitle).toBeVisible({ timeout: 10000 });

      const alertGeom = await page.evaluate(() => {
        const sec = document.querySelector('.ant-alert-section')?.getBoundingClientRect();
        const act = document.querySelector('.ant-alert-actions')?.getBoundingClientRect();
        return {
          secW: sec?.width ?? 0,
          secH: sec?.height ?? 0,
          actTop: act?.top ?? 0,
          secBottom: sec?.bottom ?? 0,
        };
      });
      expect(alertGeom.secW).toBeGreaterThanOrEqual(200);
      expect(alertGeom.actTop).toBeGreaterThanOrEqual(alertGeom.secBottom - 2);
      await assertNoHorizontalOverflow(page);

      await page.goto('/banners');
      await expect(page.getByText(/Live Character & Weapon Banner Tracker/i)).toBeVisible({ timeout: 10000 });
      await expect(page.getByText(/Wuthering Waves Live Banner/i)).toBeVisible({ timeout: 10000 });
      const bannerTitleW = await page.evaluate(() => {
        const el = document.querySelector('.ant-card-head-title');
        return el ? el.getBoundingClientRect().width : 0;
      });
      expect(bannerTitleW).toBeGreaterThanOrEqual(120);
      await assertNoHorizontalOverflow(page);

      await page.goto('/planner');
      await expect(page.getByRole('button', { name: 'S1R1', exact: true })).toBeVisible({ timeout: 10000 });
      await page.getByRole('button', { name: 'S2R1', exact: true }).click();
      await expect(page.getByText(/Target Copy & Weapon Planner \(S2R1\)/i)).toBeVisible();
      await assertNoHorizontalOverflow(page);

      await context.close();
    }
  });
});
