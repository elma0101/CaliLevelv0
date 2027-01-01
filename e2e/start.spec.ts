import { expect, expectNoSidewaysScroll, levelForm, openApp, savedState, tabButton, test } from './helpers';

test('the first start asks for the level, and then the app is empty', async ({ page }) => {
  await page.goto('/');
  await expect(levelForm(page)).toBeVisible();
  expect(await savedState(page)).toBeNull();

  const save = page.getByRole('button', { name: 'Answer the first two questions' });
  await expect(save).toBeDisabled();
  await page.getByRole('button', { name: 'I am new to it' }).click();
  await expect(page.getByRole('button', { name: 'Bodyweight', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await page.locator('input[type=text]').fill('Sam');
  await page.locator('input[type=number]').fill('');
  await page.locator('input[type=number]').pressSequentially('82');
  for (let i = 0; i < 6; i++) await page.getByRole('button', { name: 'Increase pull-ups' }).click();
  await page.getByRole('button', { name: 'Save & update my plan' }).click();

  await expect(levelForm(page)).toHaveCount(0);
  const state = await savedState(page);
  expect(state?.profile).toMatchObject({ name: 'Sam', bodyweightKg: 82, maxPullUps: 6, experience: 'new', training: 'bodyweight', calibrated: true });
  expect([state?.sessions, state?.weightedPrs, state?.challenges]).toEqual([[], [], []]);

  await page.reload();
  await expect(tabButton(page, 'Today')).toBeVisible();
  await expect(levelForm(page)).toHaveCount(0);
});

test('a level form that was closed comes back at the next start', async ({ page }) => {
  await page.goto('/');
  await expect(levelForm(page)).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(levelForm(page)).toHaveCount(0);
  await page.reload();
  await expect(levelForm(page)).toBeVisible();
});

test('each tab opens', async ({ page }) => {
  await openApp(page);
  for (const [tab, title] of [['Paths', 'Training paths'], ['Progress', 'Your progress'], ['Crew', 'Crew & benchmarks'], ['Today', 'Ready to train']] as const) {
    await tabButton(page, tab).click();
    await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible();
    await expectNoSidewaysScroll(page);
  }
});

test('each path opens, and back closes a step', async ({ page }) => {
  await openApp(page);
  await tabButton(page, 'Paths').click();
  await page.getByRole('button', { name: /Base.*3 exercises/ }).click();
  await expect(page.getByText('8 strict pull-ups and 10 parallel-bar dips').last()).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: 'Close step sheet' })).toHaveCount(0);
  await page.getByRole('tab', { name: 'Endurance' }).click();
  await expect(page.getByText('Concrete Primer').first()).toBeVisible();
  await page.getByRole('tab', { name: 'Weighted' }).click();
  await expect(page.getByText('Strength 5×5')).toBeVisible();
  await expectNoSidewaysScroll(page);
});

test('night mode stays after a restart', async ({ page }) => {
  await openApp(page);
  await page.getByRole('button', { name: 'Switch to night park mode' }).click();
  await expect(page.locator('html')).toHaveClass(/dark/);
  await page.reload();
  await expect(page.locator('html')).toHaveClass(/dark/);
});
