/** What the workout does. The first six tests were written before its look changed in step 3: it must stay the same. */
import type { Page } from '@playwright/test';
import { completeSet, expect, fillStorage, canFillStorage, openApp, pathButton, savedState, savedWorkout, startWorkout, tabButton, test, nothingHurts, skipExercise } from './helpers';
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
  await nothingHurts(page);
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
  await nothingHurts(page);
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
  await skipExercise(page);
  await expect(page.getByText('Work done.')).toBeVisible();
  const [session] = (await savedState(page))!.sessions;
  expect(session!.exercises[0]).toMatchObject({ name: 'Weighted Pull-Up', setsCompleted: 2, bestValue: 25, unit: 'kg', target: { lift: 'pullup', reps: 5, loadKg: 2.5, reached: false } });
});

test('hold: five seconds to get ready, then it counts up, past the target, until Stop', async ({ page }) => {
  await trainHold(page);
  await expect(number(page, '35s')).toBeVisible();
  await wait(page, 3);
  await expect(number(page, '35s')).toBeVisible();
  await button(page, 'Start hold').click();
  await expect(page.getByText('Get ready')).toBeVisible();
  await expect(number(page, '5')).toBeVisible();
  await wait(page, 4);
  await expect(number(page, '1')).toBeVisible();
  await wait(page, 1);
  await expect(number(page, '0s')).toBeVisible();
  await wait(page, 37);
  await expect(number(page, '37s')).toBeVisible();
  await expect(button(page, 'Complete set')).toHaveCount(0);
  await button(page, 'Stop').click();
  // Nobody can press Stop in a handstand.
  for (let i = 0; i < 3; i++) await button(page, 'Decrease seconds').click();
  await expect(number(page, '34s')).toBeVisible();
  // The set is not done by itself.
  expect(await savedWorkout(page)).toBeNull();
  await wait(page, 1);
  await button(page, 'Complete set').click();
  expect(JSON.parse((await savedWorkout(page))!).records[0][0]).toMatchObject({ completed: true, value: 34, confirmed: true });
});

test('rest: counts down, can be shorter or longer, and then the next set is there', async ({ page }) => {
  await trainHold(page);
  await wait(page, 1);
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
  await skipExercise(page);
  await expect(page.getByText(/Exercise 2 of 5/)).toBeVisible();
  await expect(page.getByText(/Set 1 of/)).toBeVisible();
  await expect(page.getByText('1 / 18 sets')).toBeVisible();
});

