import { closeLevelForm, expect, levelForm, openApp, startWorkout, tabButton, test } from './helpers';

test.use({ viewport: { width: 1280, height: 800 } });

test('a wide screen shows the phone layout in the centre', async ({ page }) => {
  await openApp(page);
  const inTheCentre = async (name: string, locator: ReturnType<typeof page.locator>) => {
    const box = (await locator.boundingBox())!;
    expect(box.width, name).toBeLessThanOrEqual(480);
    expect(Math.abs(box.x + box.width / 2 - 640), name).toBeLessThan(1);
  };
  await inTheCentre('page', page.getByRole('main'));
  await inTheCentre('tab bar', page.getByRole('navigation'));
  await page.getByRole('button', { name: 'Find your level' }).click();
  await expect(levelForm(page)).toBeVisible();
  await inTheCentre('level form', page.getByRole('main'));
  await inTheCentre('its button', page.getByRole('button', { name: 'Save & update my plan' }).locator('..'));
  await closeLevelForm(page);
  await tabButton(page, 'Paths').click();
  await page.getByRole('button', { name: /Base.*3 exercises/ }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Base' })).toBeVisible();
  await inTheCentre('step', page.getByRole('main'));
  await inTheCentre('its button', page.getByRole('button', { name: 'Train this step' }).locator('..'));
  await page.keyboard.press('Escape');
  await tabButton(page, 'Today').click();
  await startWorkout(page);
  await inTheCentre('workout', page.getByRole('button', { name: 'Complete set' }));
});
