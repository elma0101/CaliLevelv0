import { expect, openApp, startWorkout, tabButton, test } from './helpers';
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
    await page.getByRole('button', { name: 'Recalibrate level' }).click();
    await check('level form');
    await page.keyboard.press('Escape');
    await tabButton(page, 'Paths').click();
    for (const path of ['Skills', 'Endurance', 'Weighted']) {
      await page.getByRole('tab', { name: path }).click();
      await check(path);
    }
    await tabButton(page, 'Progress').click();
    await check('Progress');
    await tabButton(page, 'Crew').click();
    await check('Crew');
    await tabButton(page, 'Today').click();
    await startWorkout(page);
    await check('workout');
    await page.getByRole('button', { name: 'Complete set' }).click();
    await check('rest');
  });
}
