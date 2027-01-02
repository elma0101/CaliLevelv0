/** Time comes from the clock: also when the phone sleeps, and when the app is closed. And what is done while nobody looks. */
import type { Page } from '@playwright/test';
import { FakePhone } from '../src/test/fakePhone';
import { completeSet, expect, openApp, pathButton, savedState, savedWorkout, skipToSummary, startWorkout, tabButton, test, nothingHurts } from './helpers';
import { connect, setInFront } from './phone';
import { USERS } from './users';

const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name, exact: typeof name === 'string' }).filter({ visible: true }).last();
const timer = (page: Page) => page.getByRole('timer');
const sleep = (page: Page, seconds: number) => page.clock.fastForward(seconds * 1000);
const NOW = new Date('2027-03-10T10:00:00Z');

/** The clock stands still until a test moves it. The first rest is 120 seconds. */
async function start(page: Page, phone?: FakePhone): Promise<void> {
  if (phone) await connect(page, phone);
  await page.clock.install({ time: NOW });
  await openApp(page);
  await page.clock.pauseAt(new Date(NOW.getTime() + 60_000));
  await startWorkout(page);
  await sleep(page, 1);
}
async function trainHold(page: Page): Promise<void> {
  await page.clock.install({ time: NOW });
  await openApp(page, USERS.normal);
  await page.clock.pauseAt(new Date(NOW.getTime() + 60_000));
  await tabButton(page, 'Paths').click();
  await page.getByRole('button', { name: /Handstand/ }).filter({ visible: true }).click();
  await button(page, /Chest-to-Wall Line Hold/).click();
  await button(page, 'Train this step').click();
  await nothingHurts(page);
  await sleep(page, 1);
}
const sets = async (page: Page) => (await savedState(page))!.sessions[0]!.sets!;

test('the phone sleeps during a rest: the time is right, and then the rest is over', async ({ page }) => {
  await start(page);
  await button(page, 'Complete set').click();
  await expect(timer(page)).toContainText('120');
  await sleep(page, 60);
  await expect(timer(page)).toContainText('60');
  await button(page, '+15s').click();
  await expect(timer(page)).toContainText('75');
  await sleep(page, 300);
  await expect(button(page, 'Complete set')).toBeVisible();
  // The time of the workout, too: 1 + 60 + 300 seconds.
  await expect(page.getByText('06:01')).toBeVisible();
});

test('a rest of an app that is not in front ends when it is over, not later', async ({ page }) => {
  await start(page);
  await button(page, 'Complete set').click();
  await setInFront(page, false);
  await sleep(page, 119);
  await setInFront(page, true);
  await expect(timer(page)).toContainText('1');
  await setInFront(page, false);
  await sleep(page, 400);
  await setInFront(page, true);
  await expect(button(page, 'Complete set')).toBeVisible();
});

test('the clock of the phone is set back: never more than the whole rest', async ({ page }) => {
  await start(page);
  await button(page, 'Complete set').click();
  await page.clock.setSystemTime(NOW);
  await page.clock.runFor(1000);
  await expect(timer(page)).toContainText('120');
  await sleep(page, 1);
  await button(page, /Skip rest/).click();
  await expect(button(page, 'Complete set')).toBeVisible();
});

test('the phone sleeps during a hold', async ({ page }) => {
  await trainHold(page);
  await button(page, 'Start hold').click();
  await sleep(page, 25);
  await expect(timer(page)).toHaveText('20s');
  await button(page, 'Stop').click();
  await sleep(page, 1);
  await button(page, 'Complete set').click();
  await sleep(page, 1);
  await button(page, /Skip rest/).click();
  // By hand, without the timer.
  for (let i = 0; i < 5; i++) await button(page, 'Decrease seconds').click();
  await sleep(page, 1);
  await button(page, 'Complete set').click();
  await sleep(page, 1);
  await button(page, /Skip rest/).click();
  // As planned: one tap.
  await sleep(page, 1);
  await button(page, 'Complete set').click();
  await skipToSummaryFromRest(page);
  expect((await sets(page)).map(({ seconds, assumed }) => [seconds, assumed])).toEqual([[20, undefined], [30, undefined], [35, undefined]]);
  await sleep(page, 1);
  await button(page, 'Back to Today').click();
  await tabButton(page, 'Progress').click();
  await page.getByRole('button', { name: /Chest-to-Wall Line Hold/ }).filter({ visible: true }).first().click();
  await expect(page.getByText('20 · 30 · 35 sec')).toBeVisible();
});

