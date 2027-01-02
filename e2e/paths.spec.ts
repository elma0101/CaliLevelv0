import type { Locator, Page } from '@playwright/test';
import { canFillStorage, expect, fillStorage, levelForm, openApp, openProfile, pathButton, savedState, startWorkout, tabButton, test, nothingHurts } from './helpers';
import { USERS } from './users';

const top = (page: Page) => page.evaluate(() => Math.round(window.scrollY));
/** A finger does not scroll the page before it touches a button. `click()` may. */
const tap = async (page: Page, button: Locator) => {
  const box = (await button.boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
};
const largeText = (page: Page) => page.evaluate(() => document.documentElement.style.setProperty('text-size-adjust', '200%'));
const heading = (page: Page, name: string) => page.getByRole('heading', { name, exact: true });

test('a step: read it, go back, and the list is at the same place', async ({ page }) => {
  await openApp(page, USERS.normal);
  await tabButton(page, 'Paths').click();
  const step = page.getByRole('button', { name: /Own it.*1 exercise/ });
  for (const back of ['arrow', 'phone'] as const) {
    await step.evaluate((row) => row.scrollIntoView({ block: 'center' }));
    const place = await top(page);
    expect(place).toBeGreaterThan(100);
    await tap(page, step);
    await expect(heading(page, 'Own it')).toBeVisible();
    await expect(page.getByRole('navigation')).toHaveCount(0);
    await expect.poll(() => top(page)).toBe(0);
    await page.evaluate(() => window.scrollTo(0, 150));
    if (back === 'arrow') await page.getByRole('button', { name: 'Back', exact: true }).click();
    else await page.keyboard.press('Escape');
    await expect(heading(page, 'Training paths')).toBeVisible();
    await expect.poll(() => top(page)).toBe(place);
    await expect(step).toBeFocused();
  }
});

test.describe('with large text', () => {
  test.use({ isMobile: true });
  test('a long step: the button to train it is always visible', async ({ page }) => {
    await openApp(page, USERS.normal);
    await largeText(page);
    await tabButton(page, 'Paths').click();
    await page.getByRole('button', { name: /Control.*3 exercises/ }).click();
    const train = page.getByRole('button', { name: 'Train this step' });
    for (const place of [0, 900, 100_000]) {
      await page.evaluate((to) => window.scrollTo(0, to), place);
      await expect(train).toBeInViewport({ ratio: 1 });
    }
    expect((await train.boundingBox())!.height).toBeGreaterThanOrEqual(56);
  });
});

test('a warning is never folded away, and comes before the instructions', async ({ page }) => {
  await openApp(page, USERS.normal);
  await tabButton(page, 'Paths').click();
  let warnings = 0;
  for (const name of ['Base', 'Build', 'Control', 'Assist', 'Unlock', 'Own it']) {
    await page.getByRole('button', { name: new RegExp(`^.?\\s*${name}.*exercise`) }).click();
    await expect(heading(page, name)).toBeVisible();
    await expect(page.getByText('Any sharp pain ends the exercise for that day.').filter({ visible: true })).toBeVisible();
    const found = await page.getByText('Safety:').filter({ visible: true }).evaluateAll((labels) =>
      labels.map((label) => {
        const how = (label.closest('li') ?? document.querySelector('main:not([style*=none]) ul')!).querySelector('details')!;
        return !label.closest('details') && Boolean(label.compareDocumentPosition(how) & Node.DOCUMENT_POSITION_FOLLOWING);
      }),
    );
    expect(found).not.toContain(false);
    warnings += found.length;
    await page.keyboard.press('Escape');
  }
  // The rule about pain in each of the six steps, and the warnings of four exercises.
  expect(warnings).toBe(6 + 4);
});

test('mastered: marked on the page, and a word in the list', async ({ page }) => {
  await openApp(page, USERS.normal);
  await tabButton(page, 'Paths').click();
  await expect(page.getByRole('button', { name: /Base.*Current step/ })).toBeVisible();
  await page.getByRole('button', { name: /Base.*3 exercises/ }).click();
  await page.getByRole('button', { name: 'Mark mastered (+80 XP)' }).click();
  await expect(page.getByText('Step mastered · +80 XP')).toBeInViewport();
  await expect(page.getByRole('button', { name: 'Undo mastered' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: /Base.*Mastered/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /Build.*Current step/ })).toBeVisible();
  const state = await savedState(page);
  expect([state?.masteredStepIds, state?.profile.xp]).toEqual([['hs-1', 'hs-2', 'fl-1', 'base'].map((id) => expect.stringContaining(id)), 1340]);
});

test('a failed save is said on a step too', async ({ page }) => {
  await canFillStorage(page);
  await openApp(page, USERS.normal);
  await tabButton(page, 'Paths').click();
  await page.getByRole('button', { name: /Base.*3 exercises/ }).click();
  await fillStorage(page, true);
  await page.getByRole('button', { name: 'Mark mastered (+80 XP)' }).click();
  await expect(page.getByRole('alert')).toBeInViewport();
  await expect(heading(page, 'Base')).toBeVisible();
});

test('train a step, leave, and the list is there again', async ({ page }) => {
  await openApp(page, USERS.normal);
  await tabButton(page, 'Paths').click();
  await page.getByRole('button', { name: /Base.*3 exercises/ }).click();
  await page.getByRole('button', { name: 'Train this step' }).click();
  await nothingHurts(page);
  await expect(page.getByText('Exercise 1 of 6')).toBeVisible();
  await page.getByRole('button', { name: 'Exit' }).click();
  await page.getByRole('button', { name: 'Leave without saving' }).click();
  await expect(heading(page, 'Training paths')).toBeVisible();
});

test('endurance: the first circuit that is not done is open, the others are rows', async ({ page }) => {
  await openApp(page, USERS.normal);
  await tabButton(page, 'Paths').click();
  await pathButton(page, 'Endurance').click();
  await expect(heading(page, 'Park Standard 50')).toBeVisible();
  await expect(page.getByText('Hanging Knee Raises')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Start circuit' })).toHaveCount(1);
  await expect(page.getByRole('button', { name: /Concrete Primer.*Cleared/ })).toBeVisible();

  await page.getByRole('button', { name: 'Mark cleared' }).click();
  await expect(page.getByText('Circuit cleared · +60 XP')).toBeVisible();
  await expect(heading(page, 'High-Bar Grinder')).toBeVisible();
  const done = page.getByRole('button', { name: /Park Standard 50.*Cleared/ });
  await done.click();
  await expect(page.getByText('Hanging Knee Raises')).toBeVisible();
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(heading(page, 'Park Standard 50')).toBeVisible();
  expect((await savedState(page))?.completedCircuitIds).toEqual(['end-1']);

  await page.getByRole('button', { name: /Streetlifting Finale.*Level 7\+/ }).click();
  await page.getByRole('button', { name: 'Try heat' }).click();
  await nothingHurts(page);
  await expect(page.getByRole('button', { name: 'Complete set' })).toBeVisible();
});

test('weighted: the record that is shown is the one that is saved, and a path keeps what was chosen', async ({ page }) => {
  await openApp(page, USERS.normal);
  await tabButton(page, 'Paths').click();
  await pathButton(page, 'Weighted').click();
  const dip = page.getByRole('button', { name: /^Dip/ });
  await dip.click();
  await expect(dip).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'Increase weight' }).click();
  await page.getByRole('button', { name: 'Decrease reps' }).click();
  await pathButton(page, 'Skills').click();
  await pathButton(page, 'Weighted').click();
  await page.getByRole('button', { name: 'Log record: +32.5 kg × 4' }).click();
  await expect(page.getByText('Saved +32.5 kg × 4 Dip')).toBeVisible();
  expect((await savedState(page))?.weightedPrs.at(-1)).toMatchObject({ lift: 'dip', addedKg: 32.5, reps: 4, bodyweightKg: 80 });
  await page.getByRole('button', { name: 'Start Volume 4×8' }).click();
  await nothingHurts(page);
  await expect(page.getByText('Exercise 1 of 1')).toBeVisible();
  await expect(heading(page, 'Weighted Dip')).toBeVisible();
});

