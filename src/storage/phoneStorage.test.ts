/** The one move from the web storage to SQLite: closed, failed or damaged at every moment. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { beforeEach, test, type TestContext } from 'node:test';
import { SQLiteConnection, type CapacitorSQLitePlugin } from '@capacitor-community/sqlite';
import { createInitialState } from '../data/calilevelData';
import { FakePhone, pluginOf } from '../test/fakePhone';
import type { AppState, CompletedSession } from '../types';
import { COPY_KEY, STORAGE_KEY, WORKOUT_KEY } from '../utils/storage';
import { CapacitorSqlDriver } from './capacitorSqlDriver';
import { openStorage } from './openStorage';
import { deleteOldData, openPhoneStorage, type MoveMarks, type Opened } from './phoneStorage';
import { SqliteStorage } from './sqliteStorage';

const file = (name: string) => readFileSync(new URL(`../../e2e/files/${name}`, import.meta.url), 'utf8');
const OLD: AppState = JSON.parse(file('backup-before-step-4.json')).state;
const RUNNING = file('workout-before-step-4.json');
const KEEP = { endWorkout: false, deleteCopies: false };

let old = new Map<string, string>();
const web = { full: false, broken: false };

beforeEach(() => {
  old = new Map([[STORAGE_KEY, JSON.stringify(OLD)], [WORKOUT_KEY, RUNNING]]);
  web.full = web.broken = false;
  const localStorage = new Proxy(
    {
      getItem(key: string) {
        if (web.broken) throw new Error('no access');
        return old.get(key) ?? null;
      },
      removeItem: (key: string) => void old.delete(key),
      setItem(key: string, value: string) {
        if (web.full) throw new Error('full');
        old.set(key, value);
      },
    },
    { ownKeys: () => [...old.keys()], getOwnPropertyDescriptor: () => ({ enumerable: true, configurable: true }) },
  );
  Object.assign(globalThis, { window: { localStorage } });
});

const marksOf = (phone: FakePhone): MoveMarks => ({
  read: async () => {
    await phone.call('Filesystem', 'readdir', {});
    return phone.files.has('done') ? 'done' : phone.files.has('started') ? 'started' : null;
  },
  write: async (mark) => void (await phone.call('Filesystem', 'writeFile', { path: mark })),
  clear: async () => void phone.files.delete('started'),
});

/** One start of the app. */
const open = (phone: FakePhone) =>
  openPhoneStorage(new SqliteStorage(new CapacitorSqlDriver(new SQLiteConnection(pluginOf(phone) as unknown as CapacitorSQLitePlugin), 'calilevel'), deleteOldData), marksOf(phone));
const ready = ({ result }: Opened) => {
  assert.ok(result.status === 'ready');
  return result;
};
const silent = (t: TestContext) => t.mock.method(console, 'error', () => undefined);
const onPhone = (opened: Opened) => opened.storage instanceof SqliteStorage;
const ids = (list: { id: string }[]) => list.map(({ id }) => id).sort();

function expectEverything(opened: Opened): void {
  const { state, unfinished } = ready(opened);
  const byId = (list: { id: string }[]) => [...list].sort((a, b) => a.id.localeCompare(b.id));
  assert.deepEqual({ ...state, sessions: byId(state.sessions), weightedPrs: byId(state.weightedPrs) }, { ...OLD, sessions: byId(OLD.sessions), weightedPrs: byId(OLD.weightedPrs) });
  assert.deepEqual(unfinished!.records, JSON.parse(RUNNING).records);
}

test('the move: everything is in SQLite, the old data stays as it was, and it happens once', async () => {
  const phone = new FakePhone();
  const before = new Map(old);
  const first = await open(phone);
  expectEverything(first);
  assert.deepEqual([onPhone(first), first.notMoved, ready(first).damaged, phone.files.has('done')], [true, false, false, true]);
  assert.deepEqual(old, before);

  const { state } = ready(first);
  await first.storage.save({ ...state, theme: 'daylight', sessions: [{ ...state.sessions[0]!, id: 'sess-new' }, ...state.sessions] }, { endWorkout: true, deleteCopies: false });
  phone.close();
  const second = await open(phone);
  assert.deepEqual([ready(second).state.sessions.length, ready(second).state.theme, ready(second).unfinished], [12, 'daylight', null]);
  assert.deepEqual(old, before);
});

