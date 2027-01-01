import assert from 'node:assert/strict';
import test from 'node:test';
import { calculateCalibration, computeLevelFromXp, createInitialState } from '../data/calilevelData';
import { createSampleState } from '../test/sampleState';
import type { AppState } from '../types';
import { removeSamples } from './samples';

const sample = createSampleState();
const workout = { ...sample.sessions[0]!, id: 'sess-1', xpEarned: 125 };
const pr = { ...sample.weightedPrs[0]!, id: 'pr-1798800000000' };
const goal = { ...sample.challenges[0]!, id: 'ch-1798800000000' };

/** The sample data, and what somebody did in the app. */
const used = (changes: Partial<AppState> = {}): AppState => ({
  ...sample,
  theme: 'night',
  profile: { ...sample.profile, xp: 1260 + 125 + 40 + 80 + 60, focus: 'skills' },
  sessions: [workout, ...sample.sessions],
  weightedPrs: [...sample.weightedPrs, pr],
  masteredStepIds: [...sample.masteredStepIds, 'muscle-up/base'],
  completedCircuitIds: ['end-1', 'end-2'],
  challenges: [goal, ...sample.challenges],
  ...changes,
});

test('only the sample data: an empty app is left', () => {
  assert.deepEqual(removeSamples(sample), createInitialState());
});

test('everything somebody did stays, with its XP', () => {
  const after = removeSamples(used());
  assert.deepEqual([after.sessions, after.weightedPrs, after.challenges], [[workout], [pr], [goal]]);
  assert.deepEqual([after.masteredStepIds, after.completedCircuitIds], [['muscle-up/base'], ['end-2']]);
  assert.deepEqual(after.profile, { ...createInitialState().profile, focus: 'skills', xp: 305, level: computeLevelFromXp(305).level });
  assert.equal(after.theme, 'night');
});

test('a level that somebody entered stays, with the steps that come with it', () => {
  const profile = { ...sample.profile, name: 'Sam', maxPullUps: 6, maxDips: 8, xp: 1260 + 305 };
  const after = removeSamples(used({ profile }));
  const level = calculateCalibration(6, 8, 'wall');
  assert.deepEqual(after.masteredStepIds, ['hs-1', 'hs-2', 'fl-1', 'muscle-up/base']);
  assert.deepEqual(after.profile, { ...profile, xp: level.xp + 305, level: computeLevelFromXp(level.xp + 305).level });
});

test('the XP never goes up', () => {
  const profile = { ...sample.profile, name: 'Sam', maxPullUps: 18, maxDips: 25, xp: 2000 };
  assert.equal(removeSamples(used({ profile })).profile.xp, 2000);
});

test('a sample that somebody used is theirs: marked again, or counted on', () => {
  const again = ['hs-2', 'fl-1', 'muscle-up/base', 'hs-1'];
  const counted = { ...sample.challenges[1]!, currentValue: 53 };
  const after = removeSamples(used({ masteredStepIds: again, completedCircuitIds: ['end-2', 'end-1'], challenges: [sample.challenges[0]!, counted] }));
  assert.deepEqual([after.masteredStepIds, after.completedCircuitIds, after.challenges], [['muscle-up/base', 'hs-1'], ['end-2', 'end-1'], [counted]]);
});

test('the steps of the first version', () => {
  const after = removeSamples(used({ masteredStepIds: ['mu-1', 'mu-2', 'mu-4', 'hs-1', 'hs-2', 'fl-1', 'hs-3'] }));
  assert.deepEqual(after.masteredStepIds, ['hs-3']);
});

test('it is done once: what is marked later stays', () => {
  const after = removeSamples(used());
  const later = { ...after, masteredStepIds: ['hs-1', 'hs-2', 'fl-1'], completedCircuitIds: ['end-1'] };
  assert.equal(removeSamples(later), later);
});

test('a damaged entry does not stop the app', () => {
  const bad = [null, {}, 3] as unknown as [];
  const after = removeSamples(used({ sessions: [...sample.sessions, ...bad], weightedPrs: bad, challenges: bad, masteredStepIds: bad }));
  assert.deepEqual([after.sessions, after.weightedPrs, after.challenges], [bad, bad, bad]);
  assert.ok(Number.isFinite(after.profile.xp));
});