test('the level form: a weight that does not fit is said, not changed', async ({ page }) => {
  await openApp(page, USERS.normal);
  await page.getByRole('button', { name: 'Find your level' }).click();
  const field = page.getByLabel('Bodyweight (kg)');
  await expect(field).toHaveAttribute('inputmode', 'decimal');
  const wrong = page.getByText('Enter a weight from 35 to 160 kg.');
  const save = page.getByRole('button', { name: 'Save & update my plan' });
  await field.fill('8');
  await expect(wrong).toHaveCount(0);
  for (const weight of ['500', '34', '', 'heavy']) {
    await field.fill(weight);
    await page.getByRole('button', { name: weight === '' ? 'Enter your bodyweight' : 'Check your bodyweight' }).click();
    await expect(wrong).toBeInViewport();
    await expect(field).toBeFocused();
    await expect(save).toHaveCount(0);
  }
  await field.fill('82,5');
  await expect(wrong).toHaveCount(0);
  await save.click();
  await expect(levelForm(page)).toHaveCount(0);
  await expect(page.getByText(/Plan updated for Level/)).toBeVisible();
  expect((await savedState(page))?.profile.bodyweightKg).toBe(82.5);
});

test('the level form: the keyboard hides nothing that is needed', async ({ page }) => {
  await openApp(page, USERS.normal);
  await page.getByRole('button', { name: 'Find your level' }).click();
  for (const label of ['Name', 'Bodyweight (kg)']) {
    await page.setViewportSize({ width: 360, height: 740 });
    const field = page.getByLabel(label);
    await field.click();
    // The keyboard makes the page this much smaller.
    await page.setViewportSize({ width: 360, height: 400 });
    await expect(field).toBeFocused();
    await expect(field).toBeInViewport({ ratio: 1 });
    await expect(page.getByRole('button', { name: 'Save & update my plan' })).toBeInViewport({ ratio: 1 });
    const [box, bar] = [(await field.boundingBox())!, (await page.getByRole('button', { name: 'Save & update my plan' }).boundingBox())!];
    expect(box.y + box.height).toBeLessThanOrEqual(bar.y);
  }
});

test('the level form: closing it changes nothing, and goes back to where it was opened', async ({ page }) => {
  await openApp(page, USERS.normal);
  await openProfile(page);
  const before = await savedState(page);
  const open = page.getByRole('button', { name: 'Find your level' });
  await page.evaluate(() => window.scrollTo(0, 120));
  await tap(page, open);
  await page.getByLabel('Name').fill('Somebody else');
  await page.getByRole('button', { name: 'Increase dips' }).click();
  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await expect(heading(page, 'Profile')).toBeVisible();
  await expect.poll(() => top(page)).toBe(120);
  expect(await savedState(page)).toEqual(before);
  await open.click();
  await expect(page.getByLabel('Name')).toHaveValue('Sam');
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await expect(heading(page, 'Ready to train')).toBeVisible();
  await startWorkout(page);
});
