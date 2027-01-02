/** The app as on the phone: its storage is SQLite. The native side is a fake one, with a real SQLite. */
import { readFileSync } from 'node:fs';
import type { Page } from '@playwright/test';
import { FakePhone, PLUGINS } from '../src/test/fakePhone';
import { STORAGE_KEY, WORKOUT_KEY } from '../src/utils/storageKeys';
import { completeSet, expect, levelForm, openProfile, skipToSummary, startWorkout, tabButton, test } from './helpers';
import { TEST_APP_PORT } from './ports';

const BACKUP = readFileSync('e2e/files/backup-before-step-4.json', 'utf8');
const OLD = JSON.stringify(JSON.parse(BACKUP).state);
const RUNNING = readFileSync('e2e/files/workout-before-step-4.json', 'utf8');

/** What Capacitor puts into the page on Android, for the plugins that the app uses. */
async function connect(page: Page, phone: FakePhone): Promise<void> {
  await page.exposeFunction('callPhone', (plugin: string, method: string, options: Record<string, unknown>) => phone.call(plugin, method, options));
  await page.addInitScript((plugins) => {
    const callPhone = (...call: unknown[]) => (window as unknown as { callPhone(...call: unknown[]): Promise<unknown> }).callPhone(...call);
    const promises = (name: string, methods: string[]) => ({ name, methods: methods.map((method) => ({ name: method, rtype: 'promise' })) });
    Object.assign(window, {
      androidBridge: {},
      Capacitor: {
        PluginHeaders: [
          ...Object.entries(plugins).map(([name, methods]) => promises(name, methods)),
          promises('SystemBars', ['setStyle']),
          { name: 'App', methods: [{ name: 'addListener', rtype: 'callback' }, { name: 'removeListener', rtype: 'callback' }, { name: 'minimizeApp', rtype: 'promise' }] },
        ],
        nativePromise: async (plugin: string, method: string, options: unknown) => (plugin in plugins ? callPhone(plugin, method, options ?? {}) : undefined),
        nativeCallback: () => 'callback',
      },
    });
  }, PLUGINS);
}

/** Before the first start: the data of the app before this step. */
async function giveOldData(page: Page, state = OLD, workout?: string): Promise<void> {
  await page.addInitScript(
    ([stateKey, workoutKey, state, workout]) => {
      if (sessionStorage.getItem('given')) return;
      sessionStorage.setItem('given', 'yes');
      localStorage.setItem(stateKey!, state!);
      if (workout) localStorage.setItem(workoutKey!, workout);
    },
    [STORAGE_KEY, WORKOUT_KEY, state, workout],
  );
}

const oldData = (page: Page) => page.evaluate(() => JSON.stringify(Object.entries(localStorage).sort()));
const count = (phone: FakePhone, table: string) => phone.databases.get('calilevel')!.prepare(`select count(*) as total from ${table}`).get()!.total;
/** What the row of the running workout says. */
const running = (phone: FakePhone) => phone.databases.get('calilevel')!.prepare(`select body from rest where id = 'workout'`).get()?.body;
const restart = async (page: Page, phone: FakePhone) => {
  phone.close();
  await page.reload();
};
const failWrites =
  (reason: string): FakePhone['around'] =>
  async (call, name) => {
    if (name === 'CapacitorSQLite.executeSet') throw new Error(reason);
    return call();
  };

test('the update: everything is there, in SQLite, and the old data stays unchanged', async ({ page }) => {
  const phone = new FakePhone();
  await connect(page, phone);
  await giveOldData(page);
  await page.goto('/');
  await expect(tabButton(page, 'Today')).toBeVisible();
  await expect(page.getByRole('alert')).toHaveCount(0);
  expect([count(phone, 'workouts'), count(phone, 'records')]).toEqual([11, 5]);
  const before = await oldData(page);

  await startWorkout(page);
  await completeSet(page);
  await skipToSummary(page);
  await expect(page.getByText('saved to your history')).toBeVisible();
  expect([count(phone, 'workouts'), running(phone)]).toEqual([12, undefined]);
  await restart(page, phone);
  await expect(tabButton(page, 'Today')).toBeVisible();
  expect(count(phone, 'workouts')).toBe(12);
  expect(await oldData(page)).toBe(before);
});

test('an unfinished workout of the old version goes on after the update', async ({ page }) => {
  const phone = new FakePhone();
  await connect(page, phone);
  await giveOldData(page, OLD, RUNNING);
  await page.goto('/');
  await expect(page.getByText('3 of 18 sets done')).toBeVisible();
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByText('3 / 18 sets')).toBeVisible();
});

test('two sets, and the app is closed at once: both are there', async ({ page }) => {
  const phone = new FakePhone();
  await connect(page, phone);
  await giveOldData(page);
  await page.goto('/');
  await startWorkout(page);
  await completeSet(page);
  await completeSet(page);
  await restart(page, phone);
  await expect(page.getByText('2 of 18 sets done')).toBeVisible();
});

