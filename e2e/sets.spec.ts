/** What of a workout is in the history: every set, on the right day, and nothing when nothing was done. */
import { readFileSync } from 'node:fs';
import type { Page } from '@playwright/test';
import type { CompletedSession } from '../src/types';
import { localDate } from '../src/utils/date';
import { WORKOUT_KEY } from '../src/utils/storageKeys';
import { choose, completeSet, expect, openApp, openProfile, pathButton, savedState, savedWorkout, skipToSummary, startWorkout, tabButton, test } from './helpers';
import { USERS } from './users';

const backToToday = (page: Page) => page.getByRole('button', { name: 'Back to Today' }).click();
const row = (page: Page, name: string) => page.getByRole('listitem').filter({ hasText: name });

test('5, 4, 3 and 2 reps are 5, 4, 3 and 2 in the history, also after a restart', async ({ page }) => {
  await openApp(page, { profile: { maxDips: 0 } });
  await startWorkout(page);
  for (const fewer of [0, 1, 2, 3]) {
    for (let i = 0; i < fewer; i++) await page.getByRole('button', { name: 'Decrease reps' }).click();
    await completeSet(page);
  }
  await completeSet(page);
  await page.getByRole('button', { name: 'Increase weight' }).click();
  await completeSet(page);
  await page.getByRole('button', { name: 'Skip exercise' }).click();
  await completeSet(page);
  await skipToSummary(page);
  await backToToday(page);
  await page.reload();
  await tabButton(page, 'Progress').click();
  await page.getByRole('button', { name: /Full Park Session/ }).click();
  await expect(row(page, 'Strict pull-up')).toContainText('5 · 4 · 3 · 2 reps');
  await expect(row(page, 'Weighted Pull-Up')).toContainText(/5 reps \(\+5 kg\)\s*5 reps \(\+7\.5 kg\)/);
  await expect(row(page, 'Parallel Dip (easier)')).toContainText('6 reps');

  const { sets, timestamp } = (await savedState(page))!.sessions[0]!;
  expect(sets!.map(({ exerciseId, easier, reps, addedKg, bodyweightKg }) => [exerciseId, easier, reps, addedKg, bodyweightKg])).toEqual([
    ...[5, 4, 3, 2].map((reps) => ['strict-pull-up', undefined, reps, undefined, 80]),
    ['weighted-pull-up', undefined, 5, 5, 80],
    ['weighted-pull-up', undefined, 5, 7.5, 80],
    ['parallel-bar-dip', true, 6, undefined, 80],
  ]);
  const times = sets!.map(({ doneAt }) => doneAt!);
  expect(times).toEqual([...times].sort());
  expect(times.at(-1)).toBeLessThanOrEqual(timestamp);
});

test('a backup from before step 4: everything is there, and no set is invented', async ({ page }) => {
  const text = readFileSync('e2e/files/backup-before-step-4.json', 'utf8');
  const { state } = JSON.parse(text);
  expect([state.sessions.length, state.weightedPrs.length, state.challenges.length, state.sessions[1].totalSetsCompleted]).toEqual([11, 5, 3, 0]);
  await openApp(page, { profile: USERS.new.profile });
  await openProfile(page);
  await choose(page, text);
  await expect(page.getByRole('dialog')).toContainText('Sam, 10 workouts, from');
  await page.getByRole('button', { name: 'Import', exact: true }).click();
  await expect(page.getByText('Backup imported')).toBeVisible();
  const saved = (await savedState(page))!;
  // The import puts the newest first.
  state.sessions.sort((a: CompletedSession, b: CompletedSession) => b.timestamp - a.timestamp);
  expect(saved).toEqual(state);

  await page.reload();
  await tabButton(page, 'Progress').click();
  // The empty one is still in the list. It is not counted.
  await expect(page.getByText('Workouts', { exact: true }).locator('..')).toContainText('10');
  await expect(page.getByRole('button', { name: /Full Park Session.* 0 sets/ })).toHaveCount(1);
  await page.getByRole('button', { name: /Full Park Session.* 5 sets/ }).click();
  await expect(row(page, 'Strict pull-up')).toContainText('4 sets · 5 reps');
});

test('sets saved by the test version get the joined ids, on the phone and from a backup', async ({ page }) => {
  const [session] = USERS.normal.sessions!;
  const sets = ['pull-up', 'circuit-dip'].map((exerciseId) => ({ exerciseId, name: 'Pull-Up', reps: 5, planned: { sets: 4 } }));
  const ids = async () => (await savedState(page))!.sessions.map((each) => each.sets!.map(({ exerciseId }) => exerciseId));
  await openApp(page, { sessions: [{ ...session!, sets }] });
  await openProfile(page);
  await page.getByRole('button', { name: 'Dark' }).click();
  await expect.poll(ids).toEqual([['strict-pull-up', 'parallel-bar-dip']]);
  const state = { ...(await savedState(page))!, challenges: [], soundEnabled: true, sessions: [{ ...session!, id: 'other', sets }] };
  await choose(page, JSON.stringify({ app: 'calilevel', format: 1, state }));
  await page.getByRole('button', { name: 'Import', exact: true }).click();
  await expect.poll(ids).toEqual(Array(2).fill(['strict-pull-up', 'parallel-bar-dip']));
});

