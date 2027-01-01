import { readFileSync } from 'node:fs';
import type { Locator } from '@playwright/test';
import type { CompletedSession } from '../src/types';
import { canFillStorage, choose, expect, fillStorage, levelForm, openApp, openProfile, savedState, tabButton, test } from './helpers';
import { USERS } from './users';

const goalTitles = (page: Parameters<typeof savedState>[0]) => savedState(page).then((state) => state?.challenges.map(({ title, currentValue }) => [title, currentValue]));

test('a backup from before step 3: every workout, record, goal and setting is there again', async ({ page }) => {
  const text = readFileSync('e2e/files/backup-before-step-3.json', 'utf8');
  const { state } = JSON.parse(text);
  expect([state.sessions.length, state.weightedPrs.length, state.challenges.length, state.theme, state.soundEnabled]).toEqual([7, 5, 3, 'night', false]);
  await openApp(page, { profile: USERS.new.profile });
  await openProfile(page);
  await choose(page, text);
  await expect(page.getByRole('dialog')).toContainText('Sam, 7 workouts, from');
  await page.getByRole('button', { name: 'Import', exact: true }).click();
  await expect(page.getByText('Backup imported')).toBeVisible();
  // The import puts the newest first.
  state.sessions.sort((a: CompletedSession, b: CompletedSession) => b.timestamp - a.timestamp);
  expect(await savedState(page)).toEqual(state);

  await page.reload();
  await expect(page.locator('html')).toHaveClass(/dark/);
  await tabButton(page, 'Progress').click();
  await expect(page.getByRole('button', { name: /^(Full Park Session|Heavy Iron & Steel|Skill Mastery Block).* min/ })).toHaveCount(7);
  for (const goal of state.challenges) await expect(page.getByRole('heading', { name: goal.title })).toBeVisible();
  await openProfile(page);
  await expect(page.getByRole('button', { name: 'Off' })).toHaveAttribute('aria-pressed', 'true');
});

