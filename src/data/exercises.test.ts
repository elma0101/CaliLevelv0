import assert from 'node:assert/strict';
import test from 'node:test';
import { createSampleState } from '../test/sampleState';
import type { AppState, FocusMode, WorkoutExercise } from '../types';
import { buildCircuitWorkout, buildStepWorkout, createInitialState, ENDURANCE_CIRCUITS, generateTodayWorkout, SKILL_ROADMAPS, WEIGHTED_PROGRAMS } from './calilevelData';
import { withEasier } from './easier';
import { exerciseIdOf } from './exercises';

/** They are in saved workouts. A new one may be added; none may be changed or taken away. */
const PINNED = `active-hollow-hang advanced-tuck-front-lever air-squat band-assisted-muscle-up band-external-rotation bar-muscle-up
chest-to-bar-pull-up chest-to-wall-hold circuit-dip circuit-pull-up decline-push-up diamond-push-up elevated-pike-hold explosive-pull-up
freestanding-handstand full-front-lever handstand-kick-up hanging-knee-raise hollow-body-hold jump-squat jumping-muscle-up low-bar-transition
muscle-up-or-high-pull negative-muscle-up one-leg-front-lever parallel-bar-dip parallel-dip plyo-push-up pull-dip-superset pull-up push-up
scapular-pull-up straddle-front-lever straight-bar-dip strict-muscle-up strict-pull-up toe-heel-pull top-support-hold tuck-front-lever
wall-walk-up weighted-dip weighted-pull-up wrist-rocks`.split(/\s+/);

const everyPlan = (state: AppState): WorkoutExercise[] =>
  [
    ...SKILL_ROADMAPS.flatMap((roadmap) => roadmap.steps.map((step) => buildStepWorkout(roadmap, step, []))),
    ...ENDURANCE_CIRCUITS.map(buildCircuitWorkout),
    ...(['balanced', 'skills', 'endurance', 'weighted'] as FocusMode[]).flatMap((focus) =>
      [[], ['muscle-up/base', 'muscle-up/build']].map((masteredStepIds) => generateTodayWorkout({ ...state, masteredStepIds }, focus)),
    ),
  ].flatMap((plan) => withEasier(plan, state.profile).exercises);

const empty = createInitialState();
const people = [empty, { ...empty, profile: { ...empty.profile, calibrated: true } }, createSampleState()];
const all = people.flatMap(everyPlan);
const ids = (name: string) => [...new Set(all.filter((ex) => ex.name === name).map(({ exerciseId }) => exerciseId))];

test('every exercise of every workout has its id, and none has changed', () => {
  const used = [...new Set([...all.map(({ exerciseId }) => exerciseId), ...Object.values(WEIGHTED_PROGRAMS).map(({ name }) => exerciseIdOf(name))])];
  assert.deepEqual(used.sort(), PINNED);
});

test('one exercise has one id, in the roadmap and in a circuit', () => {
  for (const [roadmap, circuit] of [['Strict pull-up', 'Strict Pull-Ups'], ['Parallel-bar dip', 'Parallel Bar Dips'], ['Chest-to-bar pull-up', 'Chest-to-Bar Pull-Ups'], ['Straight-bar dip', 'Straight-Bar Dips']] as const) {
    assert.equal(ids(roadmap).length, 1, roadmap);
    assert.deepEqual(ids(roadmap), ids(circuit));
  }
  for (const name of new Set(all.map((ex) => ex.name))) assert.equal(ids(name).length, 1, name);
});

test('two exercises that may be the same stay apart', () => {
  const apart = ['Strict pull-up', 'Pull-Up', 'Pull-Ups', 'Weighted Pull-Up', 'Parallel-bar dip', 'Parallel Dip', 'Dips', 'Strict muscle-up', 'Bar Muscle-Ups', 'Muscle-Up or High Pull'].map((name) => ids(name)[0]);
  assert.equal(new Set(apart).size, 10);
  assert.ok(apart.every(Boolean));
});

test('the easier version has the id of its exercise, and says what it is', () => {
  assert.deepEqual(ids('Strict pull-up (easier)'), ids('Strict pull-up'));
  for (const ex of all) assert.equal(ex.name.endsWith('(easier)'), ex.easier !== undefined, ex.name);
});
