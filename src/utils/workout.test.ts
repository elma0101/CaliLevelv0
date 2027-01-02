import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { beforeEach, test, type TestContext } from 'node:test';
import { SKILL_ROADMAPS, buildStepWorkout, createInitialState } from '../data/calilevelData';
import { withEasier } from '../data/easier';
import type { WorkoutProgress } from '../types';
import { clearWorkout, loadAppState, saveAppState, saveWorkout, WORKOUT_KEY } from './storage';
import { buildSession, groupSets, notEmpty, parseProgress } from './workout';

const saved = new Map<string, string>();
let full = false;

beforeEach(() => {
  saved.clear();
  full = false;
  const localStorage = {
    getItem: (key: string) => saved.get(key) ?? null,
    removeItem: (key: string) => void saved.delete(key),
    setItem(key: string, value: string) {
      if (full) throw new Error('full');
      saved.set(key, value);
    },
  };
  Object.assign(globalThis, { window: { localStorage } });
});

/** Base: 2 warm-up exercises, strict pull-up, dip, hollow hold, band. The first `done` sets are done. */
function progress(done: number): WorkoutProgress {
  const plan = buildStepWorkout(SKILL_ROADMAPS[0]!, SKILL_ROADMAPS[0]!.steps[0]!, []);
  let n = 0;
  const records = plan.exercises.map((ex) => Array.from({ length: ex.sets }, () => ({ completed: n++ < done, value: ex.targetValue })));
  return { id: 'sess-1', date: '2027-01-01', plan, records, exIndex: 2, setIndex: 1, elapsedSec: 600, savedAt: Date.UTC(2027, 0, 1, 12) };
}

const unfinished = () => {
  const result = loadAppState();
  assert.ok(result.status === 'ready');
  return result.unfinished;
};

test('a workout that was not finished comes back as it was', () => {
  assert.equal(unfinished(), null);
  assert.equal(saveWorkout(progress(5)), true);
  assert.deepEqual(unfinished(), JSON.parse(JSON.stringify(progress(5))));
  clearWorkout();
  assert.equal(unfinished(), null);
});

test('it is not offered again when it is in the history', () => {
  saveWorkout(progress(5));
  const state = createInitialState();
  saveAppState({ ...state, sessions: [buildSession(progress(5)), ...state.sessions] });
  assert.equal(unfinished(), null);
});

test('a save that fails says so, and keeps the sets before', (t: TestContext) => {
  t.mock.method(console, 'error', () => undefined);
  saveWorkout(progress(5));
  const before = saved.get(WORKOUT_KEY);
  full = true;
  assert.equal(saveWorkout(progress(6)), false);
  assert.equal(saved.get(WORKOUT_KEY), before);
});

test('what the player cannot use is left out, and the app opens', (t: TestContext) => {
  t.mock.method(console, 'error', () => undefined);
  const good = progress(5);
  for (const bad of [null, 3, {}, { ...good, plan: null }, { ...good, records: good.records.slice(1) }, { ...good, records: good.records.map(() => []) }, { ...good, exIndex: 9 }, { ...good, setIndex: 7 }, { ...good, savedAt: null }, progress(0)]) {
    assert.equal(parseProgress(JSON.parse(JSON.stringify(bad))), null);
  }
  saved.set(WORKOUT_KEY, '{');
  assert.equal(unfinished(), null);
});

test('the history gets only the sets that were done, on the day when it started', () => {
  const session = buildSession({ ...progress(6), savedAt: Date.UTC(2027, 0, 2, 12) }); // 4 of the warm-up, 2 strict pull-ups
  assert.deepEqual(session.exercises, [
    { name: 'Scapular pull-up', path: 'skills', setsCompleted: 2, bestValue: 8, unit: 'reps' },
    { name: 'Wrist rocks', path: 'skills', setsCompleted: 2, bestValue: 10, unit: 'reps' },
    { name: 'Strict pull-up', path: 'skills', setsCompleted: 2, bestValue: 5, unit: 'reps' },
  ]);
  assert.deepEqual([session.id, session.date, session.totalSetsCompleted, session.totalReps, session.durationSec], ['sess-1', '2027-01-01', 6, 46, 600]);
  assert.equal(buildSession(progress(17)).totalReps, 16 + 20 + 20 + 24 + 24, 'a hold has no reps');
});

