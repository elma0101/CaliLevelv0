/** The easier version during a workout: approved texts only, and the choice is kept. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { AthleteProfile } from '../types';
import { buildStepWorkout, createInitialState, ENDURANCE_CIRCUITS, buildCircuitWorkout, SKILL_ROADMAPS } from './calilevelData';
import { asVersion, choicesAfterLevelForm, versionOf, withEasier } from './easier';

const roadmap = SKILL_ROADMAPS[0]!;
const plans = roadmap.steps.map((step) => buildStepWorkout(roadmap, step, []));
const profile = (change: Partial<AthleteProfile> = {}): AthleteProfile => ({ ...createInitialState().profile, calibrated: true, maxPullUps: 5, maxDips: 5, ...change });

test('every exercise of the muscle-up has an easier version, and can be switched there and back', () => {
  for (const exercise of plans.flatMap((plan) => plan.exercises)) {
    const easier = asVersion(exercise, true);
    assert.equal(easier.name, `${exercise.name} (easier)`);
    assert.ok(easier.easier);
    assert.equal(easier.exerciseId, exercise.exerciseId);
    assert.deepEqual(asVersion(easier, false), exercise);
    assert.equal(asVersion(easier, true), easier);
    assert.deepEqual([versionOf(exercise, {}), versionOf(exercise, { easier: true })], [exercise, easier]);
  }
});

test('an exercise without an approved one has none', () => {
  const squat = ENDURANCE_CIRCUITS.flatMap((circuit) => buildCircuitWorkout(circuit).exercises).find(({ name }) => name === 'Air Squats')!;
  assert.equal(asVersion(squat, true), squat);
  assert.equal(withEasier({ ...plans[0]!, exercises: [squat] }, { profile: profile(), easierChoices: { 'air-squat': true } }).exercises[0], squat);
});

test('the choice is there in the next workout, and is stronger than the level form', () => {
  const names = (choices: Record<string, boolean> | undefined, change?: Partial<AthleteProfile>) =>
    withEasier(plans[0]!, { profile: profile(change), easierChoices: choices }).exercises.filter(({ easier }) => easier !== undefined).map(({ name }) => name);
  assert.deepEqual(names(undefined), []);
  assert.deepEqual(names({ 'hollow-body-hold': true }), ['Hollow body hold (easier)']);
  assert.deepEqual(names(undefined, { maxPullUps: 0 }), ['Strict pull-up (easier)']);
  assert.deepEqual(names({ 'strict-pull-up': false }, { maxPullUps: 0 }), []);
  assert.deepEqual(names(choicesAfterLevelForm({ 'strict-pull-up': false, 'hollow-body-hold': true }), { maxPullUps: 0 }), ['Strict pull-up (easier)', 'Hollow body hold (easier)']);
  assert.deepEqual(names({ 'strict-pull-up': 'x' } as never), []);
});
