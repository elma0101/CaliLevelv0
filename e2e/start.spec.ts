import { expect, expectNoSidewaysScroll, levelForm, openApp, openProfile, pathButton, savedState, tabButton, test } from './helpers';

test('the first start asks for the level, and then the app is empty', async ({ page }) => {
  await page.goto('/');
  await expect(levelForm(page)).toBeVisible();
  expect(await savedState(page)).toBeNull();

  // The button says what is missing, goes there, and saves nothing.
  await page.getByRole('button', { name: 'Choose if you trained before' }).click();
  await expect(page.getByRole('button', { name: 'I am new to it' })).toBeFocused();
  await page.getByRole('button', { name: 'I trained before' }).click();
  await page.getByRole('button', { name: 'Choose how you want to train' }).click();
  await expect(page.getByRole('button', { name: 'Bodyweight', exact: true })).toBeFocused();
  await expect(levelForm(page)).toBeVisible();
  expect(await savedState(page)).toBeNull();
  await page.getByRole('button', { name: 'I am new to it' }).click();
  await expect(page.getByRole('button', { name: 'Bodyweight', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await page.getByLabel('Name').fill('Sam');
  // Nobody is asked to notice a weight that is not theirs.
  await expect(page.getByLabel('Bodyweight (kg)')).toHaveValue('');
  await page.getByRole('button', { name: 'Enter your bodyweight' }).click();
  await expect(page.getByLabel('Bodyweight (kg)')).toBeFocused();
  expect(await savedState(page)).toBeNull();
  await page.getByLabel('Bodyweight (kg)').pressSequentially('82');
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
  for (const [tab, title] of [['Paths', 'Training paths'], ['Progress', 'Your progress'], ['Today', 'Ready to train']] as const) {
    await tabButton(page, tab).click();
    await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible();
    await expectNoSidewaysScroll(page);
  }
});

test('each path opens, and back closes a step', async ({ page }) => {
  await openApp(page);
  await tabButton(page, 'Paths').click();
  await page.getByRole('button', { name: /Base.*3 exercises/ }).click();
  await expect(page.getByText('8 strict pull-ups and 10 parallel-bar dips')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('heading', { name: 'Training paths' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Train this step' })).toHaveCount(0);
  await pathButton(page, 'Endurance').click();
  await expect(page.getByRole('heading', { name: 'Concrete Primer' })).toBeVisible();
  await pathButton(page, 'Weighted').click();
  await expect(page.getByText('Strength 5×5')).toBeVisible();
  await expectNoSidewaysScroll(page);
});

test('night mode stays after a restart', async ({ page }) => {
  await openApp(page);
  await openProfile(page);
  await page.getByRole('button', { name: 'Dark' }).click();
  await expect(page.locator('html')).toHaveClass(/dark/);
  await page.reload();
  await expect(page.locator('html')).toHaveClass(/dark/);
});