test('a workout that the version before did not finish goes on, and is saved with its sets', async ({ page }) => {
  const workout = readFileSync('e2e/files/workout-before-step-4.json', 'utf8');
  await page.addInitScript(([key, value]) => {
    if (!sessionStorage.getItem('given')) localStorage.setItem(key!, value!);
    sessionStorage.setItem('given', 'yes');
  }, [WORKOUT_KEY, workout]);
  await openApp(page).catch(() => undefined);
  await expect(page.getByText('3 of 18 sets done')).toBeVisible();
  await page.getByRole('button', { name: 'Continue' }).click();
  await completeSet(page);
  await skipToSummary(page);
  await backToToday(page);
  const [session] = (await savedState(page))!.sessions;
  expect(session!.sets!.map(({ exerciseId, reps, doneAt }) => [exerciseId, reps, doneAt === undefined])).toEqual([
    ['strict-pull-up', 4, true],
    ['strict-pull-up', 5, true],
    ['weighted-pull-up', 5, true],
    ['weighted-pull-up', 5, false],
  ]);
});

test('every exercise skipped: nothing is saved, and the app says so', async ({ page }) => {
  await openApp(page, USERS.normal);
  const before = await savedState(page);
  await startWorkout(page);
  for (let i = 0; i < 5; i++) await page.getByRole('button', { name: 'Skip exercise' }).click();
  await expect(page.getByText('No set done, so nothing was saved.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Start workout' })).toBeVisible();
  await expect(page.getByText('Work done.')).toHaveCount(0);
  expect([await savedState(page), await savedWorkout(page)]).toEqual([before, null]);
  await page.reload();
  await expect(tabButton(page, 'Today')).toBeVisible();
});

test('an old empty workout is not in the number of workouts, the ten weeks or the week', async ({ page }) => {
  const [session] = USERS.normal.sessions!;
  await openApp(page, { ...USERS.normal, sessions: [{ ...session!, id: 'empty', date: localDate(new Date()), totalSetsCompleted: 0, exercises: [], sets: undefined }, session!] });
  const now = page.getByRole('button', { name: /, now$/ });
  await expect(now).toBeVisible();
  await expect(now).not.toHaveAccessibleName(/trained/);
  await tabButton(page, 'Progress').click();
  await expect(page.getByText('Workouts', { exact: true }).locator('..')).toContainText('1');
  await expect(page.getByRole('img', { name: 'In the last ten weeks you trained on 1 day.' })).toBeVisible();
  await expect(page.getByRole('button', { name: /Full Park Session/ })).toHaveCount(2);
});

for (const [zone, time] of [
  ['Asia/Tokyo', '2027-03-10T23:50:00+09:00'],
  ['America/Los_Angeles', '2027-03-10T23:50:00-08:00'],
  ['Asia/Tokyo', '2027-03-10T00:10:00+09:00'],
] as const) {
  test.describe(`${zone}, ${time}`, () => {
    test.use({ timezoneId: zone });
    test('a workout and a record have the day of the phone, and the workout the day when it started', async ({ page }) => {
      await page.clock.install({ time: new Date(time) });
      await openApp(page, { profile: { training: 'bodyweight' } });
      await startWorkout(page);
      await completeSet(page);
      await page.clock.fastForward('20:00');
      await completeSet(page);
      await skipToSummary(page);
      await backToToday(page);
      // The app was open at midnight: Today is the day on the phone now.
      const now = time.includes('T23') ? 11 : 10;
      await expect(page.getByRole('button', { pressed: true }).filter({ hasText: String(now) })).toBeVisible();
      await expect(page.getByRole('button', { name: /10.*trained|trained.*10/i })).toBeVisible();
      await tabButton(page, 'Paths').click();
      await pathButton(page, 'Weighted').click();
      await page.getByRole('button', { name: /^Log record/ }).click();
      await expect.poll(async () => (await savedState(page))?.weightedPrs.map(({ date }) => date)).toEqual([`2027-03-${now}`]);
      expect((await savedState(page))?.sessions.map(({ date, sets }) => [date, sets?.length])).toEqual([['2027-03-10', 2]]);
      await tabButton(page, 'Progress').click();
      await expect(page.getByRole('button', { name: /Full Park Session.*Mar 10/ })).toBeVisible();
      await expect(page.getByRole('img', { name: 'In the last ten weeks you trained on 1 day.' })).toBeVisible();
    });
  });
}
