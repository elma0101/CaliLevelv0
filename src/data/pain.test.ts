/** The owner's rules for pain: for every exercise of every workout, and for every answer. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createSampleState } from '../test/sampleState';
import type { CompletedSession, PainAnswers, WorkoutPlan } from '../types';
import { buildSession, parseProgress } from '../utils/workout';
import { buildCircuitWorkout, buildStepWorkout, createInitialState, ENDURANCE_CIRCUITS, generateTodayWorkout, SKILL_ROADMAPS } from './calilevelData';
import { atLeast, checkPlan, hurtOn, isHurtToday, isPainCheck, joinHurt, NO_PAIN, planAfterHurt } from './pain';
import { getWorkingLoad } from './workingLoad';

const pain = (answers: Partial<PainAnswers>): PainAnswers => ({ ...NO_PAIN, ...answers });
const step = (index: number) => buildStepWorkout(SKILL_ROADMAPS[0]!, SKILL_ROADMAPS[0]!.steps[index]!, []);
const names = (plan: WorkoutPlan) => plan.exercises.map(({ name, sets }) => `${name} ${sets}`);
const weighted = () => {
  const state = createInitialState();
  return generateTodayWorkout({ ...state, profile: { ...state.profile, calibrated: true, training: 'weighted', maxPullUps: 10, maxDips: 10 } }, 'weighted');
};
const all = [step(0), step(1), step(2), ...(['balanced', 'skills', 'weighted'] as const).map((focus) => generateTodayWorkout(createSampleState(), focus)), ...ENDURANCE_CIRCUITS.map(buildCircuitWorkout), weighted()];

test('nothing hurts: nothing changes', () => {
  for (const plan of all) assert.deepEqual(checkPlan(plan, NO_PAIN, []), { plan, changes: [], unlisted: false });
});

test('the joints are the approved ones, high and light', () => {
  const plan = step(0);
  assert.deepEqual(names(plan), ['Scapular pull-up 2', 'Wrist rocks 2', 'Strict pull-up 4', 'Parallel-bar dip 4', 'Hollow body hold 3', 'Band external rotation 2']);
  assert.deepEqual(names(checkPlan(plan, pain({ elbow: 2 }), []).plan), ['Scapular pull-up 2', 'Wrist rocks 2', 'Hollow body hold 3', 'Band external rotation 2']);
  assert.deepEqual(names(checkPlan(plan, pain({ wrist: 2 }), []).plan), ['Scapular pull-up 2', 'Strict pull-up 4', 'Parallel-bar dip 4', 'Hollow body hold 3', 'Band external rotation 2']);
  assert.deepEqual(names(checkPlan(plan, pain({ shoulder: 1 }), []).plan), ['Scapular pull-up 1', 'Wrist rocks 2', 'Strict pull-up 3', 'Parallel-bar dip 3', 'Hollow body hold 3', 'Band external rotation 1']);
  assert.deepEqual(names(checkPlan(plan, pain({ elbow: 3, shoulder: 3, wrist: 3 }), []).plan), ['Hollow body hold 3']);
});

test('the highest answer counts, and it says which joint', () => {
  const { changes, unlisted } = checkPlan(step(0), pain({ elbow: 1, shoulder: 2 }), []);
  assert.deepEqual(changes.map(({ exercise, kind, joints }) => [exercise.name, kind, joints]), [
    ['Scapular pull-up', 'leftOut', ['shoulder']],
    ['Strict pull-up', 'leftOut', ['shoulder']],
    ['Parallel-bar dip', 'leftOut', ['shoulder']],
    ['Band external rotation', 'leftOut', ['shoulder']],
  ]);
  assert.equal(unlisted, false);
});

test('an exercise without an approved list counts for every joint', () => {
  for (const joint of ['elbow', 'shoulder', 'wrist'] as const) {
    const { plan, unlisted } = checkPlan(weighted(), pain({ [joint]: 2 }), []);
    assert.deepEqual([plan.exercises, unlisted], [[], true]);
  }
});

test('every workout, every answer: never more, at least one set, and nothing that hurts clearly', () => {
  for (const plan of all) {
    for (const level of [1, 2, 3] as const) {
      for (const joint of ['elbow', 'shoulder', 'wrist'] as const) {
        const checked = checkPlan(plan, pain({ [joint]: level }), []);
        for (const ex of checked.plan.exercises) {
          const before = plan.exercises.find(({ id }) => id === ex.id)!;
          assert.ok(ex.sets >= 1 && (ex.sets === before.sets || (level === 1 && ex.sets === before.sets - 1)));
        }
        if (level === 1) assert.equal(checked.plan.exercises.length, plan.exercises.length);
      }
    }
  }
  const one = { ...step(0), exercises: [{ ...step(0).exercises[2]!, sets: 1 }] };
  assert.deepEqual(checkPlan(one, pain({ elbow: 1 }), []), { plan: one, changes: [], unlisted: false });
});

/** Every set of every exercise, as planned. */
function done(plan: WorkoutPlan, answers?: PainAnswers & { ended?: string[] }, sets = Infinity): CompletedSession {
  let n = 0;
  const records = plan.exercises.map((ex) => Array.from({ length: ex.sets }, () => ({ completed: n++ < sets, value: ex.targetValue, loadKg: ex.targetLoadKg })));
  return buildSession({ id: 'sess-1', date: '2027-01-01', plan, records, elapsedSec: 600, savedAt: new Date(2027, 0, 1, 12).getTime(), pain: answers });
}