async function skipToSummaryFromRest(page: Page): Promise<void> {
  await sleep(page, 1);
  await button(page, /Skip rest/).click();
  await skipToSummary(page);
}

test('a hold that is stopped before it begins is not a hold', async ({ page }) => {
  await trainHold(page);
  await button(page, 'Start hold').click();
  await sleep(page, 3);
  await button(page, 'Stop').click();
  await expect(page.getByRole('group', { name: 'seconds held' })).toContainText('35s');
});

test('closed during a rest: it goes on, or it is over', async ({ page }) => {
  await start(page);
  await button(page, 'Complete set').click();
  await sleep(page, 20);
  await button(page, '+15s').click();
  await page.reload();
  await sleep(page, 40);
  await button(page, 'Continue').click();
  // 120 + 15 - 20 - 40
  await expect(timer(page)).toContainText('75');
  await expect(page.getByText('01:01')).toBeVisible();

  await page.reload();
  await sleep(page, 3600);
  await button(page, 'Continue').click();
  await expect(button(page, 'Complete set')).toBeVisible();
  await expect(page.getByText('Set 2 of 4')).toBeVisible();
  // The rest was a part of the workout. The hour was not.
  await expect(page.getByText('02:16')).toBeVisible();
});

test('a skipped rest does not come back', async ({ page }) => {
  await start(page);
  await button(page, 'Complete set').click();
  await sleep(page, 1);
  await button(page, /Skip rest/).click();
  expect(JSON.parse((await savedWorkout(page))!).rest).toBeUndefined();
  await page.reload();
  await button(page, 'Continue').click();
  await expect(button(page, 'Complete set')).toBeVisible();
});

test('two quick taps: one set, and the rest is there', async ({ page }) => {
  await start(page);
  await button(page, 'Complete set').dblclick();
  await expect(timer(page)).toContainText('120');
  await page.clock.runFor(700);
  await button(page, /Skip rest/).click({ force: true });
  await expect(timer(page)).toBeVisible();
  await page.clock.runFor(200);
  await button(page, /Skip rest/).dblclick();
  await expect(page.getByText('Set 2 of 4')).toBeVisible();
  await expect(page.getByText('1 / 18 sets')).toBeVisible();
  await expect(button(page, 'Complete set')).toBeVisible();
});

test('two quick taps on Stop do not complete the set', async ({ page }) => {
  await trainHold(page);
  await button(page, 'Start hold').click();
  await sleep(page, 15);
  await button(page, 'Stop').dblclick();
  await expect(page.getByText('0 / 4 sets')).toBeVisible();
  await expect(page.getByRole('group', { name: 'seconds held' })).toContainText('10s');
});

