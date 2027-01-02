/** Does anything hurt today? What changes, what is kept, and where it never appears. */
import { readFileSync } from 'node:fs';
import type { Page } from '@playwright/test';
import { choose, closeLevelForm, completeSet, expect, itHurts, nothingHurts, openApp, openProfile, savedState, savedWorkout, skipToSummary, startWorkout, tabButton, test } from './helpers';
import { localDate } from '../src/utils/date';
import { USERS } from './users';

const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name, exact: typeof name === 'string' }).filter({ visible: true }).last();
/** A button that does nothing in its first 0.8 seconds. */
async function press(page: Page, name: string): Promise<void> {
  await expect(button(page, name)).toBeVisible();
  await page.clock.fastForward(800);
  await button(page, name).click();
}
const answer = (page: Page, joint: string, level: string) => page.getByRole('group', { name: joint }).getByRole('button', { name: level }).click();
const change = (page: Page, name: string) => page.getByRole('listitem').filter({ has: page.getByRole('heading', { name, exact: true }) });

/** The first step of the muscle-up: its exercises have an approved list of joints. */
async function trainBase(page: Page): Promise<void> {
  await tabButton(page, 'Paths').click();
  await button(page, /Base.*3 exercises/).click();
  await button(page, 'Train this step').click();
}

test('nothing hurts: one tap, and a double tap on Start workout does not answer', async ({ page }) => {
  await openApp(page);
  await page.getByRole('button', { name: 'Start workout' }).click();
  await expect(page.getByRole('heading', { name: 'Does anything hurt today?' })).toBeVisible();
  await button(page, 'Nothing hurts').click({ force: true });
  await expect(page.getByRole('heading', { name: 'Does anything hurt today?' })).toBeVisible();
  // Nothing of the app is behind it.
  await expect(page.getByRole('navigation')).toHaveCount(0);
  await nothingHurts(page);
  await expect(page.getByText('0 / 18 sets')).toBeVisible();
  await completeSet(page);
  expect(JSON.parse((await savedWorkout(page))!).pain).toEqual({ elbow: 0, shoulder: 0, wrist: 0 });
});