test('weighted sets: the best is the weight', () => {
  const ex = { id: 'w', exerciseId: 'weighted-dip', name: 'Weighted dip', path: 'weighted' as const, kind: 'weighted' as const, sets: 2, targetValue: 5, targetLoadKg: 20, restSec: 1, cue: '' };
  const records = [[{ completed: true, value: 5, loadKg: 20 }, { completed: true, value: 3, loadKg: 22.5 }]];
  const session = buildSession({ ...progress(1), plan: { ...progress(1).plan, exercises: [ex] }, records });
  assert.deepEqual([session.exercises[0]!.bestValue, session.exercises[0]!.unit, session.totalReps], [22.5, 'kg', 8]);
  const planned = { sets: 2, reps: 5, addedKg: 20 };
  assert.deepEqual(session.sets, [
    { exerciseId: 'weighted-dip', name: 'Weighted dip', reps: 5, addedKg: 20, planned },
    { exerciseId: 'weighted-dip', name: 'Weighted dip', reps: 3, addedKg: 22.5, planned },
  ]);
});

test('every set is in the history as it was done, with what was planned', () => {
  const { plan, ...rest } = progress(0);
  const easier = withEasier(plan, { profile: { ...createInitialState().profile, calibrated: true, maxPullUps: 3 } });
  const reps = [5, 4, 3, 2];
  const records = easier.exercises.map((ex, i) =>
    Array.from({ length: ex.sets }, (_, n) => ({ completed: i === 2 || (i > 2 && n === 0 && i < 5), value: i === 2 ? reps[n]! : ex.targetValue, doneAt: 1000 * i + n })),
  );
  const { sets } = buildSession({ ...rest, plan: easier, records }, 80);
  const pullUps = { exerciseId: 'strict-pull-up', name: 'Strict pull-up', bodyweightKg: 80, planned: { sets: 4, reps: 5, text: '4 sets of 5–8 reps' } };
  assert.deepEqual(sets, [
    ...reps.map((value, n) => ({ ...pullUps, reps: value, doneAt: 2000 + n })),
    { exerciseId: 'parallel-bar-dip', name: 'Parallel-bar dip (easier)', easier: true, reps: 6, bodyweightKg: 80, planned: { sets: 4, reps: 6, text: '4 sets of 6–10 reps' }, doneAt: 3000 },
    { exerciseId: 'hollow-body-hold', name: 'Hollow body hold', seconds: 20, assumed: true, bodyweightKg: 80, planned: { sets: 3, seconds: 20, text: '3 sets of 20–30 seconds' }, doneAt: 4000 },
  ]);
  assert.deepEqual(groupSets(sets!), [
    { name: 'Strict pull-up', lines: [{ unit: 'reps', values: [5, 4, 3, 2] }] },
    { name: 'Parallel-bar dip (easier)', lines: [{ unit: 'reps', values: [6] }] },
    { name: 'Hollow body hold', lines: [{ unit: 'sec', values: [20] }] },
  ]);
});

test('the history has a new line for each load', () => {
  const set = (reps: number, addedKg: number) => ({ exerciseId: 'weighted-dip', name: 'Weighted Dip', reps, addedKg, planned: { sets: 3 } });
  assert.deepEqual(groupSets([set(5, 20), set(5, 20), set(3, 22.5)])[0]!.lines, [
    { unit: 'reps', values: [5, 5], addedKg: 20 },
    { unit: 'reps', values: [3], addedKg: 22.5 },
  ]);
});

test('a workout that an older version did not finish: ids and the day are added, and nothing is guessed', () => {
  const old = JSON.parse(readFileSync(new URL('../../e2e/files/workout-before-step-4.json', import.meta.url), 'utf8'));
  const found = parseProgress(old)!;
  assert.deepEqual(found.plan.exercises.map(({ exerciseId }) => exerciseId), ['strict-pull-up', 'weighted-pull-up', 'parallel-bar-dip', 'chest-to-wall-hold', 'pull-dip-superset']);
  const started = new Date(Number(old.id.slice(5)));
  assert.equal(found.date, [started.getFullYear(), started.getMonth() + 1, started.getDate()].map((n) => String(n).padStart(2, '0')).join('-'));
  assert.deepEqual(found.records, old.records);
  const { sets } = buildSession(found, 80);
  assert.deepEqual(sets!.map(({ name, reps, addedKg, doneAt }) => [name, reps, addedKg, doneAt]), [
    ['Strict pull-up', 4, undefined, undefined],
    ['Strict pull-up', 5, undefined, undefined],
    ['Weighted Pull-Up', 5, 22.5, undefined],
  ]);
});

test('an empty workout of an older version does not count', () => {
  const session = buildSession(progress(3));
  assert.deepEqual(notEmpty([session, { ...session, id: 'empty', totalSetsCompleted: 0, sets: undefined }]), [session]);
});

