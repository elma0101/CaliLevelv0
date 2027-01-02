import assert from 'node:assert/strict';
import test from 'node:test';
import { computeLevelFromXp, createInitialState } from '../data/calilevelData';
import { createSampleState } from '../test/sampleState';
import type { AppState } from '../types';
import { makeBackup, mergeBackup, parseBackup } from './backup';

const now = new Date(2027, 0, 2, 0, 30);
const workout = (id: string, timestamp: number) => ({ ...createSampleState().sessions[0]!, id, timestamp, xpEarned: 100 });
const pr = (id: string) => ({ ...createSampleState().weightedPrs[0]!, id });

function own(changes: Partial<AppState> = {}): AppState {
  const empty = createInitialState();
  return { ...empty, profile: { ...empty.profile, name: 'Sam', xp: 1000, level: 3 }, sessions: [workout('sess-1', 1)], weightedPrs: [pr('pr-1700')], masteredStepIds: ['muscle-up/base'], completedCircuitIds: ['end-1'], challenges: [], ...changes };
}

const read = (state: AppState) => {
  const result = parseBackup(makeBackup(state, now).text);
  assert.ok(result.ok === true);
  return result.state;
};

test('a new phone gets everything back', () => {
  const before = own({ lastBackup: '2026-12-31', askedForNotifications: true });
  const { lastBackup: _, askedForNotifications: __, ...expected } = before;
  const after = mergeBackup(createInitialState(), read(before));
  assert.deepEqual(JSON.parse(JSON.stringify(after)), { ...expected, profile: { ...before.profile, level: computeLevelFromXp(1000).level } });
});

test('the file has the day of the phone in its name, and a mark at its start is fine', () => {
  const { name, text } = makeBackup(own(), now);
  assert.equal(name, 'calilevel-backup-2027-01-02.json');
  assert.equal(parseBackup(`\uFEFF${text}`).ok, true);
  assert.deepEqual(read(createInitialState()), createInitialState());
  assert.deepEqual(read(createSampleState()), createInitialState(), 'an older file has the sample data');
});

test('an older backup deletes nothing that was done since, and its XP counts', () => {
  const here = own({ sessions: [workout('sess-2', 2), workout('sess-1', 1)], weightedPrs: [pr('pr-1700'), pr('pr-1800')], masteredStepIds: ['muscle-up/base', 'muscle-up/build'], completedCircuitIds: ['end-1', 'end-2'], challenges: [{ ...createSampleState().challenges[0]!, id: 'ch-1900' }], lastBackup: '2027-01-01' });
  const after = mergeBackup(here, read(own()));
  assert.deepEqual(after.sessions.map(({ id }) => id), ['sess-2', 'sess-1']);
  assert.deepEqual(after.weightedPrs.map(({ id }) => id), ['pr-1700', 'pr-1800']);
  assert.deepEqual([after.masteredStepIds, after.completedCircuitIds], [here.masteredStepIds, here.completedCircuitIds]);
  assert.deepEqual([after.challenges.length, after.lastBackup], [1, '2027-01-01']);
  assert.deepEqual([after.profile.xp, after.profile.level], [1000 + 100 + 40 + 80 + 60, computeLevelFromXp(1280).level]);
});

test('steps that came with the level of a new phone give no XP', () => {
  const empty = createInitialState();
  const here = { ...empty, profile: { ...empty.profile, maxPullUps: 5, handstandBaseline: 'wall' as const }, masteredStepIds: ['hs-1', 'hs-2', 'fl-1'] };
  assert.equal(mergeBackup(here, read(own())).profile.xp, 1000);
});

