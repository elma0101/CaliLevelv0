import { expect, test as base, type Page } from '@playwright/test';
import type { AppState, AthleteProfile } from '../src/types';
import { STORAGE_KEY, WORKOUT_KEY } from '../src/utils/storageKeys';

export { expect };
export type Tab = 'Today' | 'Paths' | 'Progress' | 'Crew';

/** An error in the page fails the test, also when nothing on the screen shows it. */
export const test = base.extend({
  page: async ({ page }, use) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await use(page);
    expect(errors).toEqual([]);
  },
});

const PROFILE: AthleteProfile = {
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

/** Opens the app of somebody who filled in the level form. What the app saves later stays after a reload. */
export async function openApp(page: Page, { profile, ...state }: Partial<Omit<AppState, 'profile'>> & { profile?: Partial<AthleteProfile> } = {}): Promise<void> {
  const saved = JSON.stringify({ sessions: [], ...state, profile: { ...PROFILE, ...profile } });
  await page.addInitScript(([key, value]) => {
    if (localStorage.getItem(key) === null) localStorage.setItem(key, value);
  }, [STORAGE_KEY, saved] as const);
  await page.goto('/');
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
export const levelForm = (page: Page) => page.getByRole('heading', { name: 'Calibrate your rank' });

export const startWorkout = (page: Page) => page.getByRole('button', { name: 'Start workout' }).click();

export async function completeSet(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Complete set' }).click();
  await page.getByRole('button', { name: /Skip rest/ }).click();
}

/** Leaves out every exercise that is left. */
export async function skipToSummary(page: Page): Promise<void> {
  const summary = page.getByRole('heading', { name: 'Work done.' });
  while (!(await summary.isVisible())) await page.getByRole('button', { name: 'Skip move' }).click();
}

export async function expectNoSidewaysScroll(page: Page): Promise<void> {
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
}
