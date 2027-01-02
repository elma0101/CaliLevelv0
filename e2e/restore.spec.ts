/** The data of the phone cannot be read: the app starts again with a backup file, and the broken database stays. */
import { readFileSync } from 'node:fs';
import type { Page } from '@playwright/test';
import type { CompletedSession } from '../src/types';
import { FakePhone } from '../src/test/fakePhone';
import { choose, completeSet, expect, openApp, openProfile, savedState, startWorkout, tabButton, test } from './helpers';
import { connect } from './phone';

const BACKUP = readFileSync('e2e/files/backup-before-step-5.json', 'utf8');
const WORKOUTS = JSON.parse(BACKUP).state.sessions.length as number;
const count = (phone: FakePhone, database: string) => phone.databases.get(database)!.prepare('select count(*) as total from workouts').get()!.total;

/** An app with one workout that is running, whose database then does not open any more. */
async function breakDatabase(page: Page, phone: FakePhone): Promise<void> {
  await connect(page, phone);
  await openApp(page);
  await startWorkout(page);
  await completeSet(page);
  await restart(page, phone);
}
const broken: FakePhone['around'] = async (call, name, options) => {
  if (name === 'CapacitorSQLite.open' && options.database === 'calilevel') throw new Error('file is not a database');
  return call();
};
async function restart(page: Page, phone: FakePhone): Promise<void> {
  phone.close();
  phone.around = broken;
  await page.reload();
}
const unread = (page: Page) => page.getByText('Your training data could not be read');
const startAgain = (page: Page) => page.getByRole('dialog').getByRole('button', { name: 'Start again' }).click();

test('it says what will be replaced, starts again, and never touches the broken database', async ({ page }) => {
  const phone = new FakePhone();
  await breakDatabase(page, phone);
  await expect(unread(page)).toBeVisible();
  const before = phone.databases.get('calilevel')!.prepare('select * from rest').all();
  await choose(page, '{"app":"other"}');
  await expect(page.getByText('This is not a backup file of this app. Nothing was changed.')).toBeVisible();
  await choose(page, BACKUP);
  const sheet = page.getByRole('dialog');
  await expect(sheet).toContainText(`Sam, ${WORKOUTS - 1} workouts, from`);
  await expect(sheet).toContainText('will not be in the app');
  await expect(sheet).toContainText('is not deleted');
  await sheet.getByRole('button', { name: 'Cancel' }).click();
  expect([...phone.databases.keys()]).toEqual(['calilevel']);
  await choose(page, BACKUP);
  await startAgain(page);
  await expect(tabButton(page, 'Today')).toBeVisible();
  expect(count(phone, 'calilevel_2')).toBe(WORKOUTS);

  // It is the database from now on, also when the old one can be read again.
  await restart(page, phone);
  phone.around = (call) => call();
  await expect(tabButton(page, 'Today')).toBeVisible();
  await openProfile(page);
  await page.getByRole('button', { name: 'Dark' }).click();
  await page.reload();
  await expect(tabButton(page, 'Today')).toBeVisible();
  expect(count(phone, 'calilevel_2')).toBe(WORKOUTS);
  expect(phone.databases.get('calilevel')!.prepare('select * from rest').all()).toEqual(before);
});

test('the new one breaks too: the next one is used, and both stay', async ({ page }) => {
  const phone = new FakePhone();
  await breakDatabase(page, phone);
  await choose(page, BACKUP);
  await startAgain(page);
  await expect(tabButton(page, 'Today')).toBeVisible();
  phone.close();
  phone.around = async (call, name, options) => {
    if (name === 'CapacitorSQLite.open' && options.database !== 'calilevel_3') throw new Error('file is not a database');
    return call();
  };
  await page.reload();
  await choose(page, BACKUP);
  await startAgain(page);
  await expect(tabButton(page, 'Today')).toBeVisible();
  expect([...phone.databases.keys()]).toEqual(['calilevel', 'calilevel_2', 'calilevel_3']);
});

test('a full phone: it says so, and nothing is changed', async ({ page }) => {
  const phone = new FakePhone();
  await breakDatabase(page, phone);
  await expect(unread(page)).toBeVisible();
  phone.around = async (call, name, options) => {
    if (name === 'CapacitorSQLite.executeSet') throw new Error('disk full');
    return broken(call, name, options);
  };
  await choose(page, BACKUP);
  await startAgain(page);
  await expect(page.getByText('The app could not start again with this file. Nothing was changed.')).toBeVisible();
  phone.close();
  await page.reload();
  // The old database works again: everything is there.
  await expect(page.getByText('Your workout is not finished')).toBeVisible();
});

test('closed at every moment: the app is as before, or has the whole backup', async ({ page }) => {
  test.slow();
  const phone = new FakePhone();
  await breakDatabase(page, phone);
  const seen = new Set<string>();
  for (let moment = 1; seen.size < 2 || !seen.has('new'); moment++) {
    await expect(unread(page)).toBeVisible();
    let n = 0;
    let isClosed = () => {};
    const closed = new Promise<void>((resolve) => (isClosed = resolve));
    await choose(page, BACKUP);
    const sheet = page.getByRole('dialog');
    await expect(sheet).toBeVisible();
    const after = moment % 2 === 0;
    phone.around = async (call, name, options) => {
      const now = ++n === Math.ceil(moment / 2);
      if (now && after) await broken(call, name, options);
      if (now) isClosed();
      return n >= Math.ceil(moment / 2) ? new Promise(() => undefined) : broken(call, name, options);
    };
    await startAgain(page);
    await closed;
    await restart(page, phone);
    const today = tabButton(page, 'Today');
    await expect(unread(page).or(today)).toBeVisible();
    const isNew = await today.isVisible();
    seen.add(isNew ? 'new' : 'as before');
    if (isNew) expect(count(phone, 'calilevel_2')).toBe(WORKOUTS);
    expect(moment).toBeLessThan(60);
  }
  expect([...seen].sort()).toEqual(['as before', 'new']);
});

test('a backup from before step 5: everything is there', async ({ page }) => {
  await openApp(page);
  await openProfile(page);
  await choose(page, BACKUP);
  await page.getByRole('button', { name: 'Import', exact: true }).click();
  await expect(page.getByText('Backup imported')).toBeVisible();
  const { state } = JSON.parse(BACKUP);
  // The import puts the newest first.
  state.sessions.sort((a: CompletedSession, b: CompletedSession) => b.timestamp - a.timestamp);
  expect(await savedState(page)).toEqual(state);
});