test('the last set can be changed during the rest, and any set by its mark', async ({ page }) => {
  await openApp(page, USERS.normal);
  await tabButton(page, 'Paths').click();
  await pathButton(page, 'Weighted').click();
  await page.getByRole('button', { name: 'Start Strength 5×5' }).click();
  await nothingHurts(page);
  const sheet = page.getByRole('dialog');
  await expect(page.getByRole('button', { name: /^Change set/ })).toHaveCount(0);
  await button(page, 'Complete set').click();
  await expect(page.getByText('Last set: 5 reps (+22.5 kg)')).toBeVisible();
  await button(page, 'Change').click();
  await expect(sheet).toContainText('Change set 1 of 5');
  await sheet.getByRole('button', { name: 'Decrease reps' }).click();
  // Closed without Save: as it was.
  await page.keyboard.press('Escape');
  await expect(page.getByText('Last set: 5 reps (+22.5 kg)')).toBeVisible();
  await button(page, 'Change').click();
  await sheet.getByRole('button', { name: 'Decrease reps' }).click();
  await sheet.getByRole('button', { name: 'Decrease weight' }).click();
  await sheet.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('Last set: 4 reps (+20 kg)')).toBeVisible();
  await expect(timer(page)).toBeVisible();
  await button(page, /Skip rest/).click();
  await completeSet(page);

  await button(page, 'Change set 1').click();
  await sheet.getByRole('button', { name: 'Decrease reps' }).click();
  await sheet.getByRole('button', { name: 'Save' }).click();
  // The next set stays as it is.
  await expect(page.getByText('Set 3 of 5')).toBeVisible();
  await expect(page.getByRole('group', { name: /reps logged/ })).toContainText('5');
  await page.reload();
  await button(page, 'Save the sets I did').click();
  await expect.poll(async () => (await sets(page)).map(({ reps, addedKg }) => [reps, addedKg])).toEqual([[3, 20], [5, 22.5]]);
});

