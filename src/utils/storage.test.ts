import assert from 'node:assert/strict';
import { beforeEach, test, type TestContext } from 'node:test';
import { createInitialState } from '../data/calilevelData';
import { createSampleState } from '../test/sampleState';
import type { AppState } from '../types';
import { COPY_KEY, deleteCopies, loadAppState, saveAppState, startAgainInBrowser, STORAGE_KEY } from './storage';

const saved = new Map<string, string>();
const broken = { read: false, write: false };

beforeEach(() => {
  saved.clear();
  broken.read = broken.write = false;
  const localStorage = {
    getItem(key: string) {
      if (broken.read) throw new Error('no access');
      return saved.get(key) ?? null;
    },
    setItem(key: string, value: string) {
      if (broken.write) throw new Error('full');
      saved.set(key, value);
    },
    removeItem: (key: string) => void saved.delete(key),
  };
  Object.assign(globalThis, { window: { localStorage } });
});

function mine(): AppState {
  const empty = createInitialState();
  return {
    ...empty,
    profile: { ...empty.profile, name: 'Sam' },
    sessions: [{ ...createSampleState().sessions[0]!, id: 'my-workout' }],
  };
}

function ready() {
  const result = loadAppState();
  assert.ok(result.status === 'ready');
  return result;
}

const silent = (t: TestContext) => t.mock.method(console, 'error', () => undefined);

test('the first start is empty, and has no warning', () => {
  const { state, damaged } = ready();
  assert.deepEqual([state, damaged, saved.size], [createInitialState(), false, 0]);
});

test('what was saved comes back', () => {
  saveAppState(mine());
  const { state, damaged } = ready();
  assert.deepEqual([state.profile.name, state.sessions.map(({ id }) => id), damaged], ['Sam', ['my-workout'], false]);
  assert.deepEqual([...saved.keys()], [STORAGE_KEY]);
});

test('a failed read is not an empty app, and trying again brings the data back', (t) => {
  silent(t);
  saveAppState(mine());
  const before = saved.get(STORAGE_KEY);
  broken.read = true;
  assert.deepEqual(loadAppState(), { status: 'unread' });
  broken.read = false;
  assert.equal(saved.get(STORAGE_KEY), before);
  assert.equal(ready().state.sessions[0]!.id, 'my-workout');
});

test('data that is not usable at all is copied once, and then the app is empty', () => {
  for (const raw of [JSON.stringify(mine()).slice(0, -5), '', 'null', '[]', '3']) {
    saved.clear();
    saved.set(STORAGE_KEY, raw);
    for (let start = 0; start < 2; start++) {
      const { state, damaged } = ready();
      assert.deepEqual([state, damaged], [createInitialState(), true]);
      assert.deepEqual([...saved], [[STORAGE_KEY, raw], [`${COPY_KEY}_1`, raw]]);
    }
    saveAppState(createInitialState());
    assert.equal(saved.get(`${COPY_KEY}_1`), raw, 'the copy stays after a save');
  }
});

test('one damaged part is copied, and the other parts are kept', () => {
  for (const change of [{ weightedPrs: 'x' }, { challenges: null }, { masteredStepIds: {} }]) {
    saved.clear();
    const raw = JSON.stringify({ ...mine(), ...change });
    saved.set(STORAGE_KEY, raw);
    const { state, damaged } = ready();
    assert.deepEqual([state.profile.name, state.sessions[0]!.id, damaged], ['Sam', 'my-workout', true]);
    assert.ok([state.weightedPrs, state.challenges, state.masteredStepIds].every(Array.isArray));
    assert.equal(saved.get(`${COPY_KEY}_1`), raw);
  }
  saved.set(STORAGE_KEY, JSON.stringify({ ...mine(), profile: 'Sam' }));
  const { state, damaged } = ready();
  assert.deepEqual([state.profile, damaged], [createInitialState().profile, true]);
});

test('a part that is missing gets its default, without a warning', () => {
  const { challenges: _, ...older } = mine();
  saved.set(STORAGE_KEY, JSON.stringify(older));
  const { state, damaged } = ready();
  assert.deepEqual([state.challenges, damaged], [createInitialState().challenges, false]);
  assert.equal(saved.size, 1);
});

test('later damage does not replace an earlier copy', () => {
  saved.set(`${COPY_KEY}_1`, 'first');
  saved.set(STORAGE_KEY, 'second');
  ready();
  assert.deepEqual([saved.get(`${COPY_KEY}_1`), saved.get(`${COPY_KEY}_2`)], ['first', 'second']);
});

test('when the copy cannot be saved, the data counts as not read', (t) => {
  silent(t);
  saved.set(STORAGE_KEY, '{');
  broken.write = true;
  assert.deepEqual(loadAppState(), { status: 'unread' });
  assert.deepEqual([...saved], [[STORAGE_KEY, '{']]);
});

test('a save that fails says so, and what was saved before stays', (t) => {
  silent(t);
  assert.equal(saveAppState(mine()), true);
  const before = saved.get(STORAGE_KEY);
  broken.write = true;
  assert.equal(saveAppState(createInitialState()), false);
  assert.equal(saved.get(STORAGE_KEY), before);
  broken.write = false;
  assert.equal(saveAppState(createInitialState()), true);
});

test('delete everything: every copy of damaged data goes away, and nothing else', () => {
  for (const key of [`${COPY_KEY}_1`, `${COPY_KEY}_2`, STORAGE_KEY]) saved.set(key, 'x');
  deleteCopies();
  assert.deepEqual([...saved.keys()], [STORAGE_KEY]);
});

test('start again with a backup: what was there is kept under another name, and a failure changes nothing', () => {
  saved.set(STORAGE_KEY, '{');
  startAgainInBrowser(mine());
  assert.deepEqual([ready().state.sessions[0]!.id, saved.get(`${COPY_KEY}_1`)], ['my-workout', '{']);
  saved.clear();
  saved.set(STORAGE_KEY, '{');
  broken.write = true;
  assert.throws(() => startAgainInBrowser(mine()));
  assert.deepEqual([...saved], [[STORAGE_KEY, '{']]);
});
