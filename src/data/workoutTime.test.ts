/** The time of a workout: an app that lies open for hours does not count. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { WorkoutProgress } from '../types';
import { activeAt, startTime, timeOf, workoutSeconds } from './workoutTime';

const MIN = 60_000;
const T = Date.UTC(2027, 0, 1, 12);
const minutes = (time: Parameters<typeof workoutSeconds>[0], at: number) => workoutSeconds(time, T + at * MIN) / 60;

test('a normal workout: every minute counts', () => {
  let time = startTime(T);
  for (let at = 3; at <= 45; at += 3) time = activeAt(time, T + at * MIN, T + (at + 2) * MIN);
  assert.equal(minutes(time, 46), 46);
});

test('5 hours in the background: 15 minutes after the last set, or after its rest', () => {
  const noRest = activeAt(startTime(T), T + MIN);
  assert.equal(minutes(noRest, 301), 16);
  const withRest = activeAt(startTime(T), T + MIN, T + 3 * MIN);
  assert.equal(minutes(withRest, 301), 18);
});

test('the next set after 5 hours: the hours stay out, and the time goes on', () => {
  const late = activeAt(activeAt(startTime(T), T + MIN), T + 301 * MIN);
  assert.equal(minutes(late, 301), 16);
  assert.equal(minutes(late, 311), 26);
  assert.equal(minutes(late, 900), 31);
});

test('before the first set it is the same', () => {
  assert.equal(minutes(startTime(T), 300), 15);
  assert.equal(minutes(activeAt(startTime(T), T + 300 * MIN), 302), 17);
});

test('a skipped rest ends when it is skipped', () => {
  const resting = activeAt(startTime(T), T + MIN, T + 4 * MIN);
  assert.equal(minutes(activeAt(resting, T + 2 * MIN), 300), 17);
});

const progress = (change: Partial<WorkoutProgress>, doneAt?: number) => ({ elapsedSec: 600, savedAt: T, records: [[{ completed: true, value: 5, doneAt }]], ...change }) as WorkoutProgress;

test('closed and opened again: the time that it was closed does not count, and the 15 minutes are not given again', () => {
  assert.equal(minutes(timeOf(progress({}, T), T + 300 * MIN), 300), 10);
  // The last set was 10 minutes before it was closed: 5 are left.
  const time = timeOf(progress({}, T - 10 * MIN), T + 300 * MIN);
  assert.equal(minutes(time, 302), 12);
  assert.equal(minutes(time, 900), 15);
  // An older version did not save when a set was done.
  assert.equal(minutes(timeOf(progress({}), T + 300 * MIN), 900), 25);
});

test('closed during a rest: the rest went on', () => {
  const rest = { endsAt: T + 2 * MIN, totalSec: 180 };
  assert.equal(minutes(timeOf(progress({ rest }, T), T + MIN), 1), 11);
  assert.equal(minutes(timeOf(progress({ rest }, T), T + MIN), 500), 27);
  assert.equal(minutes(timeOf(progress({ rest }, T), T + 300 * MIN), 300), 12);
});

test('the clock of the phone is set back: never less than nothing', () => {
  assert.equal(workoutSeconds(startTime(T), T - 60 * MIN), 0);
});
