import { closeLevelForm, expect, openApp, openProfile, pathButton, startWorkout, tabButton, test } from './helpers';
import { weakTexts } from './rules';

for (const theme of ['daylight', 'night'] as const) {
  test(`every text can be read: ${theme}`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await openApp(page, { theme });
    const check = async (screen: string) => {
      // The colours of a button that was just pressed change slowly.
      await expect.poll(() => weakTexts(page), { message: screen }).toEqual([]);
    };
    await check('Today');
    await page.getByRole('button', { name: 'Find your level' }).click();
    await check('level form');
    await closeLevelForm(page);
    await tabButton(page, 'Paths').click();
    for (const path of ['Skills', 'Endurance', 'Weighted']) {
      await pathButton(page, path).click();
      await check(path);
    }
    await pathButton(page, 'Skills').click();
    await page.getByRole('button', { name: /Base.*3 exercises/ }).click();
    await expect(page.getByRole('button', { name: 'Train this step' })).toBeVisible();
    await check('step');
    await page.keyboard.press('Escape');
    await tabButton(page, 'Progress').click();
    await check('Progress');
    await openProfile(page);
    await check('Profile');
    await tabButton(page, 'Today').click();
    await startWorkout(page);
    await check('workout');
    await page.getByRole('button', { name: 'Complete set' }).click();
    await check('rest');
  });
}
