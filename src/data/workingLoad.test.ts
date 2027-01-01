import assert from 'node:assert/strict';
import test from 'node:test';
import type { AppState, CompletedSession, SetRecord, WeightedPrEntry, WorkoutPlan } from '../types';
import { buildSession } from '../utils/workout';
import { computeEstimated1Rm, createInitialState, generateTodayWorkout } from './calilevelData';
import { getWorkingLoad } from './workingLoad';

const DAY = 86_400_000;
const start = Date.UTC(2027, 0, 1);

/** A workout of one weighted exercise. `sets`: the reps and the load of each set that was done. */
function workout(day: number, reps: number, sets: [number, number][], planned = sets.length): CompletedSession {
  const plan: WorkoutPlan = {
    id: 'p', title: 'x', subtitle: '', focus: 'weighted', estimatedMin: 1, xpReward: 100,
    exercises: [{ id: 'e', exerciseId: 'weighted-pull-up', name: 'Weighted Pull-Up', path: 'weighted', kind: 'weighted', lift: 'pullup', sets: planned, targetValue: reps, targetLoadKg: 5, restSec: 1, cue: '' }],
  };
  const records = [Array.from({ length: planned }, (_, i): SetRecord => ({ completed: i < sets.length, value: sets[i]?.[0] ?? reps, loadKg: sets[i]?.[1] ?? 5 }))];
  return buildSession({ id: `sess-${day}`, date: '2027-01-01', plan, records, elapsedSec: 60, savedAt: start + day * DAY });
}
const record = (day: number, addedKg: number, reps = 1): WeightedPrEntry => ({
  id: `pr-${start + day * DAY}`,
  date: '2027-01-01',
  lift: 'pullup',
  addedKg,
  reps,
  bodyweightKg: 70,
  estimated1RmKg: computeEstimated1Rm(addedKg, reps, 70),
});
const state = (sessions: CompletedSession[] = [], weightedPrs: WeightedPrEntry[] = []): AppState => ({ ...createInitialState(), sessions, weightedPrs });
const load = (s: AppState, reps = 5) => getWorkingLoad(s, 'pullup', reps, 0.78);

test('it starts at 5 kg, for both', () => {
  assert.deepEqual([load(state()), getWorkingLoad(state(), 'dip', 6, 0.78)], [5, 5]);
});

test('it goes up when every rep of every set was done, and only then', () => {
  assert.equal(load(state([workout(1, 5, [[5, 5], [6, 5]])])), 7.5);
  assert.equal(load(state([workout(1, 5, [[5, 5], [4, 5]])])), 5, 'a rep was missing');
  assert.equal(load(state([workout(1, 5, [[5, 5]], 2)])), 5, 'a set was missing');
  assert.equal(load(state([workout(2, 5, [[3, 7.5]]), workout(1, 5, [[5, 5]])])), 7.5, 'the last workout counts');
});

test('a load that was changed in the workout counts: the lightest set', () => {
  assert.equal(load(state([workout(1, 5, [[5, 10], [5, 7.5]])])), 10);
  assert.equal(load(state([workout(2, 5, [[5, 2.5]]), workout(1, 5, [[5, 20]])])), 5);
});

test('a load for few reps is not used for more reps', () => {
  const s = state([workout(2, 3, [[3, 40]]), workout(1, 5, [[5, 20]])]);
  assert.deepEqual([load(s, 3), load(s, 5), load(s, 8)], [42.5, 22.5, 5]);
});

test('a record: first, and when it is newer than the last workout', () => {
  assert.equal(load(state([], [record(1, 40)])), 22.5);
  assert.equal(load(state([workout(2, 5, [[3, 30]])], [record(1, 40)])), 30);
  assert.equal(load(state([workout(2, 5, [[3, 20]])], [record(1, 40)])), 20, 'an older record does not count');
  assert.equal(load(state([workout(2, 5, [[3, 20]])], [record(3, 40)])), 22.5);
  assert.equal(load(state([], [record(1, 2.5)])), 5);
});

test('a record never gives more than it is worth for the same number of reps', () => {
  for (const kg of [5, 10, 20, 40, 60]) for (const reps of [3, 5, 8]) assert.ok(load(state([], [record(1, kg, reps)]), reps) <= kg, `${kg} kg × ${reps}`);
  assert.equal(load(state([], [record(1, 5, 5)])), 5);
  assert.equal(load(state([], [record(1, 20, 5)])), 20);
});

test('the other lift, and workouts from before this, do not count', () => {
  const session = workout(1, 5, [[5, 20]]);
  assert.equal(getWorkingLoad(state([session]), 'dip', 5, 0.78), 5);
  const [{ target: _, ...older }] = session.exercises as [CompletedSession['exercises'][number]];
  assert.equal(load(state([{ ...session, exercises: [older] }])), 5);
});

test('the sessions of today use it', () => {
  const s = state([workout(1, 5, [[5, 5]])]);
  const loads = generateTodayWorkout({ ...s, profile: { ...s.profile, training: 'weighted' } }, 'weighted').exercises.map(({ targetLoadKg }) => targetLoadKg);
  assert.deepEqual(loads, [7.5, 5, undefined]);
});
