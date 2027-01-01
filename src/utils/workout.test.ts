import assert from 'node:assert/strict';
import { beforeEach, test, type TestContext } from 'node:test';
import { SKILL_ROADMAPS, buildStepWorkout, createInitialState } from '../data/calilevelData';
import type { WorkoutProgress } from '../types';
import { clearWorkout, loadAppState, saveAppState, saveWorkout, WORKOUT_KEY } from './storage';
import { buildSession, parseProgress } from './workout';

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
  return { id: 'sess-1', plan, records, exIndex: 2, setIndex: 1, elapsedSec: 600, savedAt: Date.UTC(2027, 0, 1, 12) };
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

test('the history gets only the sets that were done, on the day of the last one', () => {
  const session = buildSession(progress(6)); // 4 of the warm-up, 2 strict pull-ups
  assert.deepEqual(session.exercises, [
    { name: 'Scapular pull-up', path: 'skills', setsCompleted: 2, bestValue: 8, unit: 'reps' },
    { name: 'Wrist rocks', path: 'skills', setsCompleted: 2, bestValue: 10, unit: 'reps' },
    { name: 'Strict pull-up', path: 'skills', setsCompleted: 2, bestValue: 5, unit: 'reps' },
  ]);
  assert.deepEqual([session.id, session.date, session.totalSetsCompleted, session.totalReps, session.durationSec], ['sess-1', '2027-01-01', 6, 46, 600]);
  assert.equal(buildSession(progress(17)).totalReps, 16 + 20 + 20 + 24 + 24, 'a hold has no reps');
});

test('weighted sets: the best is the weight', () => {
  const ex = { id: 'w', name: 'Weighted dip', path: 'weighted' as const, kind: 'weighted' as const, sets: 2, targetValue: 5, targetLoadKg: 20, restSec: 1, cue: '' };
  const records = [[{ completed: true, value: 5, loadKg: 20 }, { completed: true, value: 3, loadKg: 22.5 }]];
  const session = buildSession({ ...progress(1), plan: { ...progress(1).plan, exercises: [ex] }, records });
  assert.deepEqual([session.exercises[0]!.bestValue, session.exercises[0]!.unit, session.totalReps], [22.5, 'kg', 8]);
});
