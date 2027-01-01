import assert from 'node:assert/strict';
import test from 'node:test';
import { createSampleState } from '../test/sampleState';
import type { AppState, AthleteProfile } from '../types';
import { createInitialState, generateTodayWorkout, getFocus, trainsWithWeights } from './calilevelData';

const empty = createInitialState();
const athlete = (profile: Partial<AthleteProfile>, weightedPrs: AppState['weightedPrs'] = []): AppState => ({
  ...empty,
  weightedPrs,
  profile: { ...empty.profile, ...profile },
});
const records = createSampleState().weightedPrs;

test('bodyweight: no session has a load, and there is no weighted session', () => {
  const state = athlete({ training: 'bodyweight', focus: 'weighted' }, records);
  assert.equal(getFocus(state), 'balanced');
  for (const focus of ['balanced', 'skills', 'endurance'] as const) {
    assert.ok(generateTodayWorkout(state, focus).exercises.every((ex) => ex.kind !== 'weighted' && ex.targetLoadKg === undefined), focus);
  }
});

test('bodyweight has the same sets and reps as weighted', () => {
  const amounts = (training: 'bodyweight' | 'weighted') =>
    generateTodayWorkout(athlete({ training }), 'balanced').exercises.map(({ sets, targetValue, restSec }) => [sets, targetValue, restSec]);
  assert.deepEqual(amounts('bodyweight'), amounts('weighted'));
});

test('weighted: the loads, and the weighted session', () => {
  const state = athlete({ training: 'weighted', focus: 'weighted' });
  assert.equal(getFocus(state), 'weighted');
  assert.equal(generateTodayWorkout(state, 'balanced').exercises.filter(({ kind }) => kind === 'weighted').length, 2);
});

test('who was not asked yet: weights only with a record', () => {
  assert.deepEqual([trainsWithWeights(athlete({})), trainsWithWeights(athlete({}, records))], [false, true]);
});