test('goals: add, count, and removing asks first', async ({ page }) => {
  await openApp(page, { profile: USERS.new.profile });
  await tabButton(page, 'Progress').click();
  await page.getByRole('button', { name: 'New goal' }).click();
  await page.getByLabel('Target').fill('0');
  await page.getByRole('button', { name: 'Add goal' }).click();
  await expect(page.getByText('Give your goal a name.')).toBeVisible();
  await expect(page.getByText('Enter a whole number of 1 or more.')).toBeVisible();
  await page.getByLabel('Goal name').fill('Push-ups');
  await page.getByLabel('Target').fill('40');
  await page.getByRole('dialog').getByRole('button', { name: 'Skills' }).click();
  await page.getByRole('button', { name: 'Add goal' }).click();
  await expect(page.getByText('Goal added')).toBeVisible();
  expect((await savedState(page))?.challenges).toMatchObject([
    { title: 'Push-ups', targetValue: 40, currentValue: 0, unit: 'reps', deadlineLabel: 'Personal target', path: 'skills' },
  ]);

  const less = page.getByRole('button', { name: 'Push-ups: 5 less' });
  const more = page.getByRole('button', { name: 'Push-ups: 5 more' });
  await expect(less).toBeDisabled();
  for (let i = 0; i < 8; i++) await more.click();
  await expect(more).toBeDisabled();
  await expect(page.getByText('Done', { exact: true })).toBeVisible();
  await less.click();
  await expect.poll(() => goalTitles(page)).toEqual([['Push-ups', 35]]);

  await page.getByRole('button', { name: 'Remove Push-ups' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  expect(await goalTitles(page)).toEqual([['Push-ups', 35]]);
  await page.getByRole('button', { name: 'Remove Push-ups' }).click();
  await page.getByRole('button', { name: 'Remove the goal' }).click();
  await expect.poll(() => goalTitles(page)).toEqual([]);
});

test('a new user sees what will appear here, and a way to Today', async ({ page }) => {
  await openApp(page, USERS.new);
  await tabButton(page, 'Progress').click();
  await expect(page.getByText(/appear here after your first workout/)).toBeVisible();
  for (const name of ['Strength curve', 'Path balance', 'Recent workouts']) await expect(page.getByRole('heading', { name })).toHaveCount(0);
  await page.getByRole('button', { name: 'Go to Today' }).click();
  await expect(page.getByRole('heading', { name: 'Ready to train' })).toBeVisible();
});

test('the ten weeks and the chart say in words what they show', async ({ page }) => {
  await openApp(page, USERS.normal);
  await tabButton(page, 'Progress').click();
  await expect(page.getByRole('img', { name: 'you trained on 5 days. On 1 of them you did 2 or more workouts.' })).toBeVisible();
  await expect(page.getByRole('img', { name: /^Weighted pull-up: 3 records, from \+10 kg on .* to \+22\.5 kg/ })).toBeVisible();
  await page.getByRole('button', { name: 'Dip' }).click();
  await expect(page.getByRole('img', { name: /^Weighted dip: 1 record, \+30 kg/ })).toBeVisible();
});

test('with many records, the labels of the chart do not touch', async ({ page }) => {
  await openApp(page, USERS.heavy);
  await tabButton(page, 'Progress').click();
  const labels = page.locator('[data-at]').filter({ visible: true });
  const boxes = await labels.evaluateAll((all) =>
    all.map((label) => {
      const { left, right } = label.getBoundingClientRect();
      return { isValue: label.textContent!.startsWith('+'), left, right };
    }),
  );
  for (const isValue of [true, false]) {
    const row = boxes.filter((box) => box.isValue === isValue);
    expect(row.length).toBeGreaterThanOrEqual(3);
    row.sort((a, b) => a.left - b.left);
    for (const [index, { left }] of row.slice(1).entries()) expect(left - row[index]!.right).toBeGreaterThanOrEqual(7);
  }
});

test('profile: the numbers, the level form, and light and dark', async ({ page }) => {
  await openApp(page, USERS.normal);
  await openProfile(page);
  await expect(page.getByRole('heading', { name: 'Sam' })).toBeVisible();
  for (const text of ['80 kg', 'Weighted', /^Version \d/]) await expect(page.getByText(text, { exact: true }).filter({ visible: true })).not.toHaveCount(0);
  await page.getByRole('button', { name: 'Find your level' }).click();
  await expect(levelForm(page)).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(levelForm(page)).toHaveCount(0);
  await page.getByRole('button', { name: 'Off' }).click();
  await page.getByRole('button', { name: 'Dark' }).click();
  await expect.poll(async () => [(await savedState(page))?.theme, (await savedState(page))?.soundEnabled]).toEqual(['night', false]);
});

test('"Copied" only when it was copied', async ({ page }) => {
  await page.addInitScript(() => {
    const copied: string[] = [];
    Object.assign(window, { copied, refuse: true });
    navigator.clipboard.writeText = async (text) => {
      if ((window as unknown as { refuse: boolean }).refuse) throw new DOMException('no', 'NotAllowedError');
      copied.push(text);
    };
  });
  await openApp(page, USERS.normal);
  await openProfile(page);
  await page.getByRole('button', { name: 'Copy my numbers' }).click();
  await expect(page.getByText('could not be copied')).toBeVisible();
  await expect(page.getByText('Copied', { exact: true })).toHaveCount(0);
  await page.evaluate(() => Object.assign(window, { refuse: false }));
  await page.getByRole('button', { name: 'Copy my numbers' }).click();
  await expect(page.getByRole('button', { name: 'Copied' })).toBeVisible();
  await expect(page.getByText('could not be copied')).toHaveCount(0);
  expect(await page.evaluate(() => (window as unknown as { copied: string[] }).copied)).toEqual([
    'CaliLevel — Sam\nLevel 4 · Park Builder\nPull-ups: 10 strict | Dips: 15 strict\nWeighted record: +22.5 kg pull-up / +30 kg dip\nSkills unlocked: 3/18',
  ]);
});

test('delete all: a backup can be made first', async ({ page }) => {
  await openApp(page, USERS.normal);
  await openProfile(page);
  await page.getByRole('button', { name: 'Delete all my data' }).click();
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export a backup first' }).click();
  const file = JSON.parse(readFileSync(await (await download).path(), 'utf8'));
  expect(file.state.sessions.length).toBe(6);
  await expect(page.getByRole('dialog').getByText('The backup file was made.')).toBeVisible();
  expect((await savedState(page))?.sessions.length).toBe(6);
});

test('delete all: also the copy of damaged data', async ({ page }) => {
  await page.addInitScript(() => {
    if (localStorage.length === 0) localStorage.setItem('calilevel_state_v1', '{"profile":{"name":"Sam","calibrated":true},"sessions":"damaged"}');
  });
  await page.goto('/');
  const copies = () => page.evaluate(() => Object.keys(localStorage).filter((key) => key.includes('damaged')).length);
  await expect(page.getByText('Some of your saved data was damaged')).toBeVisible();
  expect(await copies()).toBe(1);
  await openProfile(page);
  await page.getByRole('button', { name: 'Delete all my data' }).click();
  await page.getByRole('button', { name: 'Delete everything' }).click();
  await expect(levelForm(page)).toBeVisible();
  expect(await copies()).toBe(0);
  await expect(page.getByText('Some of your saved data was damaged')).toHaveCount(0);
  expect((await savedState(page))?.profile.name).toBe('Athlete');
});

test('a failed save is said on the profile too', async ({ page }) => {
  await canFillStorage(page);
  await openApp(page, USERS.normal);
  await openProfile(page);
  await fillStorage(page, true);
  await page.getByRole('button', { name: 'Dark' }).click();
  await expect(page.getByRole('alert')).toBeInViewport();
});

test('back: closes what is open, then goes to Today', async ({ page }) => {
  await openApp(page, USERS.normal);
  await tabButton(page, 'Progress').click();
  await openProfile(page);
  await page.getByRole('button', { name: 'Delete all my data' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Profile' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('heading', { name: 'Your progress' })).toBeVisible();
  await openProfile(page);
  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Your progress' })).toBeVisible();
});

test('each tab keeps its place, and what is open in it', async ({ page }) => {
  await openApp(page, USERS.heavy);
  // A finger does not scroll the page before it touches a tab. `click()` may.
  const tap = async (button: Locator) => {
    const box = (await button.boundingBox())!;
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  };
  const top = () => page.evaluate(() => Math.round(window.scrollY));
  await page.evaluate(() => window.scrollTo(0, 300));
  await tap(tabButton(page, 'Progress'));
  await expect.poll(top).toBe(0);
  const row = page.getByRole('button', { name: /Skill Mastery Block/ }).nth(4);
  await row.click();
  await page.evaluate(() => window.scrollTo(0, 2500));
  await tap(tabButton(page, 'Paths'));
  await expect.poll(top).toBe(0);
  await tap(tabButton(page, 'Today'));
  await expect.poll(top).toBe(300);
  await tap(tabButton(page, 'Progress'));
  await expect.poll(top).toBe(2500);
  await expect(row).toHaveAttribute('aria-expanded', 'true');
  await tap(page.getByRole('button', { name: 'Profile' }));
  await expect.poll(top).toBe(0);
  await page.keyboard.press('Escape');
  await expect.poll(top).toBe(2500);
});
