/** What the workout does. Written before its look changed in step 3: it must stay the same. */
import type { Page } from '@playwright/test';
import { expect, openApp, pathButton, savedState, savedWorkout, startWorkout, tabButton, test } from './helpers';
import { USERS } from './users';

/** The workout is the last thing in the page. */
const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name, exact: typeof name === 'string' }).filter({ visible: true }).last();
const number = (page: Page, text: string) => page.getByText(text, { exact: true }).filter({ visible: true }).last();

/** One second after the other: each one starts the next. */
async function wait(page: Page, seconds: number): Promise<void> {
  for (let second = 0; second < seconds; second++) await page.clock.runFor(1000);
}

async function trainHold(page: Page): Promise<void> {
  await page.clock.install();
  await openApp(page, USERS.normal);
  await page.clock.pauseAt(Date.now() + 60_000);
  await tabButton(page, 'Paths').click();
  await page.getByRole('button', { name: /Handstand/ }).filter({ visible: true }).click();
  await button(page, /Chest-to-Wall Line Hold/).click();
  await button(page, 'Train this step').click();
}

test('reps: what is set is what is saved, and never less than 1', async ({ page }) => {
  await openApp(page);
  await startWorkout(page);
  await expect(number(page, '5')).toBeVisible();
  await button(page, 'Increase reps').click();
  await expect(number(page, '6')).toBeVisible();
  await button(page, 'Complete set').click();
  await button(page, /Skip rest/).click();
  for (let i = 0; i < 4; i++) await button(page, 'Decrease reps').click();
  await expect(number(page, '1')).toBeVisible();
  await button(page, 'Complete set').click();
  const workout = JSON.parse((await savedWorkout(page))!);
  expect(workout.records[0].slice(0, 3).map(({ completed, value }: { completed: boolean; value: number }) => [completed, value])).toEqual([[true, 6], [true, 1], [false, 5]]);
  expect([workout.exIndex, workout.setIndex]).toEqual([0, 2]);
});

test('load: in steps of 2.5 kg, never under 0, and the lightest set counts', async ({ page }) => {
  await openApp(page, USERS.normal);
  await tabButton(page, 'Paths').click();
  await pathButton(page, 'Weighted').click();
  await page.getByRole('button', { name: 'Start Strength 5×5' }).click();
  await expect(number(page, '+22.5')).toBeVisible();
  await button(page, 'Increase weight').click();
  await expect(number(page, '+25')).toBeVisible();
  await button(page, 'Complete set').click();
  await button(page, /Skip rest/).click();
  for (let i = 0; i < 9; i++) await button(page, 'Decrease weight').click();
  await expect(number(page, '+0')).toBeVisible();
  await button(page, 'Increase weight').click();
  await button(page, 'Complete set').click();
  await button(page, /Skip rest/).click();
  await button(page, 'Skip exercise').click();
  await expect(page.getByText('Work done.')).toBeVisible();
  const [session] = (await savedState(page))!.sessions;
  expect(session!.exercises[0]).toMatchObject({ name: 'Weighted Pull-Up', setsCompleted: 2, bestValue: 25, unit: 'kg', target: { lift: 'pullup', reps: 5, loadKg: 2.5, reached: false } });
});

test('hold: start, pause, go on, reset, and it stops at 0', async ({ page }) => {
  await trainHold(page);
  await expect(number(page, '35s')).toBeVisible();
  await wait(page, 3);
  await expect(number(page, '35s')).toBeVisible();
  await button(page, 'Start hold').click();
  await wait(page, 4);
  await expect(number(page, '31s')).toBeVisible();
  await button(page, 'Pause').click();
  await wait(page, 3);
  await expect(number(page, '31s')).toBeVisible();
  await button(page, 'Start hold').click();
  await wait(page, 1);
  await expect(number(page, '30s')).toBeVisible();
  await button(page, 'Reset hold timer').click();
  await expect(number(page, '35s')).toBeVisible();
  await button(page, 'Start hold').click();
  await wait(page, 36);
  await expect(number(page, '0s')).toBeVisible();
  await expect(button(page, 'Start hold')).toBeVisible();
  // The set is not done by itself.
  expect(await savedWorkout(page)).toBeNull();
  await button(page, 'Complete set').click();
  expect(JSON.parse((await savedWorkout(page))!).records[0][0]).toMatchObject({ completed: true, value: 35 });
});

test('rest: counts down, can be shorter or longer, and then the next set is there', async ({ page }) => {
  await trainHold(page);
  await button(page, 'Complete set').click();
  await expect(number(page, '105')).toBeVisible();
  await expect(page.getByText('Chest-to-Wall Line Hold').filter({ visible: true }).last()).toBeVisible();
  await expect(page.getByText('Set 2 of 4')).toBeVisible();
  await wait(page, 5);
  await expect(number(page, '100')).toBeVisible();
  await button(page, '+15s').click();
  await expect(number(page, '115')).toBeVisible();
  for (let i = 0; i < 7; i++) await button(page, '−15s').click();
  await expect(number(page, '10')).toBeVisible();
  await wait(page, 11);
  await expect(button(page, 'Complete set')).toBeVisible();
  await expect(number(page, '35s')).toBeVisible();
  await expect(page.getByText('1 / 4 sets')).toBeVisible();
});

test('skip: the next exercise, without rest, and the sets that were left out are not done', async ({ page }) => {
  await openApp(page);
  await startWorkout(page);
  await button(page, 'Complete set').click();
  await button(page, /Skip rest/).click();
  await button(page, 'Skip exercise').click();
  await expect(page.getByText(/Exercise 2 of 5/)).toBeVisible();
  await expect(page.getByText(/Set 1 of/)).toBeVisible();
  await expect(page.getByText('1 / 18 sets')).toBeVisible();
});

test('the back button of the phone does not end a workout, and the sound can be switched off in it', async ({ page }) => {
  await openApp(page);
  await startWorkout(page);
  await page.keyboard.press('Escape');
  await expect(button(page, 'Complete set')).toBeVisible();
  await button(page, 'Mute timer sound').click();
  await expect(button(page, 'Enable timer sound')).toBeVisible();
  await expect.poll(async () => (await savedState(page))?.soundEnabled).toBe(false);
});
