import type { Page } from '@playwright/test';
import { FakePhone } from '../src/test/fakePhone';
import { connect } from './phone';
import { createInitialState } from '../src/data/calilevelData';
import { localDate } from '../src/utils/date';
import { contentOf } from './content';
import { canFillStorage, choose, closeLevelForm, expect, fillStorage, levelForm, openApp, openProfile, pathButton, savedState, tabButton, test, nothingHurts, skipExercise, itHurts } from './helpers';
import { TEST_APP_PORT } from './ports';
import { brokenRules, unmarkedTexts, weakTexts, weakTextsOnPictures } from './rules';
import { STORAGE_KEY } from '../src/utils/storageKeys';
import { USERS } from './users';

// `text-size-adjust` works only in a mobile browser. It does what the text setting of Android does:
// the text gets larger, and the space around it does not.
test.use({ isMobile: true, contextOptions: { reducedMotion: 'reduce' } });

const today = localDate(new Date());
const session = {
  id: 's', date: today, timestamp: 0, totalReps: 32, highlights: [], title: 'Full Park Session', durationSec: 2400, totalSetsCompleted: 18, xpEarned: 125, focus: 'balanced' as const,
  exercises: [{ name: 'Strict pull-up', path: 'skills' as const, setsCompleted: 4, bestValue: 8, unit: 'reps' as const }],
};
const record = { id: 'p', date: today, lift: 'pullup' as const, addedKg: 32.5, reps: 5, bodyweightKg: 80, estimated1RmKg: 130 };

