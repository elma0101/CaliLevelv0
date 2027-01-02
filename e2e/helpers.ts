import { expect, test as base, type Page } from '@playwright/test';
import type { AppState, AthleteProfile } from '../src/types';
import { TEST_APP_PORT } from './ports';
import { STORAGE_KEY, WORKOUT_KEY } from '../src/utils/storageKeys';

export { expect };
export type Tab = 'Today' | 'Paths' | 'Progress';

/** An error in the page fails the test, also when nothing on the screen shows it. */
export const test = base.extend({
  page: async ({ page }, use) => {
    // It runs as always, and a test can move it.
    await page.clock.install();
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await use(page);
    expect(errors).toEqual([]);
  },
});

export const PROFILE: AthleteProfile = {
  name: 'Sam',
  bodyweightKg: 80,
  maxPullUps: 10,
  maxDips: 15,
  handstandBaseline: 'wall',
  level: 4,
  xp: 1260,
  focus: 'balanced',
  calibrated: true,
  experience: 'trained',
  training: 'weighted',
};

type Saved = Partial<Omit<AppState, 'profile'>> & { profile?: Partial<AthleteProfile> };

/** Opens the app of somebody who filled in the level form. What the app saves later stays after a reload. */
export async function openApp(page: Page, { profile, ...state }: Saved = {}, { testLanguage = false } = {}): Promise<void> {
  const saved = JSON.stringify({ sessions: [], ...state, profile: { ...PROFILE, ...profile } });
  await page.addInitScript(([key, value]) => {
    if (localStorage.getItem(key) === null) localStorage.setItem(key, value);
  }, [STORAGE_KEY, saved] as const);
  await page.goto(testLanguage ? `http://localhost:${TEST_APP_PORT}/?test-language` : '/');
  await expect(tabButton(page, 'Today')).toBeVisible();
}

/** `fillStorage(page, true)`: from now on, saving fails. */
export async function canFillStorage(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const save = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if ((window as { storageIsFull?: boolean }).storageIsFull) throw new DOMException('full', 'QuotaExceededError');
      save.call(this, key, value);
    };
  });
}
export const fillStorage = (page: Page, full: boolean) =>
  page.evaluate((value) => void Object.assign(window, { storageIsFull: value }), full);

export const savedState = (page: Page): Promise<AppState | null> =>
  page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? 'null'), STORAGE_KEY);
export const savedWorkout = (page: Page): Promise<string | null> => page.evaluate((key) => localStorage.getItem(key), WORKOUT_KEY);

export const tabButton = (page: Page, tab: Tab) => page.getByRole('navigation').getByRole('button', { name: tab });
export const levelForm = (page: Page) => page.getByRole('heading', { name: 'Find your level' });

/** At the first start. Waits for the page: what is pressed before it listens is lost. */
export async function closeLevelForm(page: Page): Promise<void> {
  await expect(levelForm(page)).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(levelForm(page)).toHaveCount(0);
}

/** One of Skills, Endurance and Weighted, on the Paths tab. */
export const pathButton = (page: Page, name: string) => page.getByRole('group', { name: /Training path/ }).getByRole('button', { name });

export const openProfile = (page: Page) => page.getByRole('banner').getByRole('button', { name: /Profile/ }).click();
export const choose = (page: Page, text: string) =>
  page.getByLabel(/Backup file/).setInputFiles({ name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(text) });

/** The question before every workout. Its buttons do nothing in the first 0.8 seconds. */
export async function nothingHurts(page: Page): Promise<void> {
  const button = page.getByRole('button', { name: /Nothing hurts/ });
  await expect(button).toBeVisible();
  await page.clock.fastForward(800);
  await button.click();
}

export async function startWorkout(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Start workout' }).click();
  await nothingHurts(page);
}

export async function skipExercise(page: Page): Promise<void> {
  await page.getByRole('button', { name: /Skip exercise/ }).click();
  await page.getByRole('button', { name: /Skip it/ }).click();
}

/** "It hurts", and where. The second question does nothing in its first 0.8 seconds. */
export async function itHurts(page: Page, where: string | RegExp): Promise<void> {
  await page.getByRole('button', { name: /Skip exercise/ }).click();
  await page.getByRole('button', { name: /It hurts/ }).click();
  const button = page.getByRole('dialog').getByRole('button', { name: where });
  await expect(button).toBeVisible();
  await page.clock.fastForward(800);
  await button.click();
}

/** Both buttons do nothing in the first 0.8 seconds. This moves the clock, so that the tests do not wait. */
export async function completeSet(page: Page): Promise<void> {
  for (const name of ['Complete set', /Skip rest/]) {
    const button = page.getByRole('button', { name });
    await expect(button).toBeVisible();
    await page.clock.fastForward(800);
    await button.click();
  }
}

/** Leaves out every exercise that is left. */
export async function skipToSummary(page: Page): Promise<void> {
  const summary = page.getByRole('heading', { name: 'Work done.' });
  while (!(await summary.isVisible())) await skipExercise(page);
}

export async function expectNoSidewaysScroll(page: Page): Promise<void> {
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
}