test('the move fails: the app says so and goes on, and the next start moves everything', async ({ page }) => {
  const phone = new FakePhone();
  await connect(page, phone);
  await giveOldData(page);
  phone.around = failWrites('disk full');
  await page.goto('/');
  await expect(page.getByRole('alert')).toContainText('Your data was not moved');
  await page.getByRole('button', { name: 'Got it' }).click();
  await expect(page.getByRole('alert')).toHaveCount(0);
  await startWorkout(page);
  await completeSet(page);
  await skipToSummary(page);
  await expect(page.getByText('saved to your history')).toBeVisible();

  await restart(page, phone);
  await expect(tabButton(page, 'Today')).toBeVisible();
  await expect(page.getByRole('alert')).toHaveCount(0);
  expect(count(phone, 'workouts')).toBe(12);
});

test('the database does not open after the move: never an empty app, never the old data', async ({ page }) => {
  const phone = new FakePhone();
  await connect(page, phone);
  await giveOldData(page);
  await page.goto('/');
  await expect(tabButton(page, 'Today')).toBeVisible();
  phone.close();
  phone.around = async (call, name) => {
    if (name === 'CapacitorSQLite.open') throw new Error('cannot open');
    return call();
  };
  await page.reload();
  await expect(page.getByText('Your training data could not be read')).toBeVisible();
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByText('It still could not be read')).toBeVisible();
  phone.around = (call) => call();
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(tabButton(page, 'Today')).toBeVisible();
  expect(count(phone, 'workouts')).toBe(11);
});

test('a full phone: no message of success, and trying again saves everything', async ({ page }) => {
  const phone = new FakePhone();
  await connect(page, phone);
  await giveOldData(page);
  await page.goto('/');
  await startWorkout(page);
  await completeSet(page);
  phone.around = failWrites('disk full');
  await completeSet(page);
  await expect(page.getByText('Your sets are not saved yet')).toBeVisible();
  await skipToSummary(page);
  await expect(page.getByRole('alert')).toBeVisible();
  await expect(page.getByText('saved to your history')).toHaveCount(0);
  await page.getByRole('button', { name: 'Back to Today' }).click();
  await expect(page.getByText(/^Workout saved/)).toHaveCount(0);
  expect([count(phone, 'workouts'), typeof running(phone)]).toEqual([11, 'string']);

  phone.around = (call) => call();
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByText('Everything is saved')).toBeVisible();
  expect([count(phone, 'workouts'), running(phone)]).toEqual([12, undefined]);
});

test('a slow phone: a text while it opens, and "saved" only when it is saved', async ({ page }) => {
  const phone = new FakePhone();
  await connect(page, phone);
  await giveOldData(page);
  let go = () => {};
  const wait = () => {
    const ready = new Promise<void>((resolve) => (go = resolve));
    phone.around = async (call) => {
      await ready;
      return call();
    };
  };
  wait();
  await page.goto('/');
  await expect(page.getByText('Opening your training data…')).toBeVisible();
  go();
  await startWorkout(page);
  await completeSet(page);
  wait();
  await skipToSummary(page);
  await expect(page.getByText('saved to your history')).toBeHidden();
  go();
  await expect(page.getByText('saved to your history')).toBeVisible();
});

test('export, delete everything, import: all is back, and the old data is gone', async ({ page }) => {
  const phone = new FakePhone();
  await connect(page, phone);
  await giveOldData(page);
  await page.goto('/');
  await openProfile(page);
  await page.getByRole('button', { name: 'Delete all my data' }).click();
  await page.getByRole('button', { name: 'Delete everything' }).click();
  await expect(levelForm(page)).toBeVisible();
  await expect.poll(() => oldData(page)).toBe('[]');
  expect([count(phone, 'workouts'), count(phone, 'records')]).toEqual([0, 0]);

  await restart(page, phone);
  // The button: on the phone, there is no Escape.
  await page.getByRole('button', { name: /^(Back|Close)$/ }).click();
  await openProfile(page);
  await page.locator('input[type=file]').setInputFiles({ name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(BACKUP) });
  await page.getByRole('button', { name: /^(Import|Add)/ }).last().click();
  await expect.poll(() => [count(phone, 'workouts'), count(phone, 'records')]).toEqual([11, 5]);
});

test('Check storage, in the test app on the phone: every line passes, and the data of the user stays', async ({ page }) => {
  const phone = new FakePhone();
  await connect(page, phone);
  await giveOldData(page);
  await page.goto(`http://localhost:${TEST_APP_PORT}/`);
  await openProfile(page);
  await page.getByRole('button', { name: /Check storage/ }).click();
  await expect(page.getByText('All 7 passed')).toBeVisible();
  await expect(page.getByText(/^Passed|Passed, \d+ ms/)).toHaveCount(7);
  expect([count(phone, 'workouts'), count(phone, 'records')]).toEqual([11, 5]);
  await restart(page, phone);
  await expect(tabButton(page, 'Today')).toBeVisible();
});