test('back goes one step back, and then to where the workout was started', async ({ page }) => {
  await openApp(page);
  await trainBase(page);
  await press(page, 'Something hurts');
  await answer(page, 'Elbows', '2 Clearly');
  await press(page, 'Continue');
  await expect(page.getByRole('heading', { name: 'Your workout today' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('group', { name: 'Elbows' }).getByRole('button', { name: '2 Clearly' })).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await expect(button(page, 'Train this step')).toBeVisible();
  expect(await savedWorkout(page)).toBeNull();
});

test('a little: one set fewer, a full workout with all its XP, and the answers are in the history and the backup', async ({ page }) => {
  await openApp(page);
  await trainBase(page);
  await press(page, 'Something hurts');
  await answer(page, 'Shoulders', '1 A little');
  await press(page, 'Continue');
  await expect(change(page, 'Strict pull-up')).toContainText('One set fewer: 3 instead of 4');
  await expect(change(page, 'Strict pull-up')).toContainText('Shoulders: 1 A little');
  await expect(page.getByRole('listitem').filter({ hasText: 'Hollow body hold' })).toBeVisible();
  await expect(page.getByText('no approved list')).toHaveCount(0);
  await expect(page.getByText(/see a doctor/)).toHaveCount(0);
  await press(page, 'Start workout');
  // 1 + 2 + 3 + 3 + 3 + 1
  await expect(page.getByText('0 / 13 sets')).toBeVisible();
  await expect(page.getByText('One set fewer today.')).toBeVisible();
  const done = page.getByRole('heading', { name: 'Work done.' });
  while (!(await done.isVisible())) {
    await page.clock.fastForward(800);
    await button(page, /^(Complete set|Finish workout|Skip rest.*)$/).click();
  }
  await expect(page.getByText('+70', { exact: true })).toBeVisible();
  const [session] = (await savedState(page))!.sessions;
  expect([session!.pain, session!.totalSetsCompleted]).toEqual([{ elbow: 0, shoulder: 1, wrist: 0 }, 13]);

  await press(page, 'Back to Today');
  await openProfile(page);
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export a backup' }).click();
  const text = readFileSync(await (await download).path(), 'utf8');
  expect(JSON.parse(text).state.sessions[0].pain).toEqual(session!.pain);
  await page.getByRole('button', { name: 'Delete all my data' }).click();
  await page.getByRole('button', { name: 'Delete everything' }).click();
  await closeLevelForm(page);
  await choose(page, text);
  await page.getByRole('button', { name: 'Import', exact: true }).click();
  await expect.poll(async () => (await savedState(page))!.sessions[0]?.pain).toEqual(session!.pain);
});

test('clearly and strongly: left out, and the sentence about the doctor', async ({ page }) => {
  await openApp(page);
  await trainBase(page);
  await press(page, 'Something hurts');
  await answer(page, 'Elbows', '2 Clearly');
  await answer(page, 'Wrists', '3 Strongly');
  await press(page, 'Continue');
  await expect(change(page, 'Strict pull-up')).toContainText('Left out today');
  await expect(change(page, 'Wrist rocks')).toContainText('Wrists: 3 Strongly');
  await expect(page.getByText('Rest this joint and see a doctor or physiotherapist before you train it again.')).toHaveCount(1);
  await press(page, 'Start workout');
  await expect(page.getByText('0 / 7 sets')).toBeVisible();
});

test('nothing is left: no workout is offered', async ({ page }) => {
  await openApp(page, { profile: { focus: 'weighted' } });
  await page.getByRole('button', { name: 'Start workout' }).click();
  await press(page, 'Something hurts');
  await answer(page, 'Wrists', '2 Clearly');
  await press(page, 'Continue');
  await expect(page.getByText('No exercise is left for today')).toBeVisible();
  await expect(page.getByText('no approved list of joints')).toBeVisible();
  await expect(button(page, 'Start workout')).toHaveCount(0);
  await page.clock.fastForward(800);
  await button(page, 'Back').click();
  await expect(tabButton(page, 'Today')).toBeVisible();
});

/** Base, at the strict pull-up: 2 + 2 sets of the warm-up are done. */
async function atThePullUp(page: Page): Promise<void> {
  await trainBase(page);
  await press(page, 'Nothing hurts');
  for (let i = 0; i < 4; i++) await press(page, 'Complete set');
  await expect(page.getByText('Set 1 of 4')).toBeVisible();
}

test('it hurts: the exercise ends, its joint counts for what is left and for the whole day', async ({ page }) => {
  await openApp(page);
  await atThePullUp(page);
  await completeSet(page);
  await button(page, 'Skip exercise').click();
  const sheet = page.getByRole('dialog');
  await expect(sheet).toContainText('Any sharp pain ends the exercise for that day.');
  await page.keyboard.press('Escape');
  await expect(page.getByText('Set 2 of 4')).toBeVisible();
  await itHurts(page, 'Elbows');

  await expect(change(page, 'Parallel-bar dip')).toContainText('Left out today');
  await expect(change(page, 'Parallel-bar dip')).toContainText('Elbows: It hurt in this workout');
  await expect(page.getByRole('listitem')).toHaveText([/Parallel-bar dip/, 'Hollow body hold', 'Band external rotation']);
  // Closed here: it is saved already.
  await page.reload();
  await button(page, 'Continue').click();
  await expect(page.getByRole('heading', { name: 'Hollow body hold' })).toBeVisible();
  // 5 are done, and 3 + 2 are left. What was left out is not missing.
  await expect(page.getByText('5 / 10 sets')).toBeVisible();
  await skipToSummary(page);
  await press(page, 'Back to Today');
  const [session] = (await savedState(page))!.sessions;
  expect([session!.pain, session!.sets!.length]).toEqual([{ elbow: 2, shoulder: 0, wrist: 0, ended: ['strict-pull-up'] }, 5]);

  // Another workout of this day, and nobody has to remember it.
  await trainBase(page);
  await press(page, 'Nothing hurts');
  await expect(change(page, 'Strict pull-up')).toContainText('It hurt in a workout earlier today');
  await expect(change(page, 'Parallel-bar dip')).toContainText('Elbows: It hurt in a workout earlier today');
  await page.keyboard.press('Escape');
  await press(page, 'Something hurts');
  const elbows = page.getByRole('group', { name: 'Elbows' });
  await expect(elbows.getByRole('button', { name: '2 Clearly' })).toHaveAttribute('aria-pressed', 'true');
  await expect(elbows.getByRole('button', { name: '1 A little' })).toBeDisabled();
  await press(page, 'Continue');
  await press(page, 'Start workout');
  await expect(page.getByText('0 / 9 sets')).toBeVisible();
  // And on the next day it is a question again.
  await page.clock.setSystemTime(Date.now() + 26 * 3600_000);
  await button(page, 'Exit').click();
  await button(page, 'Leave without saving').click();
  await trainBase(page);
  await nothingHurts(page);
  await expect(page.getByText('0 / 17 sets')).toBeVisible();
});

test('it hurts in the elbows at the strict pull-up: no weighted pull-up after it', async ({ page }) => {
  await openApp(page);
  await startWorkout(page);
  await completeSet(page);
  await itHurts(page, 'Elbows');
  await expect(change(page, 'Weighted Pull-Up')).toContainText('Left out today');
  await expect(page.getByText('No exercise is left for today.')).toBeVisible();
  // It is in the history already.
  await expect.poll(async () => (await savedState(page))!.sessions.length).toBe(1);
  await press(page, 'Continue');
  await expect(page.getByRole('heading', { name: 'Work done.' })).toBeVisible();
  await expect(page.getByText('+125', { exact: true })).toBeVisible();
});

test('it hurts before a set is done: no workout is saved, and the day knows it', async ({ page }) => {
  await openApp(page);
  await startWorkout(page);
  await itHurts(page, 'Elbows');
  await press(page, 'Continue');
  await expect(page.getByText('No set done, so nothing was saved.')).toBeVisible();
  expect((await savedState(page))!.sessions).toEqual([]);
  await page.reload();
  await page.getByRole('button', { name: 'Start workout' }).click();
  await press(page, 'Nothing hurts');
  await expect(page.getByText('No exercise is left for today, so there is no workout to start.')).toBeVisible();
});

test('it hurts somewhere else: the workout ends, its sets are saved, and the day is over', async ({ page }) => {
  await openApp(page);
  await startWorkout(page);
  await completeSet(page);
  await itHurts(page, 'Somewhere else');
  const stop = page.getByText('Stop for today. If it does not go away, see a doctor or physiotherapist.');
  await expect(stop).toBeVisible();
  const [session] = (await savedState(page))!.sessions;
  expect([session!.sets!.length, session!.pain]).toEqual([1, { elbow: 0, shoulder: 0, wrist: 0, ended: ['strict-pull-up'], elsewhere: true }]);
  await press(page, 'Continue');
  await press(page, 'Back to Today');
  await page.getByRole('button', { name: 'Start workout' }).click();
  await expect(stop).toBeVisible();
  await expect(button(page, 'Nothing hurts')).toHaveCount(0);
  await press(page, 'Back');
  await expect(page.getByRole('button', { name: 'Start workout' })).toBeVisible();
});

test('two quick taps on "It hurts" choose no place', async ({ page }) => {
  await openApp(page);
  await startWorkout(page);
  await button(page, 'Skip exercise').click();
  await button(page, 'It hurts').click();
  const last = page.getByRole('dialog').getByRole('button', { name: 'Somewhere else' });
  await last.click({ force: true });
  await expect(last).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByText('Set 1 of 4')).toBeVisible();
  expect((await savedState(page))!.hurtToday).toBeUndefined();
});

test('what hurts is never in the numbers that are shared', async ({ page }) => {
  await page.addInitScript(() => {
    navigator.clipboard.writeText = async (text) => void Object.assign(window, { copied: text });
  });
  const sessions = USERS.normal.sessions!.map((session) => ({ ...session, pain: { elbow: 3 as const, shoulder: 2 as const, wrist: 1 as const, ended: ['strict-pull-up'] } }));
  await openApp(page, { ...USERS.normal, sessions, hurtToday: { date: localDate(new Date()), joints: ['elbow'], ended: ['strict-pull-up'], elsewhere: true } });
  await openProfile(page);
  await page.getByRole('button', { name: 'Copy my numbers' }).click();
  await expect(page.getByRole('button', { name: 'Copied' })).toBeVisible();
  expect(await page.evaluate(() => (window as unknown as { copied: string }).copied)).toBe(
    'CaliLevel — Sam\nLevel 4 · Park Builder\nPull-ups: 10 strict | Dips: 15 strict\nWeighted record: +22.5 kg pull-up / +30 kg dip\nSkills unlocked: 3/18',
  );
});