test('closed at every moment of the move, before and after each call: nothing is lost, and nothing is there twice', async (t) => {
  silent(t);
  const whole = new FakePhone();
  await open(whole);
  const before = new Map(old);
  const moments = whole.calls.length;
  assert.ok(moments >= 12);
  const names = new Set<string>();
  for (let moment = 1; moment <= moments; moment++) {
    for (const when of ['before', 'after'] as const) {
      const phone = new FakePhone();
      let n = 0;
      await new Promise<void>((closed) => {
        phone.around = async (call, name) => {
          if (++n === moment) {
            names.add(name);
            if (when === 'after') await call();
            closed();
          }
          return n >= moment ? new Promise(() => undefined) : call();
        };
        void open(phone);
      });
      phone.close();
      assert.deepEqual(old, before, `the old data, ${when} call ${moment}`);
      const next = await open(phone);
      expectEverything(next);
      assert.ok(onPhone(next) && !next.notMoved && phone.files.has('done'), `${when} call ${moment}`);
    }
  }
  assert.ok(['CapacitorSQLite.open', 'CapacitorSQLite.executeSet', 'CapacitorSQLite.query', 'Filesystem.writeFile'].every((name) => names.has(name)));
});

test('a call that fails at any moment: the old storage or the new one, never a mix, and the next start has the newest data', async (t) => {
  silent(t);
  const whole = new FakePhone();
  await open(whole);
  const seen = new Set<string>();
  for (let moment = 1; moment <= whole.calls.length; moment++) {
    for (const when of ['before', 'after'] as const) {
      old = new Map([[STORAGE_KEY, JSON.stringify(OLD)], [WORKOUT_KEY, RUNNING]]);
      const phone = new FakePhone();
      let n = 0;
      phone.around = async (call) => {
        if (++n !== moment) return call();
        if (when === 'after') await call();
        throw new Error('broken');
      };
      const opened = await open(phone);
      const where = `${when} call ${moment}`;
      expectEverything(opened);
      assert.equal(opened.notMoved, !onPhone(opened), where);
      seen.add(onPhone(opened) ? 'new' : 'old');
      const { state } = ready(opened);
      assert.equal(await opened.storage.save({ ...state, sessions: [{ ...state.sessions[0]!, id: 'sess-new', timestamp: 9e12 }, ...state.sessions] }, KEEP), true, where);
      phone.close();
      const next = await open(phone);
      assert.ok(onPhone(next) && !next.notMoved, where);
      assert.deepEqual([ready(next).state.sessions.length, ready(next).state.sessions[0]!.id], [12, 'sess-new'], where);
    }
  }
  assert.deepEqual([...seen].sort(), ['new', 'old']);
});

test('nobody knows if the mark is there: neither of the two is used, and trying again finds out', async (t) => {
  silent(t);
  const phone = new FakePhone();
  phone.around = async (call, name, options) => {
    if (JSON.stringify(options).includes('"moved"')) {
      if (name.endsWith('executeSet')) await call();
      if (phone.files.has('started')) throw new Error('broken');
    }
    return call();
  };
  assert.deepEqual((await open(phone)).result, { status: 'unread' });
  phone.around = (call) => call();
  expectEverything(await open(phone));
});

test('the database does not open: before the move the old data, after it never', async (t) => {
  silent(t);
  const phone = new FakePhone();
  const broken: FakePhone['around'] = async (call, name) => {
    if (name === 'CapacitorSQLite.open') throw new Error('cannot open');
    return call();
  };
  phone.around = broken;
  const before = await open(phone);
  expectEverything(before);
  assert.deepEqual([onPhone(before), before.notMoved], [false, true]);

  phone.close();
  await open(phone);
  phone.close();
  phone.around = broken;
  const after = await open(phone);
  assert.deepEqual([after.result, after.notMoved], [{ status: 'unread' }, false]);
  phone.around = (call) => call();
  expectEverything(await open(phone));
});

test('the marks cannot be read: the database knows if the data was moved', async (t) => {
  silent(t);
  const phone = new FakePhone();
  const noFiles: FakePhone['around'] = async (call, name) => {
    if (name === 'Filesystem.readdir') throw new Error('no files');
    return call();
  };
  phone.around = noFiles;
  const before = await open(phone);
  expectEverything(before);
  assert.deepEqual([onPhone(before), before.notMoved], [false, true]);
  phone.close();
  await open(phone);
  phone.close();
  phone.around = noFiles;
  const after = await open(phone);
  expectEverything(after);
  assert.deepEqual([onPhone(after), after.notMoved], [true, false]);
  phone.close();
  phone.around = async () => {
    throw new Error('nothing works');
  };
  assert.deepEqual((await open(phone)).result, { status: 'unread' });
});

