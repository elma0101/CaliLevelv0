import { readdirSync, readFileSync } from 'node:fs';
import { expect, openApp, tabButton, test } from './helpers';
import { TEST_APP_PORT } from './ports';

/** The built files in which the component page is. */
const filesWithThePage = (folder: string) =>
  readdirSync(folder, { recursive: true, encoding: 'utf8' }).filter(
    (file) => /ComponentPage/.test(file) || (/\.(js|html)$/.test(file) && /data-component-page|Component page/.test(readFileSync(`${folder}/${file}`, 'utf8'))),
  );

test('a normal build does not contain the component page', async ({ page }) => {
  // The same search finds it in the test app.
  expect(filesWithThePage('dist-test').length).toBeGreaterThan(1);
  expect(filesWithThePage('dist')).toEqual([]);

  await openApp(page);
  await page.goto('/#components');
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Ready to train' })).toBeVisible();
  await tabButton(page, 'Progress').click();
  await expect(page.getByRole('button', { name: 'Export a backup' })).toBeVisible();
  await expect(page.getByRole('button', { name: /Component page/ })).toHaveCount(0);
});

test('the test app opens the component page from Progress', async ({ page }) => {
  await page.goto(`http://localhost:${TEST_APP_PORT}/`);
  await page.keyboard.press('Escape');
  await tabButton(page, 'Progress').click();
  await page.getByRole('button', { name: /Component page/ }).click();
  await expect(page.getByRole('heading', { name: 'Components' })).toBeVisible();
  await page.getByRole('button', { name: 'Close the component page' }).click();
  await expect(tabButton(page, 'Progress')).toBeVisible();
});