test('the back button of the phone does not end a workout, and the sound can be switched off in it', async ({ page }) => {
  await openApp(page);
  await startWorkout(page);
  await expect(button(page, 'Complete set')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(button(page, 'Complete set')).toBeVisible();
  await button(page, 'Mute timer sound').click();
  await expect(button(page, 'Enable timer sound')).toBeVisible();
  await expect.poll(async () => (await savedState(page))?.soundEnabled).toBe(false);
});

test('exit asks, and says what would be lost', async ({ page }) => {
  await openApp(page, USERS.normal);
  const before = await savedState(page);
  await page.evaluate(() => window.scrollTo(0, 60));
  await startWorkout(page);
  const sheet = page.getByRole('dialog');
  await button(page, 'Exit').click();
  await expect(sheet).toContainText('No set is done yet, so nothing is lost.');
  await button(page, 'Keep training').click();
  await expect(sheet).toHaveCount(0);
  await completeSet(page);
  await button(page, 'Exit').click();
  await expect(sheet).toContainText('If you leave without saving, 1 set is lost.');
  // Back closes the question, not the workout.
  await page.keyboard.press('Escape');
  await expect(sheet).toHaveCount(0);
  await completeSet(page);
  await button(page, 'Exit').click();
  await expect(sheet).toContainText('If you leave without saving, 2 sets are lost.');
  expect(await savedWorkout(page)).not.toBeNull();
  await button(page, 'Leave without saving').click();
  await expect(tabButton(page, 'Today')).toBeVisible();
  expect(await savedWorkout(page)).toBeNull();
  expect(await savedState(page)).toEqual(before);
});

test('behind a workout, nothing of the app can be pressed', async ({ page }) => {
  await openApp(page);
  await startWorkout(page);
  await expect(page.getByRole('navigation')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Start workout' })).toHaveCount(0);
});

for (const [height, large] of [[740, false], [740, true], [640, false], [640, true]] as const) {
  test.describe(`${height} px high, ${large ? 200 : 100} %`, () => {
    test.use({ isMobile: true, viewport: { width: 360, height }, contextOptions: { reducedMotion: 'reduce' } });
    test('a thumb finds the buttons, and they are far enough from each other', async ({ page }) => {
      await canFillStorage(page);
      await openApp(page, USERS.normal);
      if (large) await page.evaluate(() => document.documentElement.style.setProperty('text-size-adjust', '200%'));
      const sizeOf = async (name: string | RegExp, least: number) => {
        await expect(button(page, name)).toBeInViewport({ ratio: 1 });
        const box = (await button(page, name).boundingBox())!;
        expect(box.height, String(name)).toBeGreaterThanOrEqual(least);
        expect(box.width, String(name)).toBeGreaterThanOrEqual(least);
        return box;
      };
      const far = async (main: string | RegExp, others: string[]) => {
        const box = await sizeOf(main, 64);
        for (const name of others) expect(box.y - ((await sizeOf(name, 48)).y + (await sizeOf(name, 48)).height), name).toBeGreaterThanOrEqual(200);
      };
      // A long name, a warning and a target: the longest step.
      await tabButton(page, 'Paths').click();
      await page.getByRole('button', { name: /Control.*3 exercises/ }).click();
      await button(page, 'Train this step').click();
      await nothingHurts(page);
      for (let i = 0; i < 4; i++) await skipExercise(page);
      await expect(page.getByText('Never do it on two days in a row.').filter({ visible: true })).toBeVisible();
      await far('Complete set', ['Exit', 'Mute timer sound', 'Skip exercise']);
      for (const name of ['Decrease reps', 'Increase reps']) await sizeOf(name, 56);
      await expect(page.getByText(/^Set 1 of 4$/)).toBeInViewport({ ratio: 1 });
      await button(page, 'Complete set').click();
      await far(/Skip rest/, ['Exit', 'Mute timer sound']);
      await expect(page.getByRole('timer')).toBeInViewport({ ratio: 0.95 });
      if (height === 740) await expect(page.getByText(/^Set 2 of 4$/)).toBeInViewport({ ratio: 1 });
      await button(page, 'Exit').click();
      await button(page, 'Leave without saving').click();
      // The most numbers, and a notice.
      await pathButton(page, 'Weighted').click();
      await page.getByRole('button', { name: 'Start Strength 5×5' }).click();
      await nothingHurts(page);
      await far('Complete set', ['Exit']);
      if (!large) for (const name of ['Decrease reps', 'Increase reps', 'Decrease weight', 'Increase weight']) await sizeOf(name, 56);
      await fillStorage(page, true);
      await button(page, 'Complete set').click();
      await expect(page.getByRole('alert')).toBeInViewport();
      await sizeOf(/Skip rest/, 64);
    });
  });
}

test('at arm\'s length: the exercise, the set, the number and the time are the largest', async ({ page }) => {
  const sizes = () =>
    page.evaluate(() => {
      const found: [string, number][] = [];
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      while (walker.nextNode()) {
        const element = walker.currentNode.parentElement!;
        if (walker.currentNode.textContent!.trim() && element.checkVisibility() && !element.closest('script, style')) {
          found.push([element.closest('p, span, h1, div')!.textContent!, parseFloat(getComputedStyle(element).fontSize)]);
        }
      }
      return found.filter(([, size]) => size >= 30).sort((a, b) => b[1] - a[1]).map(([text]) => text);
    });
  await openApp(page, USERS.normal);
  await startWorkout(page);
  await expect.poll(sizes).toEqual(['5', 'Strict pull-up', 'Set 1 of 4']);
  await button(page, 'Complete set').click();
  await expect.poll(sizes).toEqual(['120', 'Strict pull-up', 'Set 2 of 4']);
  await button(page, 'Exit').click();
  await button(page, 'Leave without saving').click();
  await tabButton(page, 'Paths').click();
  await page.getByRole('button', { name: /Handstand/ }).filter({ visible: true }).click();
  await button(page, /Chest-to-Wall Line Hold/).click();
  await button(page, 'Train this step').click();
  await nothingHurts(page);
  await expect.poll(sizes).toEqual(['35s', 'Chest-to-Wall Line Hold', 'Set 1 of 4']);
});
