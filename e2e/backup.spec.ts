import { readFile } from 'node:fs/promises';
import type { Page } from '@playwright/test';
import { choose, completeSet, expect, levelForm, openApp, openProfile, savedState, skipToSummary, startWorkout, test } from './helpers';

async function exportBackup(page: Page): Promise<string> {
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export a backup' }).click();
  await expect(page.getByText('The backup file was made.')).toBeVisible();
  expect((await download).suggestedFilename()).toMatch(/^calilevel-backup-\d{4}-\d\d-\d\d\.json$/);
  return readFile(await (await download).path(), 'utf8');
}

test('export, delete all, import: everything is back', async ({ page }) => {
  await openApp(page);
  await startWorkout(page);
  await completeSet(page);
  await skipToSummary(page);
  await page.getByRole('button', { name: 'Back to Today' }).click();
  await openProfile(page);
  await expect(page.getByText('Last backup: never')).toBeVisible();
  const file = await exportBackup(page);
  const { lastBackup, ...before } = (await savedState(page))!;
  expect(lastBackup).toBeTruthy();

  await page.getByRole('button', { name: 'Delete all my data' }).click();
  await expect(page.getByRole('dialog')).toContainText('cannot be undone');
  await page.getByRole('button', { name: 'Cancel' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  expect((await savedState(page))?.sessions.length).toBe(1);
  await page.getByRole('button', { name: 'Delete all my data' }).click();
  await page.getByRole('button', { name: 'Delete everything' }).click();
  await expect(levelForm(page)).toBeVisible();
  await page.keyboard.press('Escape');
  const empty = await savedState(page);
  expect([empty?.sessions, empty?.profile.xp]).toEqual([[], 0]);

  await choose(page, file);
  await expect(page.getByText('Import this backup?')).toBeVisible();
  await page.getByRole('button', { name: 'Cancel' }).click();
  expect(await savedState(page)).toEqual(empty);

  await choose(page, file);
  await page.getByRole('button', { name: 'Import', exact: true }).click();
  await expect(page.getByText('Backup imported')).toBeVisible();
  expect(await savedState(page)).toEqual(before);
});

test('a bad file is refused, and nothing changes', async ({ page }) => {
  await openApp(page);
  await openProfile(page);
  const good = JSON.parse(await exportBackup(page));
  const before = await savedState(page);
  for (const [text, message] of [
    ['hello', 'not a backup file'],
    [JSON.stringify({ ...good, format: 2 }), 'newer version'],
    [JSON.stringify({ ...good, state: { ...good.state, sessions: [{}] } }), 'is damaged'],
    ['x'.repeat(5 * 1024 * 1024 + 1), 'larger than 5 MB'],
  ]) {
    await choose(page, text);
    await expect(page.getByText(message)).toBeVisible();
    expect(await savedState(page)).toEqual(before);
  }
});
