import assert from 'node:assert/strict';
import test from 'node:test';
import { createSampleState } from '../test/sampleState';
import type { AppState, AthleteProfile, FocusMode } from '../types';
import { buildCircuitWorkout, createInitialState, ENDURANCE_CIRCUITS, generateTodayWorkout, getFocus, trainsWithWeights } from './calilevelData';
import { withEasier } from './easier';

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

const plan = (state: AppState, focus: FocusMode = 'balanced') => generateTodayWorkout(state, focus).exercises;
const names = (state: AppState, focus?: FocusMode) => plan(state, focus).map(({ name }) => name);

test('bodyweight: one exercise of pull-ups, and the dips as in the weighted session', () => {
  const state = athlete({ training: 'bodyweight' });
  assert.deepEqual(names(state).slice(0, 2), ['Strict pull-up', 'Parallel Dip']);
  assert.deepEqual(names({ ...state, masteredStepIds: ['muscle-up/base'] }).slice(0, 2), ['Explosive pull-up', 'Parallel Dip']);
  // The first exercise of "Control" is a hold.
  assert.deepEqual(names({ ...state, masteredStepIds: ['muscle-up/base', 'muscle-up/build'] }).slice(0, 2), ['Top support hold', 'Pull-Up']);
  const dip = (training: 'bodyweight' | 'weighted') => plan(athlete({ training })).filter(({ id }) => id === 't-bal-wd').map(({ sets, targetValue, restSec }) => [sets, targetValue, restSec]);
  assert.deepEqual(dip('bodyweight'), dip('weighted'));
});

test('no pull-up yet: the easier version, in the words of the roadmap, and no load', () => {
  const state = athlete({ calibrated: true, training: 'weighted', maxPullUps: 0, maxDips: 4 });
  const [pull, dip, , finisher] = plan(state);
  assert.deepEqual([pull!.name, pull!.easier], ['Strict pull-up (easier)', 'Band-assisted pull-up.']);
  assert.deepEqual([dip!.kind, dip!.easier], ['weighted', undefined]);
  assert.equal(finisher!.easier, 'Band-assisted pull-up.');
  const [heavy] = plan(state, 'weighted');
  assert.deepEqual([heavy!.name, heavy!.kind, heavy!.targetLoadKg], ['Pull-Up (easier)', 'reps', undefined]);
  assert.deepEqual(plan(state, 'endurance').map(({ easier }) => easier), ['Band-assisted pull-up.', undefined, undefined, undefined]);
});

test('the easier version is only for who said 0, and every exercise it knows exists', () => {
  const easier = (profile: Partial<AthleteProfile>) => (['balanced', 'skills', 'endurance', 'weighted'] as const).flatMap((focus) => plan(athlete(profile), focus)).filter((ex) => ex.easier);
  assert.equal(easier({ calibrated: false }).length, 0);
  assert.equal(easier({ calibrated: true, maxPullUps: 1, maxDips: 1 }).length, 0);
  const nothing = { ...empty.profile, calibrated: true };
  const pullsAndDips = ENDURANCE_CIRCUITS.flatMap((circuit) => withEasier(buildCircuitWorkout(circuit), { profile: nothing }).exercises).filter(({ name }) => /pull|dip|muscle/i.test(name));
  assert.deepEqual(pullsAndDips.filter((ex) => !ex.easier), []);
});

test('weighted: the loads, and the weighted session', () => {
  const state = athlete({ training: 'weighted', focus: 'weighted' });
  assert.equal(getFocus(state), 'weighted');
  assert.equal(generateTodayWorkout(state, 'balanced').exercises.filter(({ kind }) => kind === 'weighted').length, 2);
});

test('who was not asked yet: weights only with a record', () => {
  assert.deepEqual([trainsWithWeights(athlete({})), trainsWithWeights(athlete({}, records))], [false, true]);
});