test('a shorter workout is a full one: all its XP', () => {
  const { plan } = checkPlan(step(0), pain({ shoulder: 1 }), []);
  assert.equal(done(plan).xpEarned, 70);
  assert.equal(done(checkPlan(step(0), pain({ elbow: 2 }), []).plan).xpEarned, 70);
  // 4 of 10 sets of the first exercise, and then it hurts.
  const weightedPlan = weighted();
  const [pull, dip, third] = weightedPlan.exercises;
  const records = [pull!, dip!, third!].map((ex, i) => Array.from({ length: ex.sets }, (_, n) => ({ completed: i > 0 || n < 2, value: ex.targetValue, loadKg: ex.targetLoadKg })));
  const session = buildSession({ id: 'x', date: '2027-01-01', plan: weightedPlan, records, elapsedSec: 600, savedAt: 1, pain: { ...NO_PAIN, ended: [pull!.exerciseId] } });
  assert.deepEqual([session.xpEarned, session.exercises[0]!.setsCompleted], [120, 2]);
});

test('with one set fewer, the load does not go up, and the history knows the normal plan', () => {
  const state = createInitialState();
  const before = weighted();
  const { plan } = checkPlan(before, pain({ elbow: 1 }), []);
  const session = done(plan, pain({ elbow: 1 }));
  assert.deepEqual([session.exercises[0]!.target!.reached, session.sets![0]!.planned.sets, session.exercises[0]!.setsCompleted], [false, 5, 4]);
  assert.equal(getWorkingLoad({ ...state, sessions: [session] }, 'pullup', 5, 0.78), 5);
  assert.equal(getWorkingLoad({ ...state, sessions: [done(before)] }, 'pullup', 5, 0.78), 7.5);
});

test('what hurt is left out for the rest of the day, not longer', () => {
  const session = done(step(0), { ...NO_PAIN, ended: ['strict-pull-up'] });
  const { ended } = hurtOn({ sessions: [session, done(step(0))] }, new Date(2027, 0, 1, 20));
  assert.deepEqual(ended, ['strict-pull-up']);
  assert.deepEqual(hurtOn({ sessions: [session] }, new Date(2027, 0, 2, 8)).ended, []);
  const { plan, changes } = checkPlan(step(0), NO_PAIN, ended);
  assert.ok(!plan.exercises.some(({ exerciseId }) => exerciseId === 'strict-pull-up'));
  assert.deepEqual(changes.map(({ kind, exercise }) => [kind, exercise.name]), [['ended', 'Strict pull-up']]);
});