test('the last set of an exercise can be changed when the next exercise is there', async ({ page }) => {
  await openApp(page);
  await startWorkout(page);
  for (let i = 0; i < 3; i++) await completeSet(page);
  await button(page, 'Complete set').click();
  await button(page, 'Change').click();
  await expect(page.getByRole('dialog')).toContainText('Change set 4 of 4');
  await expect(page.getByRole('dialog')).toContainText('Strict pull-up');
  await page.getByRole('dialog').getByRole('button', { name: 'Increase reps' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('Last set: 6 reps')).toBeVisible();
  const workout = JSON.parse((await savedWorkout(page))!);
  expect([workout.records[0].map(({ value }: { value: number }) => value), workout.exIndex, workout.setIndex]).toEqual([[5, 5, 5, 6], 1, 0]);
});

test('exit: finish here and save, when a set is done', async ({ page }) => {
  await openApp(page);
  await startWorkout(page);
  await button(page, 'Exit').click();
  await expect(button(page, 'Finish here and save')).toHaveCount(0);
  await button(page, 'Keep training').click();
  await button(page, 'Complete set').click();
  await button(page, 'Exit').click();
  await button(page, 'Finish here and save').click();
  await expect(page.getByText('Work done.')).toBeVisible();
  await expect(page.getByText('saved to your history')).toBeVisible();
  expect([(await sets(page)).length, await savedWorkout(page)]).toEqual([1, null]);
});

test('the screen stays on during a workout, and not longer', async ({ page }) => {
  const phone = new FakePhone();
  await connect(page, phone);
  await openApp(page);
  expect(phone.awake).toBe(false);
  await startWorkout(page);
  await expect.poll(() => phone.awake).toBe(true);
  await button(page, 'Exit').click();
  await button(page, 'Leave without saving').click();
  await expect.poll(() => phone.awake).toBe(false);
  await startWorkout(page);
  await expect.poll(() => phone.awake).toBe(true);
  await completeSet(page);
  await skipToSummary(page);
  await expect.poll(() => phone.awake).toBe(false);
});

test('a notification only while the app is not in front', async ({ page }) => {
  const phone = new FakePhone();
  await start(page, phone);
  await button(page, 'Complete set').click();
  await expect(timer(page)).toBeVisible();
  const end = NOW.getTime() + 61_800 + 120_000;
  expect(phone.scheduled.size).toBe(0);
  await setInFront(page, false);
  await expect.poll(() => [...phone.scheduled.values()]).toEqual([{ title: 'Rest is over', body: 'Strict pull-up, set 2 of 4', channelId: 'rest', at: end }]);
  await setInFront(page, true);
  await expect.poll(() => phone.scheduled.size).toBe(0);
  await button(page, '+15s').click();
  await setInFront(page, false);
  await expect.poll(() => [...phone.scheduled.values()].map(({ at }) => at)).toEqual([end + 15_000]);
  // The phone vibrates with the notification. The app is silent.
  await sleep(page, 200);
  expect([phone.scheduled.size, phone.vibrations]).toEqual([1, 0]);
  await setInFront(page, true);
  await expect.poll(() => phone.scheduled.size).toBe(0);
  await expect(button(page, 'Complete set')).toBeVisible();
  expect(phone.vibrations).toBe(0);
  // No rest: nothing to say.
  await setInFront(page, false);
  await setInFront(page, true);
  expect(phone.scheduled.size).toBe(0);
});

test('closed during a rest: the notification comes, and goes when the app is opened again', async ({ page }) => {
  const phone = new FakePhone();
  await start(page, phone);
  await button(page, 'Mute timer sound').click();
  await button(page, 'Complete set').click();
  await setInFront(page, false);
  await expect.poll(() => [...phone.scheduled.values()].map(({ channelId }) => channelId)).toEqual(['rest-quiet']);
  expect(phone.channels.get('rest-quiet')).toMatchObject({ sound: 'silence.wav', vibration: true });
  phone.close();
  await page.reload();
  await expect(button(page, 'Continue')).toBeVisible();
  await expect.poll(() => phone.scheduled.size).toBe(0);
});

test('at the end of a rest and at the target of a hold the phone vibrates, once', async ({ page }) => {
  const phone = new FakePhone();
  await connect(page, phone);
  await trainHold(page);
  await button(page, 'Start hold').click();
  await page.clock.runFor(39_500);
  expect(phone.vibrations).toBe(0);
  await page.clock.runFor(3000);
  await expect.poll(() => phone.vibrations).toBe(1);
  await button(page, 'Stop').click();
  await sleep(page, 1);
  await button(page, 'Complete set').click();
  await expect(timer(page)).toContainText('105');
  await page.clock.runFor(106_000);
  await expect(button(page, 'Complete set')).toBeVisible();
  await expect.poll(() => phone.vibrations).toBe(2);
});

for (const answer of ['granted', 'denied', 'no thanks'] as const) {
  test(`the permission: asked at the first rest, with a reason, and once. The answer: ${answer}`, async ({ page }) => {
    const phone = new FakePhone();
    phone.notifications = 'prompt';
    if (answer === 'denied') phone.answer = 'denied';
    await start(page, phone);
    const sheet = page.getByRole('dialog');
    await expect(sheet).toHaveCount(0);
    await button(page, 'Complete set').click();
    await expect(timer(page)).toBeVisible();
    await sleep(page, 1);
    await expect(sheet).toContainText('CaliLevel can send a notification when your rest ends');
    expect(phone.notifications).toBe('prompt');
    await sheet.getByRole('button', { name: answer === 'no thanks' ? 'No, thanks' : 'Allow notifications' }).click();
    await expect(sheet).toHaveCount(0);
    await expect.poll(() => phone.notifications).toBe(answer === 'no thanks' ? 'prompt' : answer);
    await setInFront(page, false);
    await expect.poll(() => phone.calls.filter((name) => name === 'LocalNotifications.checkPermissions').length).toBe(2);
    if (answer === 'granted') await expect.poll(() => phone.scheduled.size).toBe(1);
    await setInFront(page, true);
    await expect.poll(() => phone.scheduled.size).toBe(0);

    // Everything else works, and nobody is asked again, also after a restart.
    await sleep(page, 1);
    await button(page, /Skip rest/).click();
    await sleep(page, 1);
    await button(page, 'Complete set').click();
    await sleep(page, 2);
    await expect(timer(page)).toContainText('118');
    phone.close();
    await page.reload();
    await button(page, 'Continue').click();
    await sleep(page, 2);
    await expect(timer(page)).toBeVisible();
    await expect(sheet).toHaveCount(0);
    expect(phone.calls.filter((name) => name === 'LocalNotifications.requestPermissions').length).toBe(answer === 'no thanks' ? 0 : 1);
  });
}
