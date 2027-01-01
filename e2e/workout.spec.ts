import { canFillStorage, completeSet, expect, expectNoSidewaysScroll, fillStorage, openApp, savedState, savedWorkout, skipToSummary, startWorkout, tabButton, test } from './helpers';

test('a workout from the first set to the summary, and then it is in the history', async ({ page }) => {
  await openApp(page);
  await startWorkout(page);
  for (let set = 1; set < 18; set++) {
    await expect(page.getByText(`${set - 1} / 18 sets`)).toBeVisible();
    await completeSet(page);
  }
  await page.getByRole('button', { name: 'Finish workout' }).click();
  await expect(page.getByRole('heading', { name: 'Work done.' })).toBeVisible();
  await expect(page.getByText('saved to your history')).toBeVisible();
  await expect(page.getByText('+125', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Back to Today' }).click();
  await expect(page.getByText('Workout saved · +125 XP')).toBeVisible();

  await tabButton(page, 'Progress').click();
  await page.getByRole('button', { name: /Full Park Session/ }).click();
  await expect(page.getByText('Weighted Pull-Up').filter({ visible: true })).toBeVisible();
  const state = await savedState(page);
  expect([state?.sessions.length, state?.sessions[0]?.totalSetsCompleted, state?.profile.xp]).toEqual([1, 18, 1385]);
  expect(await savedWorkout(page)).toBeNull();
});

test('closed during a workout: continue, finish, once in the history', async ({ page, context }) => {
  await openApp(page);
  await startWorkout(page);
  expect(await savedWorkout(page)).toBeNull();
  await completeSet(page);
  await page.getByRole('button', { name: 'Increase reps' }).click();
  await completeSet(page);
  await page.close();

  const again = await context.newPage();
  await again.goto('/');
  await expect(again.getByText('Your workout is not finished')).toBeVisible();
  await expect(again.getByText('2 of 18 sets done')).toBeVisible();
  await again.getByRole('button', { name: 'Continue' }).click();
  await expect(again.getByText('2 / 18 sets')).toBeVisible();
  await skipToSummary(again);
  await again.reload();
  await expect(tabButton(again, 'Today')).toBeVisible();
  const state = await savedState(again);
  expect(state?.sessions.map(({ totalSetsCompleted, exercises }) => [totalSetsCompleted, exercises[0]?.bestValue])).toEqual([[2, 6]]);
  expect(await savedWorkout(again)).toBeNull();
});

test('a workout that was not finished can be saved or deleted', async ({ page }) => {
  await openApp(page);
  await startWorkout(page);
  await completeSet(page);
  await page.reload();
  await page.getByRole('button', { name: 'Save the sets I did' }).click();
  await expect(page.getByText(/^Workout saved/)).toBeVisible();

  await startWorkout(page);
  await completeSet(page);
  await page.reload();
  await page.getByRole('button', { name: 'Delete' }).click();
  expect(await savedWorkout(page)).not.toBeNull();
  await page.getByRole('button', { name: 'Tap again to delete' }).click();
  await expect(tabButton(page, 'Today')).toBeVisible();
  expect([(await savedState(page))?.sessions.length, await savedWorkout(page)]).toEqual([1, null]);
});

test('a workout that cannot be saved says so, and can be saved later', async ({ page }) => {
  await canFillStorage(page);
  await openApp(page);
  await startWorkout(page);
  await completeSet(page);
  await fillStorage(page, true);
  await completeSet(page);
  await expect(page.getByText('Your sets are not saved yet')).toBeVisible();
  await skipToSummary(page);
  await expect(page.getByText('saved to your history')).toHaveCount(0);
  await expectNoSidewaysScroll(page);
  await page.getByRole('button', { name: 'Back to Today' }).click();
  await expect(page.getByRole('alert')).toBeInViewport();
  expect((await savedState(page))?.sessions).toEqual([]);

  await fillStorage(page, false);
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByText('Everything is saved')).toBeVisible();
  await expect(page.getByRole('alert')).toHaveCount(0);
  expect((await savedState(page))?.sessions.length).toBe(1);
});

test('weighted: it starts at 5 kg, and goes up only when every rep was done', async ({ page }) => {
  await openApp(page, { profile: { focus: 'weighted' } });
  await expect(page.getByText('5×5 · +5 kg')).toHaveCount(2);
  for (const missed of [false, true]) {
    await startWorkout(page);
    for (let set = 0; set < 10; set++) {
      if (missed && set === 2) await page.getByRole('button', { name: 'Decrease reps' }).click();
      await completeSet(page);
    }
    await skipToSummary(page);
    await page.getByRole('button', { name: 'Back to Today' }).click();
    await expect(page.getByText('5×5 · +7.5 kg')).toHaveCount(missed ? 1 : 2);
  }
  await expect(page.getByText('5×5 · +10 kg')).toHaveCount(1);
});

test('no dip yet: the easier version', async ({ page }) => {
  await openApp(page, { profile: { maxDips: 0, training: 'bodyweight' } });
  await startWorkout(page);
  await page.getByRole('button', { name: 'Skip exercise' }).click();
  await expect(page.getByRole('heading', { name: 'Parallel Dip (easier)' })).toBeVisible();
  await expect(page.getByText('Band-assisted dip.')).toBeVisible();
});
