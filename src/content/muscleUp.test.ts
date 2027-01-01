import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { SKILL_ROADMAPS, amountLabel, buildStepWorkout, calculateCalibration, countMasteredSteps, createInitialState, generateTodayWorkout, leftOutToday } from '../data/calilevelData';
import type { CompletedSession, ContentStep } from '../types';
import { MUSCLE_UP } from './muscleUp';

/** Of the file that the owner approved on 2027-01-01. Change it only after the owner approved the new content. */
const APPROVED = '41c30623c8b29f6f6af3b9a55d987b24cd295ca84c806597d11e21c5df675790';

const roadmap = SKILL_ROADMAPS[0]!;
const steps = MUSCLE_UP.steps as ContentStep[];
const names = (list: { name: string }[]) => list.map(({ name }) => name);

test('the content is what the owner approved', () => {
  const file = readFileSync(new URL('./muscleUp.json', import.meta.url));
  assert.equal(createHash('sha256').update(file).digest('hex'), APPROVED);
});

test('six steps, with their standards in words', () => {
  assert.equal(roadmap.id, 'muscle_up');
  assert.deepEqual(
    steps.map(({ order, title, target, standard }) => [order, title, target, standard]),
    [
      [1, 'Base', '3 exercises', '8 strict pull-ups and 10 parallel-bar dips'],
      [2, 'Build', '3 exercises', '5 chest-to-bar pull-ups and 5 straight-bar dips'],
      [3, 'Control', '3 exercises', '3 negative muscle-ups, each lowered for 5 seconds'],
      [4, 'Assist', '2 exercises', '3 band-assisted muscle-ups'],
      [5, 'Unlock', '1 exercise', '1 strict muscle-up'],
      [6, 'Own it', '1 exercise', '3 strict muscle-ups'],
    ],
  );
});

test('sets in words, and short', () => {
  const all = [...steps.flatMap((step) => step.exercises), ...MUSCLE_UP.guide!.warmUp, ...MUSCLE_UP.guide!.jointWork];
  const find = (name: string) => all.find((exercise) => exercise.name === name)!;
  const both = (name: string) => [find(name).amount, amountLabel(find(name).workout)];
  assert.deepEqual(both('Strict pull-up'), ['4 sets of 5–8 reps', '4×5–8']);
  assert.deepEqual(both('Hollow body hold'), ['3 sets of 20–30 seconds', '3×20–30s']);
  assert.deepEqual(both('Negative muscle-up'), ['4 sets of 2–3 reps, each lowered for 5 seconds', '4×2–3']);
  assert.deepEqual(both('Strict muscle-up'), ['5 sets of 1 rep', '5×1']);
  assert.deepEqual(both('Band external rotation'), ['2 sets of 12–15 reps, each arm', '2×12–15']);
  assert.equal(new Set(names(all)).size, 15, 'every exercise is used');
});

test('a step is trained with its warm-up and joint work', () => {
  const plan = buildStepWorkout(roadmap, steps[0]!, []);
  assert.deepEqual(names(plan.exercises), ['Scapular pull-up', 'Wrist rocks', 'Strict pull-up', 'Parallel-bar dip', 'Hollow body hold', 'Band external rotation']);
  assert.deepEqual(plan.exercises.map(({ sets, targetValue, restSec }) => [sets, targetValue, restSec]), [[2, 8, 0], [2, 10, 0], [4, 5, 120], [4, 6, 120], [3, 20, 120], [2, 12, 0]]);
  const handstand = SKILL_ROADMAPS[1]!;
  assert.equal(buildStepWorkout(handstand, handstand.steps[0]!, []).exercises.length, 1, 'the other roadmaps are as before');
});

test('a negative muscle-up is never planned on two days in a row', () => {
  const control = steps[2]!;
  const done = (timestamp: Date, name = 'Negative muscle-up') =>
    [{ timestamp: timestamp.getTime(), exercises: [{ name }] }] as unknown as CompletedSession[];
  const now = new Date(2027, 2, 1, 0, 30); // just after midnight, on the first of a month
  const left = (sessions: CompletedSession[]) => names(leftOutToday(control, sessions, now));
  assert.deepEqual(left(done(new Date(2027, 1, 28, 23, 50))), ['Negative muscle-up']);
  assert.deepEqual(left(done(new Date(2027, 1, 28, 0, 10))), ['Negative muscle-up']);
  assert.deepEqual(left(done(new Date(2027, 1, 27, 23, 50))), []);
  assert.deepEqual(left(done(new Date(2027, 1, 28, 12), 'Top support hold')), []);
  // Over midnight: it was done on both days. The date of an old workout may be wrong, so it does not count.
  const over = (sets?: []) => done(new Date(2027, 2, 1, 0, 20)).map((session) => ({ ...session, date: '2027-02-28', sets }));
  assert.deepEqual([left(over([])), left(over())], [['Negative muscle-up'], []]);
  const plan = buildStepWorkout(roadmap, control, done(new Date(2027, 1, 28, 12)), now);
  assert.ok(!names(plan.exercises).includes('Negative muscle-up') && names(plan.exercises).includes('Top support hold'));
});

test('the plans of today use the current step', () => {
  const state = createInitialState();
  const skills = names(generateTodayWorkout(state, 'skills').exercises);
  assert.deepEqual([skills.slice(0, 2), skills.slice(3, 6), skills.at(-1)], [['Scapular pull-up', 'Wrist rocks'], ['Strict pull-up', 'Parallel-bar dip', 'Hollow body hold'], 'Band external rotation']);
  const balanced = generateTodayWorkout({ ...state, masteredStepIds: ['muscle-up/base'] }, 'balanced').exercises;
  assert.deepEqual([balanced.length, balanced[0]!.name], [4, 'Explosive pull-up']);
  for (const focus of ['skills', 'balanced', 'weighted', 'endurance'] as const) {
    const ids = generateTodayWorkout(state, focus).exercises.map(({ id }) => id);
    assert.equal(new Set(ids).size, ids.length, focus);
  }
});

test('the roadmap starts unmarked: old steps do not count, and a calibration marks none', () => {
  assert.equal(countMasteredSteps(['mu-1', 'mu-2', 'mu-6', 'hs-1']), 1);
  assert.equal(countMasteredSteps(['muscle-up/base', 'hs-1']), 2);
  const { starterMastered } = calculateCalibration(20, 30, 'freestanding');
  assert.equal(countMasteredSteps(starterMastered), starterMastered.length);
  assert.ok(starterMastered.every((id) => !id.startsWith('mu')));
  assert.equal(countMasteredSteps(createInitialState().masteredStepIds), 0);
});