test('the same workout twice: the one with its sets stays, and its XP counts once', () => {
  const sets = [{ exerciseId: 'strict-pull-up', name: 'Strict pull-up', reps: 5, bodyweightKg: 80, planned: { sets: 4, reps: 5 }, doneAt: 1 }];
  const older = workout('sess-1', 1);
  const newer = { ...older, sets };
  for (const [here, backup] of [[older, newer], [newer, older], [newer, newer]]) {
    const after = mergeBackup(own({ sessions: [here!] }), read(own({ sessions: [backup!] })));
    assert.deepEqual([after.sessions, after.profile.xp], [[newer], 1000]);
  }
  assert.deepEqual(mergeBackup(createInitialState(), read(own({ sessions: [older, newer] }))).sessions, [newer], 'twice in one file');
});

test('the answers about experience and training come back', () => {
  const answers = { experience: 'trained', training: 'weighted' } as const;
  const { experience, training } = read(own({ profile: { ...own().profile, ...answers } })).profile;
  assert.deepEqual({ experience, training }, answers);
});

test('importing twice changes nothing more', () => {
  const backup = read(own());
  const once = mergeBackup(own({ sessions: [workout('sess-2', 2)] }), backup);
  assert.deepEqual(mergeBackup(once, backup), once);
});

test('a file that is not a good backup is refused', () => {
  const good = JSON.parse(makeBackup(own(), now).text) as { state: Record<string, unknown> };
  const problem = (value: unknown) => {
    const result = parseBackup(typeof value === 'string' ? value : JSON.stringify(value));
    return result.ok === true ? 'ok' : result.problem;
  };
  for (const other of ['', '{', 'null', '[]', '3', '{"app":"calisthenics-app","format":1,"sessions":[]}', { ...good, format: 0 }]) assert.equal(problem(other), 'not_backup');
  assert.equal(problem({ ...good, format: 2 }), 'newer');
  const session = own().sessions[0]!;
  const broken: Record<string, unknown>[] = [
    { sessions: null },
    { sessions: [session, null] },
    { sessions: [{ ...session, timestamp: '1' }] },
    { sessions: [{ ...session, date: '2027-13-45' }] },
    { sessions: [{ ...session, exercises: [{ name: 'x' }] }] },
    { sessions: [{ ...session, exercises: [{ ...session.exercises[0]!, target: { lift: 'dip' } }] }] },
    { sessions: [{ ...session, sets: [{ exerciseId: 'strict-pull-up', name: 'x', reps: '5', planned: { sets: 4 } }] }] },
    { sessions: [{ ...session, sets: [{ name: 'x', reps: 5, planned: { sets: 4 } }] }] },
    { weightedPrs: [{ ...pr('a'), lift: 'squat' }] },
    { masteredStepIds: [1] },
    { challenges: [{}] },
    { profile: { ...own().profile, xp: null } },
    { theme: 'pink' },
    { profile: { ...own().profile, training: 'both' } },
    { easierChoices: { 'strict-pull-up': 'yes' } },
    { easierChoices: [] },
    { hurtToday: { date: '2027-01-02' } },
  ];
  for (const change of broken) assert.equal(problem({ ...good, state: { ...good.state, ...change } }), 'damaged', JSON.stringify(change));
  assert.equal(problem({ ...good, state: undefined }), 'damaged');
});

test('the chosen versions and what hurt today are in the backup, and nothing that hurt is lost', () => {
  const hurt = (joint: 'elbow' | 'wrist', date = '2027-01-02') => ({ date, joints: [joint], ended: [joint] });
  const backup = read(own({ easierChoices: { a: true, b: false }, hurtToday: hurt('elbow') }));
  assert.deepEqual([backup.easierChoices, backup.hurtToday], [{ a: true, b: false }, hurt('elbow')]);
  const after = mergeBackup(own({ easierChoices: { a: false, c: true }, hurtToday: hurt('wrist') }), backup);
  assert.deepEqual([after.easierChoices, after.hurtToday?.joints], [{ a: true, b: false, c: true }, ['elbow', 'wrist']]);
  assert.deepEqual(mergeBackup(own({ hurtToday: hurt('wrist', '2027-01-03') }), backup).hurtToday?.joints, ['wrist']);
});