async function show(page: Page, { dark, large, rtl }: { dark: boolean; large: boolean; rtl?: boolean }): Promise<void> {
  await page.evaluate(
    (as) => {
      const root = document.documentElement;
      root.classList.toggle('dark', as.dark);
      root.style.setProperty('text-size-adjust', as.large ? '200%' : '100%');
      if (as.rtl !== undefined) root.dir = as.rtl ? 'rtl' : 'ltr';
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

/** In the test language, every text of the app has its marks. */
async function checkWords(page: Page): Promise<void> {
  const content = contentOf((await savedState(page))!);
  // The labels of Paths that belong to a workout, and are saved with it.
  expect(await unmarkedTexts(page, [...content, 'Strength', 'Volume', 'Peak'])).toEqual([]);
}

for (const dark of [false, true]) {
  for (const large of [false, true]) {
    for (const rtl of [false, true]) {
      const as = { dark, large, rtl };
      const name = `${dark ? 'dark' : 'light'}, ${large ? '200' : '100'} %, ${rtl ? 'test language' : 'English'}`;

      test(`Today: ${name}`, async ({ page }) => {
        await openApp(page, { weightedPrs: [record], profile: { level: 12, xp: 20_000 } }, { testLanguage: rtl });
        await show(page, { dark, large });
        await page.getByRole('button', { name: /Weighted Parallel Dip/ }).click();
        await check(page, large);
        if (rtl) await checkWords(page);
      });

      test(`Today after a workout: ${name}`, async ({ page }) => {
        await openApp(page, { sessions: [session], profile: { focus: 'weighted', maxDips: 0 } }, { testLanguage: rtl });
        await show(page, { dark, large });
        await check(page, large);
        if (rtl) await checkWords(page);
      });

      for (const user of ['new', 'normal', 'heavy'] as const) {
        test(`Progress and Profile, ${user} user: ${name}`, async ({ page }) => {
          const { theme: _, ...state } = USERS[user];
          await openApp(page, { ...state, theme: dark ? 'night' : 'daylight' }, { testLanguage: rtl });
          await show(page, { dark, large });
          const checkAll = async (screen: string) => {
            await test.step(screen, async () => {
              await check(page, large);
              if (rtl) await checkWords(page);
            });
          };
          const close = async () => {
            await expect(page.getByRole('dialog')).toBeVisible();
            await page.keyboard.press('Escape');
            await expect(page.getByRole('dialog')).toHaveCount(0);
          };
          await tabButton(page, 'Progress').click();
          if (user !== 'new') await page.getByRole('button', { name: /(Full Park Session|First Strict Muscle-Up).* min/ }).first().click();
          await checkAll('Progress');
          await page.getByRole('button', { name: /New goal/ }).click();
          await page.getByRole('dialog').getByRole('button', { name: /Add goal/ }).click();
          await checkAll('new goal');
          await close();
          if (user !== 'new') {
            await page.getByRole('button', { name: /Remove/ }).first().click();
            await checkAll('remove a goal');
            await close();
          }
          await openProfile(page);
          await checkAll('Profile');
          await page.getByRole('button', { name: /Delete all my data/ }).click();
          await checkAll('delete all');
          await close();
          await choose(page, JSON.stringify({ app: 'calilevel', format: 1, state: { ...createInitialState(), ...(await savedState(page)) } }));
          await expect(page.getByRole('dialog')).toBeVisible();
          await checkAll('import');
        });
      }

      for (const user of ['new', 'normal', 'heavy'] as const) {
        test(`Paths and the level form, ${user} user: ${name}`, async ({ page }) => {
          const { theme: _, ...state } = USERS[user];
          await openApp(page, { ...state, theme: dark ? 'night' : 'daylight' }, { testLanguage: rtl });
          await show(page, { dark, large });
          const button = (words: RegExp) => page.getByRole('button', { name: words }).filter({ visible: true }).first();
          const checkAll = async (screen: string) => {
            await test.step(screen, async () => {
              await check(page, large);
              if (rtl) await checkWords(page);
            });
          };
          await tabButton(page, 'Paths').click();
          await checkAll('Skills');
          // Left out today, a warning, and everything open.
          await button(/Control.*3 exercises/).click();
          for (const how of await page.getByText(/How to do it/).filter({ visible: true }).all()) await how.click();
          await checkAll('a step with exercises');
          await page.keyboard.press('Escape');
          await button(/Handstand/).click();
          await button(/Chest-to-Wall Line Hold/).click();
          await checkAll('a step of one exercise');
          await page.keyboard.press('Escape');
          await pathButton(page, 'Endurance').click();
          await button(/Streetlifting Finale|High-Bar Grinder/).click();
          await checkAll('Endurance');
          await pathButton(page, 'Weighted').click();
          await button(/^⟦?Dip/).click();
          await button(/Log record/).click();
          await checkAll('Weighted');
          await openProfile(page);
          await button(/Find your level/).click();
          await page.getByLabel(/Bodyweight \(kg\)/).fill('500');
          await button(/Check your bodyweight/).click();
          await checkAll('level form');
        });
      }

      test(`the workout: ${name}`, async ({ page }) => {
        const { theme: _, ...state } = USERS.normal;
        await canFillStorage(page);
        // No dip yet: the easier version.
        await openApp(page, { ...state, profile: { ...state.profile, maxDips: 0 }, theme: dark ? 'night' : 'daylight' }, { testLanguage: rtl });
        await show(page, { dark, large });
        const button = (words: RegExp) => page.getByRole('button', { name: words }).filter({ visible: true }).first();
        const checkAll = async (screen: string) => {
          await test.step(screen, async () => {
            await check(page, large);
            if (rtl) await checkWords(page);
          });
        };
        const leave = async () => {
          await button(/Exit/).click();
          await checkAll('exit');
          await button(/Leave without saving/).click();
        };
        // A new press for each: the buttons do nothing in the first 0.8 seconds.
        const press = async (words: RegExp) => {
          await expect(button(words)).toBeVisible();
          await page.clock.fastForward(800);
          await button(words).click();
        };
        await button(/Start workout/).click();
        await checkAll('does anything hurt');
        await press(/Something hurts/);
        for (const level of [/2 Clearly/, /3 Strongly/]) await button(level).click();
        await checkAll('where does it hurt');
        await press(/Continue/);
        await checkAll('nothing is left');
        await page.keyboard.press('Escape');
        for (const joint of [/Elbows/, /Shoulders/, /Wrists/]) await page.getByRole('group', { name: joint }).getByRole('button', { name: /1 A little/ }).click();
        await press(/Continue/);
        await checkAll('what changes');
        for (let i = 0; i < 3; i++) await page.keyboard.press('Escape');
        await button(/Start workout/).click();
        await nothingHurts(page);
        await checkAll('reps');
        await button(/Skip exercise/).click();
        await checkAll('skip');
        await button(/It hurts/).click();
        await checkAll('where does it hurt, in a workout');
        await page.keyboard.press('Escape');
        await button(/Do the easier version/).click();
        await checkAll('the full exercise again');
        await button(/Do the full exercise/).click();
        for (let i = 0; i < 5; i++) await button(/Decrease reps/).click();
        await checkAll('a set that did not work');
        await press(/Save as not done/);
        await press(/^⟦?Change[^0-9]*$/);
        await checkAll('change a set that did not work');
        await page.keyboard.press('Escape');
        await press(/Skip rest/);
        await checkAll('its mark');
        await skipExercise(page);
        await checkAll('the easier version');
        await leave();
        await tabButton(page, 'Paths').click();
        await button(/Control.*3 exercises/).click();
        await button(/Train this step/).click();
        await nothingHurts(page);
        await skipExercise(page);
        await itHurts(page, /Wrists/);
        await checkAll('what is left after it hurts');
        await press(/Continue/);
        await leave();
        // On another day.
        await page.evaluate((key) => { const state = JSON.parse(localStorage.getItem(key)!); delete state.hurtToday; localStorage.setItem(key, JSON.stringify(state)); }, STORAGE_KEY);
        await page.reload();
        await show(page, { dark, large });
        await tabButton(page, 'Paths').click();
        await button(/Control.*3 exercises/).click();
        await button(/Train this step/).click();
        await nothingHurts(page);
        for (let i = 0; i < 4; i++) await skipExercise(page);
        await checkAll('a long name and a warning');
        await button(/Complete set/).click();
        await checkAll('rest');
        await button(/^⟦?Change⟧?$|^⟦?Change[^0-9]*$/).click();
        await checkAll('change a set');
        await button(/Save/).click();
        await button(/Skip rest/).click();
        await checkAll('a mark that can be pressed');
        await leave();
        await button(/Handstand/).click();
        await button(/Chest-to-Wall Line Hold/).click();
        await button(/Train this step/).click();
        await nothingHurts(page);
        await checkAll('hold');
        await button(/Start hold/).click();
        await checkAll('get ready');
        await page.clock.fastForward(130_000);
        await checkAll('a hold that runs');
        await button(/Stop/).click();
        await leave();
        await pathButton(page, 'Weighted').click();
        await button(/Start Strength/).click();
        await nothingHurts(page);
        for (let i = 0; i < 8; i++) await button(/Increase weight/).click();
        await button(/Increase weight/).evaluate((plus: HTMLElement) => { for (let i = 0; i < 24; i++) plus.click(); });
        await checkAll('load');
        await button(/Complete set/).click();
        await page.reload();
        await show(page, { dark, large });
        await button(/Delete/).click();
        await checkAll('not finished');
        await button(/Continue/).click();
        // The rest went on.
        await button(/Skip rest/).click();
        await fillStorage(page, true);
        await button(/Complete set/).click();
        await expect(page.getByRole('alert')).toBeVisible();
        await checkAll('not saved');
        await button(/Skip rest/).click();
        await skipExercise(page);
        await checkAll('summary, not saved');
        await fillStorage(page, false);
        await button(/Try again/).click();
        await expect(page.getByText(/Workout logged/)).toBeVisible();
        await checkAll('summary');
      });

      test(`the question about notifications: ${name}`, async ({ page }) => {
        const phone = new FakePhone();
        phone.notifications = 'prompt';
        await connect(page, phone);
        await openApp(page, { theme: dark ? 'night' : 'daylight' }, { testLanguage: rtl });
        await show(page, { dark, large });
        await page.getByRole('button', { name: /Start workout/ }).click();
        await nothingHurts(page);
        await page.getByRole('button', { name: /Complete set/ }).click();
        await expect(page.getByRole('dialog')).toBeVisible();
        await check(page, large);
        if (rtl) await checkWords(page);
      });

      test(`data that cannot be read, and a day that is over: ${name}`, async ({ page }) => {
        const phone = new FakePhone();
        await connect(page, phone);
        phone.around = async (call, method) => {
          if (method === 'CapacitorSQLite.open') throw new Error('cannot open');
          return call();
        };
        phone.files.add('calilevel-move-done');
        await page.goto(rtl ? `http://localhost:${TEST_APP_PORT}/?test-language` : '/');
        await expect(page.getByRole('button', { name: /Start again with a backup file/ })).toBeVisible();
        await show(page, { dark, large });
        const checkHere = async () => {
          await check(page, large);
          if (rtl) expect(await unmarkedTexts(page, contentOf(USERS.normal))).toEqual([]);
        };
        await choose(page, '{');
        await expect(page.getByText(/This is not a backup file/)).toBeVisible();
        await checkHere();
        const hurtToday = { date: today, joints: [], ended: [], elsewhere: true };
        await choose(page, JSON.stringify({ app: 'calilevel', format: 1, state: { ...createInitialState(), ...USERS.normal, hurtToday } }));
        await expect(page.getByRole('dialog')).toBeVisible();
        await checkHere();
        phone.around = (call) => call();
        await page.getByRole('dialog').getByRole('button', { name: /Start again/ }).click();
        await page.getByRole('button', { name: /Start workout/ }).click();
        await expect(page.getByText(/Stop for today/)).toBeVisible();
        await show(page, { dark, large });
        await checkHere();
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

test('the check of the words notices one that was forgotten', async ({ page }) => {
  await openApp(page, {}, { testLanguage: true });
  await page.evaluate(() => {
    document.querySelector('h1')!.insertAdjacentHTML('afterend', '<p>Forgotten words</p><button aria-label="Forgotten label">⟦Right⟧</button>');
  });
  expect(await unmarkedTexts(page, contentOf((await savedState(page))!))).toEqual(['Forgotten words', 'Forgotten label']);
});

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
  await closeLevelForm(page);
  await show(page, { dark: false, large: true, rtl: false });
  await openProfile(page);
  await page.getByRole('button', { name: 'Dark' }).click();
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
  // The app, at its first start.
  await expect(levelForm(page)).toBeVisible();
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
