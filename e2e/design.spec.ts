import type { Page } from '@playwright/test';
import { expect, openApp, test } from './helpers';
import { TEST_APP_PORT } from './ports';
import { brokenRules, weakTexts, weakTextsOnPictures } from './rules';

// `text-size-adjust` works only in a mobile browser. It does what the text setting of Android does:
// the text gets larger, and the space around it does not.
test.use({ isMobile: true, contextOptions: { reducedMotion: 'reduce' } });

const today = new Date().toISOString().slice(0, 10);
const session = {
  id: 's', date: today, timestamp: 0, totalReps: 32, highlights: [], title: 'Full Park Session', durationSec: 2400, totalSetsCompleted: 18, xpEarned: 125, focus: 'balanced' as const,
  exercises: [{ name: 'Strict pull-up', path: 'skills' as const, setsCompleted: 4, bestValue: 8, unit: 'reps' as const }],
};
const record = { id: 'p', date: today, lift: 'pullup' as const, addedKg: 32.5, reps: 5, bodyweightKg: 80, estimated1RmKg: 130 };

async function show(page: Page, { dark, large, rtl }: { dark: boolean; large: boolean; rtl: boolean }): Promise<void> {
  await page.evaluate(
    (as) => {
      const root = document.documentElement;
      root.classList.toggle('dark', as.dark);
      root.style.setProperty('text-size-adjust', as.large ? '200%' : '100%');
      root.dir = as.rtl ? 'rtl' : 'ltr';
    },
    { dark, large, rtl },
  );
  await page.evaluate(() => document.fonts.ready);
}

async function check(page: Page, large: boolean): Promise<void> {
  await expect.poll(() => brokenRules(page, large ? 2 : 1)).toEqual([]);
  await expect.poll(() => weakTexts(page)).toEqual([]);
  expect(await weakTextsOnPictures(page)).toEqual([]);
}

for (const dark of [false, true]) {
  for (const large of [false, true]) {
    for (const rtl of [false, true]) {
      const as = { dark, large, rtl };
      const name = `${dark ? 'dark' : 'light'}, ${large ? '200' : '100'} %, ${rtl ? 'right to left' : 'left to right'}`;

      test(`Today: ${name}`, async ({ page }) => {
        await openApp(page, { weightedPrs: [record], profile: { level: 12, xp: 20_000 } });
        await show(page, as);
        await page.getByRole('button', { name: /Weighted Parallel Dip/ }).click();
        await check(page, large);
      });

      test(`Today after a workout: ${name}`, async ({ page }) => {
        await openApp(page, { sessions: [session], profile: { focus: 'weighted', maxDips: 0 } });
        await show(page, as);
        await check(page, large);
      });

      test(`component page: ${name}`, async ({ page }) => {
        await page.goto(`http://localhost:${TEST_APP_PORT}/#components`);
        await expect(page.getByRole('heading', { name: 'Components' })).toBeVisible();
        await show(page, as);
        await check(page, large);
        await page.getByRole('button', { name: 'Show a toast' }).click();
        await expect(page.getByText('Step mastered')).toBeVisible();
        expect(await brokenRules(page, large ? 2 : 1)).toEqual([]);
        await expect(page.getByText('Step mastered')).toHaveCount(0);
        await page.getByRole('button', { name: 'Open the sheet' }).click();
        await expect(page.getByRole('dialog')).toBeVisible();
        const inSheet = await page.getByRole('dialog').evaluate((dialog) =>
          [...dialog.querySelectorAll('button, input, h2, p')].filter((element) => {
            const [box, frame] = [element.getBoundingClientRect(), dialog.getBoundingClientRect()];
            return box.left < frame.left || box.right > frame.right;
          }).length,
        );
        expect(inSheet).toBe(0);
      });
    }
  }
}

test('Start workout is visible without scrolling', async ({ page }) => {
  await openApp(page, { profile: { focus: 'weighted' } });
  const start = (await page.getByRole('button', { name: 'Start workout' }).boundingBox())!;
  const tabs = (await page.getByRole('navigation').boundingBox())!;
  expect(start.y + start.height).toBeLessThan(tabs.y);
  expect(start.height).toBeGreaterThanOrEqual(56);
});

test('a failed save leaves room for the screen, also with large text', async ({ page }) => {
  await page.addInitScript(() => void (Storage.prototype.setItem = () => { throw new DOMException('full', 'QuotaExceededError'); }));
  await page.goto('/');
  await page.keyboard.press('Escape');
  await show(page, { dark: false, large: true, rtl: false });
  await page.getByRole('button', { name: 'Switch to night park mode' }).click();
  await expect(page.getByRole('alert')).toBeInViewport();
  expect((await page.getByRole('banner').boundingBox())!.height).toBeLessThan(740 * 0.65);
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByText('Still not saved')).toBeInViewport();
});

test('the switches of the component page', async ({ page }) => {
  await page.goto(`http://localhost:${TEST_APP_PORT}/#components`);
  for (const name of ['Dark', '200 %', 'Right to left']) await page.getByRole('button', { name }).click();
  const html = page.locator('html');
  await expect(html).toHaveClass(/dark/);
  await expect(html).toHaveAttribute('dir', 'rtl');
  await expect(html).toHaveCSS('font-size', '32px');
  await expect.poll(() => brokenRules(page, 2)).toEqual([]);
});

test('the sheet: back closes it, the focus stays inside, and the keyboard hides nothing', async ({ page }) => {
  await page.goto(`http://localhost:${TEST_APP_PORT}/#components`);
  await page.getByRole('button', { name: 'Open the sheet' }).click();
  const sheet = page.getByRole('dialog');
  for (let i = 0; i < 12; i++) {
    await page.keyboard.press('Tab');
    expect(await page.evaluate(() => document.activeElement === document.body || document.activeElement!.closest('dialog') !== null)).toBe(true);
  }
  const field = sheet.getByLabel('Bodyweight (kg)');
  await field.click();
  // The keyboard makes the page this much smaller.
  await page.setViewportSize({ width: 360, height: 400 });
  await expect(field).toBeInViewport({ ratio: 1 });
  await expect(field).toBeFocused();
  await expect(sheet.getByRole('button', { name: 'Save' })).toBeInViewport({ ratio: 1 });
  await page.keyboard.press('Escape');
  await expect(sheet).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Components' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Open the sheet' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('heading', { name: 'Ready to train' })).toBeVisible();
});

test('the Arabic font is read only when Arabic is shown', async ({ page }) => {
  const fonts: string[] = [];
  page.on('request', (request) => request.url().includes('cairo') && fonts.push(request.url()));
  await openApp(page);
  await page.evaluate(() => document.fonts.ready);
  await page.waitForLoadState('networkidle');
  expect(fonts).toEqual([]);
  await page.goto(`http://localhost:${TEST_APP_PORT}/#components`);
  await expect.poll(() => fonts.filter((url) => url.includes('cairo-arabic')).length).toBe(1);
});
