import { readdirSync, readFileSync } from 'node:fs';
import { closeLevelForm, expect, openApp, openProfile, test } from './helpers';
import { TEST_APP_PORT } from './ports';

/** The built files in which the component page is. */
const filesWithThePage = (folder: string) =>
  readdirSync(folder, { recursive: true, encoding: 'utf8' }).filter(
    (file) => /ComponentPage/.test(file) || (/\.(js|html)$/.test(file) && /data-component-page|Component page/.test(readFileSync(`${folder}/${file}`, 'utf8'))),
  );

test('a normal build does not contain the component page or the test language', async ({ page }) => {
  // The same search finds it in the test app.
  expect(filesWithThePage('dist-test').length).toBeGreaterThan(1);
  expect(filesWithThePage('dist')).toEqual([]);

  // The same for "Check storage".
  const withTheCheck = (folder: string) =>
    readdirSync(folder, { recursive: true, encoding: 'utf8' }).filter((file) => /StorageCheck/.test(file) || (file.endsWith('.js') && /Check storage|calilevel_check/.test(readFileSync(`${folder}/${file}`, 'utf8'))));
  expect(withTheCheck('dist-test').length).toBeGreaterThan(0);
  expect(withTheCheck('dist')).toEqual([]);

  // The same for the test language.
  const withTheLanguage = (folder: string) =>
    readdirSync(folder, { recursive: true, encoding: 'utf8' }).filter((file) => file.endsWith('.js') && readFileSync(`${folder}/${file}`, 'utf8').includes('en-XB'));
  expect(withTheLanguage('dist-test').length).toBe(1);
  expect(withTheLanguage('dist')).toEqual([]);

  await openApp(page);
  await page.goto('/#components');
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Ready to train' })).toBeVisible();
  await openProfile(page);
  await expect(page.getByRole('button', { name: 'Export a backup' })).toBeVisible();
  await expect(page.getByRole('button', { name: /Component page/ })).toHaveCount(0);
});

test('the test app opens the component page from Profile', async ({ page }) => {
  await page.goto(`http://localhost:${TEST_APP_PORT}/`);
  await closeLevelForm(page);
  await openProfile(page);
  await page.getByRole('button', { name: /Component page/ }).click();
  await expect(page.getByRole('heading', { name: 'Components' })).toBeVisible();
  await page.getByRole('button', { name: 'Close the component page' }).click();
  await expect(page.getByRole('heading', { name: 'Profile' })).toBeVisible();
});