test('the rest of a running workout comes back, and a damaged one is left out', () => {
  const rest = { endsAt: Date.UTC(2027, 0, 1, 12, 2), totalSec: 120 };
  assert.deepEqual(parseProgress({ ...progress(5), rest })?.rest, rest);
  for (const wrong of [null, 3, { endsAt: 'x', totalSec: 120 }, { endsAt: 1 }]) {
    const found = parseProgress({ ...progress(5), rest: wrong });
    assert.ok(found && !('rest' in found));
  }
});

test('a hold: the seconds that somebody confirmed are not assumed', () => {
  const workout = progress(99);
  workout.records[4] = [{ completed: true, value: 12, confirmed: true }, { completed: true, value: 20 }, { completed: false, value: 20 }];
  const holds = buildSession(workout).sets!.filter(({ name }) => name === 'Hollow body hold');
  assert.deepEqual(holds.map(({ seconds, assumed }) => [seconds, assumed]), [[12, undefined], [20, true]]);
});

const pullUpsOnly = (sets: { value: number; easier?: boolean; completed?: boolean }[]) => {
  const { plan, ...rest } = progress(0);
  const ex = { ...plan.exercises[2]!, sets: sets.length };
  return buildSession({ ...rest, plan: { ...plan, exercises: [ex] }, records: [sets.map((set) => ({ completed: true, ...set }))] });
};

test('a set that did not work is saved with 0, and is never the best', () => {
  const session = pullUpsOnly([{ value: 1 }, { value: 0 }, { value: 1 }]);
  assert.deepEqual(session.sets!.map(({ reps }) => reps), [1, 0, 1]);
  assert.deepEqual(groupSets(session.sets!)[0]!.lines, [{ unit: 'reps', values: [1, 0, 1] }]);
  assert.deepEqual([session.totalSetsCompleted, session.totalReps, session.exercises[0]!.bestValue, session.highlights], [3, 2, 1, ['Completed 2 sets in 10 min']]);
  const nothing = pullUpsOnly([{ value: 0 }, { value: 0 }]);
  assert.deepEqual([nothing.totalSetsCompleted, nothing.exercises[0]!.bestValue, nothing.highlights], [2, 0, []]);
  assert.deepEqual(notEmpty([nothing]), [nothing], 'it was tried: it is a workout');
});

test('a load that was tried and did not work is never the next load', () => {
  const ex = { id: 'w', exerciseId: 'weighted-dip', name: 'Weighted dip', path: 'weighted' as const, kind: 'weighted' as const, lift: 'dip' as const, sets: 2, targetValue: 5, targetLoadKg: 20, restSec: 1, cue: '' };
  const target = (sets: [number, number][]) => {
    const records = [sets.map(([value, loadKg]) => ({ completed: true, value, loadKg }))];
    return buildSession({ ...progress(1), plan: { ...progress(1).plan, exercises: [ex] }, records }).exercises[0]!;
  };
  assert.deepEqual([target([[5, 20], [5, 20]]).target?.reached, target([[5, 20], [0, 20]]).target?.reached], [true, false]);
  assert.deepEqual([target([[5, 20], [0, 40]]).target?.loadKg, target([[5, 20], [0, 40]]).bestValue], [20, 20]);
  assert.equal(target([[0, 40], [0, 40]]).target, undefined);
});

test('the easier version from a set on: marked, with its name, and apart from the full exercise', () => {
  const session = pullUpsOnly([{ value: 5 }, { value: 8, easier: true }, { value: 9, easier: true }, { value: 4, easier: false }]);
  assert.deepEqual(session.sets!.map(({ name, easier, reps, exerciseId }) => [name, easier, reps, exerciseId]), [
    ['Strict pull-up', undefined, 5, 'strict-pull-up'],
    ['Strict pull-up (easier)', true, 8, 'strict-pull-up'],
    ['Strict pull-up (easier)', true, 9, 'strict-pull-up'],
    ['Strict pull-up', undefined, 4, 'strict-pull-up'],
  ]);
  assert.deepEqual(session.exercises.map(({ name, setsCompleted, bestValue }) => [name, setsCompleted, bestValue]), [['Strict pull-up', 2, 5], ['Strict pull-up (easier)', 2, 9]]);
});

test('an unfinished workout of the version before this one: everything is there', () => {
  const old = JSON.parse(readFileSync(new URL('../../e2e/files/workout-before-step-5.json', import.meta.url), 'utf8'));
  assert.deepEqual(parseProgress(old), old);
  assert.equal(buildSession(old).sets!.length, 2);
});