test('an empty database after the move is not a new user, and not the old data', async () => {
  const phone = new FakePhone();
  await open(phone);
  phone.close();
  phone.databases.clear();
  assert.deepEqual((await open(phone)).result, { status: 'unread' });
  assert.ok(old.has(STORAGE_KEY));
});

test('the web storage was emptied after the move: everything is there', async () => {
  const phone = new FakePhone();
  await open(phone);
  phone.close();
  old.clear();
  expectEverything(await open(phone));
});

test('a full web storage does not stop the move', async () => {
  web.full = true;
  const opened = await open(new FakePhone());
  expectEverything(opened);
  assert.ok(onPhone(opened));
});

test('the old data cannot be read: nothing is moved, and nothing is empty', async (t) => {
  silent(t);
  const phone = new FakePhone();
  web.broken = true;
  assert.deepEqual((await open(phone)).result, { status: 'unread' });
  web.broken = false;
  expectEverything(await open(phone));
});

test('damaged data: what can be used is moved, and the rest is kept', async () => {
  const [first, second] = OLD.sessions as [CompletedSession, CompletedSession];
  const better: CompletedSession = { ...first, sets: [{ exerciseId: 'push-up', name: 'Push-Ups', reps: 5, planned: { sets: 4 } }] };
  const noId = { ...second, id: undefined };
  const state = { ...OLD, challenges: 'x', sessions: [first, null, noId, better, second, second] };
  const raw = JSON.stringify(state);
  old.set(STORAGE_KEY, raw);
  const phone = new FakePhone();
  const opened = await open(phone);
  const found = ready(opened);
  assert.deepEqual([onPhone(opened), found.damaged, found.state.challenges], [true, true, []]);
  assert.deepEqual(found.state.sessions, [better, second].sort((a, b) => b.timestamp - a.timestamp));
  assert.deepEqual(ids(found.state.weightedPrs), ids(OLD.weightedPrs));
  const kept = phone.databases.get('calilevel')!.prepare('select body from damaged').all().map(({ body }) => JSON.parse(String(body)));
  assert.deepEqual(kept, [null, JSON.parse(JSON.stringify(noId)), first]);
  assert.deepEqual([old.get(STORAGE_KEY), old.get(`${COPY_KEY}_1`)], [raw, raw]);

  old.set(STORAGE_KEY, '{');
  const nothing = ready(await open(new FakePhone()));
  assert.deepEqual([nothing.damaged, nothing.state], [true, createInitialState()]);
});

test('300 workouts', async () => {
  const [session] = OLD.sessions;
  const sessions = Array.from({ length: 300 }, (_, n) => ({ ...session!, id: `sess-${n}`, timestamp: 3000 - n }));
  old.set(STORAGE_KEY, JSON.stringify({ ...OLD, sessions }));
  const phone = new FakePhone();
  assert.deepEqual(ready(await open(phone)).state.sessions, sessions);
  phone.close();
  assert.deepEqual(ready(await open(phone)).state.sessions, sessions);
});

test('opening twice at the same time is opening once', async () => {
  const first = openStorage();
  assert.equal(openStorage(), first);
  await first;
  assert.notEqual(openStorage(), first, 'trying again later reads again');
});

test('a new user has an empty app, also after the first start', async () => {
  old.clear();
  const phone = new FakePhone();
  for (let n = 0; n < 2; n++) {
    const opened = await open(phone);
    assert.deepEqual([ready(opened).state, ready(opened).damaged, onPhone(opened), old.size], [createInitialState(), false, true, 0]);
    phone.close();
  }
});

test('delete everything: the old data and its copies go too', async () => {
  old.set(`${COPY_KEY}_1`, 'x').set('something else', 'y');
  const phone = new FakePhone();
  const { storage } = await open(phone);
  assert.ok(old.has(STORAGE_KEY));
  assert.equal(await storage.save(createInitialState(), { endWorkout: true, deleteCopies: true }), true);
  assert.deepEqual([...old.keys()], ['something else']);
  phone.close();
  assert.deepEqual(ready(await open(phone)).state, createInitialState());
});
