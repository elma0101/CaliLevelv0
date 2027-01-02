/** A set can say that it did not work, or that it was the easier version, and the time is the time of the workout. */
import type { Page } from '@playwright/test';
import { completeSet, expect, nothingHurts, openApp, savedState, savedWorkout, skipToSummary, startWorkout, tabButton, test } from './helpers';
import { USERS } from './users';

const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name, exact: typeof name === 'string' }).filter({ visible: true }).last();
async function press(page: Page, name: string | RegExp): Promise<void> {
  await expect(button(page, name)).toBeVisible();
  await page.clock.fastForward(800);
  await button(page, name).click();
}
const reps = async (page: Page, to: number, from = 5) => {
  for (let i = from; i > to; i--) await button(page, 'Decrease reps').click();
};
const row = (page: Page, name: string) => page.getByRole('listitem').filter({ hasText: name });
const endWorkout = async (page: Page) => {
  await skipToSummary(page);
  await press(page, 'Back to Today');
};

test('1, 0 and 1 reps: the 0 is saved as not done, and the history shows it', async ({ page }) => {
  await openApp(page);
  await startWorkout(page);
  await reps(page, 1);
  await completeSet(page);
  await reps(page, 0);
  await expect(button(page, 'Decrease reps')).toBeDisabled();
  await expect(button(page, 'Complete set')).toHaveCount(0);
  await press(page, 'Save as not done');
  await expect(page.getByText('0 reps')).toBeVisible();
  await press(page, /Skip rest/);
  await expect(page.getByText('2 / 18 sets')).toBeVisible();
  await reps(page, 1);
  await completeSet(page);
  await endWorkout(page);
  const [session] = (await savedState(page))!.sessions;
  expect(session!.sets!.map((set) => set.reps)).toEqual([1, 0, 1]);
  await tabButton(page, 'Progress').click();
  await page.getByRole('button', { name: /Full Park Session/ }).click();
  await expect(row(page, 'Strict pull-up')).toContainText('1 · 0 · 1 reps');
  await expect(page.getByText(/Completed 2 sets/)).toBeVisible();
});

test('a set can be corrected to not done, and back', async ({ page }) => {
  await openApp(page);
  await startWorkout(page);
  await completeSet(page);
  const dialog = page.getByRole('dialog');
  await button(page, 'Change set 1').click();
  for (let i = 0; i < 5; i++) await dialog.getByRole('button', { name: 'Decrease reps' }).click();
  await dialog.getByRole('button', { name: 'Save as not done' }).click();
  await expect.poll(async () => JSON.parse((await savedWorkout(page))!).records[0][0].value).toBe(0);
  await button(page, 'Change set 1, not done').click();
  await dialog.getByRole('button', { name: 'Increase reps' }).click();
  await dialog.getByRole('button', { name: 'Save', exact: true }).click();
  await expect.poll(async () => JSON.parse((await savedWorkout(page))!).records[0][0].value).toBe(1);
});

test('a heavy set that did not work is not the next load', async ({ page }) => {
  await openApp(page, { profile: { focus: 'weighted' } });
  await startWorkout(page);
  const load = async () => page.getByRole('group', { name: 'added kg on belt' }).textContent();
  const first = await load();
  for (let i = 0; i < 4; i++) await button(page, 'Increase weight').click();
  await reps(page, 0);
  await press(page, 'Save as not done');
  await press(page, /Skip rest/);
  await endWorkout(page);
  await startWorkout(page);
  expect(await load()).toBe(first);
});

test('the easier version from the second set on: marked, back again, and kept for the next workout', async ({ page }) => {
  await openApp(page);
  await startWorkout(page);
  await completeSet(page);
  await button(page, 'Do the easier version').click();
  await expect(page.getByRole('heading', { name: 'Strict pull-up (easier)' })).toBeVisible();
  await expect(page.getByText('Band-assisted pull-up.')).toBeVisible();
  await completeSet(page);
  await button(page, 'Do the full exercise').click();
  await expect(page.getByRole('heading', { name: 'Strict pull-up', exact: true })).toBeVisible();
  await button(page, 'Do the easier version').click();
  await completeSet(page);
  // The app is closed: the choice is still there.
  await page.reload();
  await button(page, 'Continue').click();
  await expect(page.getByRole('heading', { name: 'Strict pull-up (easier)' })).toBeVisible();
  await endWorkout(page);
  const state = (await savedState(page))!;
  expect(state.sessions[0]!.sets!.map(({ name, easier, exerciseId }) => [name, easier, exerciseId])).toEqual([
    ['Strict pull-up', undefined, 'strict-pull-up'],
    ['Strict pull-up (easier)', true, 'strict-pull-up'],
    ['Strict pull-up (easier)', true, 'strict-pull-up'],
  ]);

  await expect(page.getByText('Strict pull-up (easier)').first()).toBeVisible();
  await startWorkout(page);
  await expect(page.getByRole('heading', { name: 'Strict pull-up (easier)' })).toBeVisible();
  await button(page, 'Do the full exercise').click();
  await button(page, 'Exit').click();
  await button(page, 'Leave without saving').click();
  await startWorkout(page);
  await expect(page.getByRole('heading', { name: 'Strict pull-up', exact: true })).toBeVisible();
});

test('an exercise without an approved easier version does not offer one', async ({ page }) => {
  await openApp(page, USERS.normal);
  await tabButton(page, 'Paths').click();
  await button(page, /Handstand/).click();
  await button(page, /Chest-to-Wall Line Hold/).click();
  await button(page, 'Train this step').click();
  await nothingHurts(page);
  await expect(button(page, 'Start hold')).toBeVisible();
  await expect(button(page, 'Do the easier version')).toHaveCount(0);
});

test('a hold that is stopped at once is not done', async ({ page }) => {
  await openApp(page, USERS.normal);
  await tabButton(page, 'Paths').click();
  await button(page, /Handstand/).click();
  await button(page, /Chest-to-Wall Line Hold/).click();
  await button(page, 'Train this step').click();
  await nothingHurts(page);
  await button(page, 'Start hold').click();
  await page.clock.fastForward(5200);
  await button(page, 'Stop').click();
  await expect(button(page, 'Save as not done')).toBeVisible();
});

test('5 hours in the background are not 5 hours of training', async ({ page }) => {
  await openApp(page);
  await startWorkout(page);
  await completeSet(page);
  await page.clock.fastForward('05:00:00');
  await expect(page.getByText(/^1[56]:\d\d$/)).toBeVisible();
  // The next set does not bring the hours back.
  await completeSet(page);
  await page.clock.fastForward('02:00:00');
  await endWorkout(page);
  const [session] = (await savedState(page))!.sessions;
  expect(session!.durationSec).toBeGreaterThan(29 * 60);
  expect(session!.durationSec).toBeLessThan(33 * 60);
});