test('the answers come back with a running workout, and damaged ones are left out', () => {
  const plan = step(0);
  const records = plan.exercises.map((ex) => Array.from({ length: ex.sets }, () => ({ completed: true, value: 1 })));
  const progress = { id: 'sess-1', date: '2027-01-01', plan, records, exIndex: 0, setIndex: 0, elapsedSec: 1, savedAt: 1 };
  const answers = { elbow: 1, shoulder: 0, wrist: 3, ended: ['x'] };
  assert.deepEqual(parseProgress({ ...progress, pain: answers })?.pain, answers);
  for (const wrong of [null, 1, { elbow: 1 }, { ...answers, wrist: 4 }, { ...answers, ended: [1] }]) {
    assert.equal(isPainCheck(wrong), false);
    const found = parseProgress({ ...progress, pain: wrong });
    assert.ok(found && !('pain' in found));
  }
});

test('it hurts in a workout: the joint counts as 2 for what is left', () => {
  // Base: 2 of the warm-up, then the pull-up at 2.
  const after = (joint: 'elbow' | 'shoulder' | 'wrist', before: PainAnswers = NO_PAIN) => {
    const answers = atLeast({ ...before, ended: ['strict-pull-up'] }, [joint]);
    return planAfterHurt(checkPlan(step(0), before, []).plan, 2, answers);
  };
  assert.deepEqual(names(after('elbow').plan), ['Hollow body hold 3', 'Band external rotation 2']);
  assert.deepEqual(names(after('shoulder').plan), ['Hollow body hold 3']);
  assert.deepEqual(names(after('wrist').plan), ['Parallel-bar dip 4', 'Hollow body hold 3', 'Band external rotation 2']);
  // One set fewer stays one set fewer: never two.
  const wrist = after('wrist', pain({ shoulder: 1 }));
  assert.deepEqual(names(wrist.plan), ['Parallel-bar dip 3', 'Hollow body hold 3', 'Band external rotation 1']);
  assert.deepEqual(wrist.plan.exercises[0]!.normalSets, 4);
  // The weighted pull-up has no list of joints: it counts for every joint.
  assert.deepEqual(names(planAfterHurt(weighted(), 0, atLeast({ ...NO_PAIN, ended: [] }, ['elbow'])).plan), []);
  assert.deepEqual(atLeast(pain({ elbow: 3 }), ['elbow']), pain({ elbow: 3 }), 'never less than the answer');
});

test('what hurt counts on its day only, and the newest day wins', () => {
  const noon = new Date(2027, 0, 1, 12);
  const hurt = { date: '2027-01-01', joints: ['elbow' as const], ended: ['strict-pull-up'] };
  assert.deepEqual(hurtOn({ sessions: [], hurtToday: hurt }, noon), hurt);
  assert.deepEqual(hurtOn({ sessions: [], hurtToday: hurt }, new Date(2027, 0, 2, 0, 1)), { date: '2027-01-02', joints: [], ended: [] });
  assert.deepEqual(hurtOn({ sessions: [], hurtToday: { ...hurt, joints: ['knee'] } as never }, noon).joints, [], 'damaged');
  const wrist = { date: '2027-01-01', joints: ['wrist' as const], ended: ['strict-pull-up', 'x'], elsewhere: true as const };
  assert.deepEqual(joinHurt(hurt, wrist), { date: '2027-01-01', joints: ['elbow', 'wrist'], ended: ['strict-pull-up', 'x'], elsewhere: true });
  assert.deepEqual([joinHurt(hurt, { ...wrist, date: '2027-01-02' })?.joints, joinHurt(undefined, hurt), joinHurt(undefined, undefined)], [['wrist'], hurt, undefined]);
  const elsewhere = done(step(0), { ...NO_PAIN, elsewhere: true } as never);
  assert.equal(hurtOn({ sessions: [elsewhere] }, noon).elsewhere, true);
  for (const wrong of [null, {}, { ...hurt, ended: [1] }, { ...hurt, elsewhere: false }, { ...hurt, date: 1 }]) assert.equal(isHurtToday(wrong), false);
});
