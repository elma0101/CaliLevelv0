/** SqliteStorage, its driver and the JavaScript of the plugin, on the fake phone with a real SQLite. */
import assert from 'node:assert/strict';
import { test, type TestContext } from 'node:test';
import { SQLiteConnection, type CapacitorSQLitePlugin } from '@capacitor-community/sqlite';
import { buildStepWorkout, createInitialState, SKILL_ROADMAPS } from '../data/calilevelData';
import { FakePhone, pluginOf } from '../test/fakePhone';
import { createSampleState } from '../test/sampleState';
import type { AppState, CompletedSession, WorkoutProgress } from '../types';
import { buildSession } from '../utils/workout';
import { CapacitorSqlDriver } from './capacitorSqlDriver';
import { checkStorage, CHECK_DATABASE } from './checkStorage';
import { readSchemaVersion, SCHEMA_STEPS, updateSchema } from './schema';
import { SqliteStorage } from './sqliteStorage';

const connect = (phone: FakePhone) => new SQLiteConnection(pluginOf(phone) as unknown as CapacitorSQLitePlugin);
const start = (phone: FakePhone, deleteOld?: () => void) => new SqliteStorage(new CapacitorSqlDriver(connect(phone), 'calilevel'), deleteOld);
const silent = (t: TestContext) => t.mock.method(console, 'error', () => undefined);

function progress(id: string, done = 3): WorkoutProgress {
  const plan = buildStepWorkout(SKILL_ROADMAPS[0]!, SKILL_ROADMAPS[0]!.steps[0]!, []);
  let n = 0;
  const records = plan.exercises.map((ex) => Array.from({ length: ex.sets }, () => ({ completed: n++ < done, value: ex.targetValue, doneAt: 1000 + n })));
  return { id, date: '2027-01-01', plan, records, exIndex: 1, setIndex: 1, elapsedSec: 60, savedAt: Date.UTC(2027, 0, 1, 12) };
}
const workout = (n: number): CompletedSession => ({ ...buildSession(progress(`sess-${n}`), 80), timestamp: 1000 * n });
const record = (n: number) => ({ ...createSampleState().weightedPrs[0]!, id: `pr-${n}` });
const mine = (workouts: number): AppState => ({
  ...createInitialState(),
  profile: { ...createInitialState().profile, name: 'Sam’s "phone"; --' },
  sessions: Array.from({ length: workouts }, (_, n) => workout(workouts - n)),
  weightedPrs: [record(1), record(2)],
});
const KEEP = { endWorkout: false, deleteCopies: false };
const json = (value: unknown) => JSON.parse(JSON.stringify(value));

async function read(storage: SqliteStorage) {
  const result = await storage.load();
  assert.ok(result.status === 'ready');
  return result;
}
const rows = (phone: FakePhone, table: string) => phone.databases.get('calilevel')!.prepare(`select count(*) as total from ${table}`).get()!.total;

test('what was saved is there after the app was closed: one row for each workout and record', async () => {
  const phone = new FakePhone();
  const storage = start(phone);
  await read(storage);
  const state = mine(501); // more than one page
  assert.equal(await storage.save(state, KEEP), true);
  assert.equal(await storage.saveWorkout(progress('sess-running')), true);
  phone.close();
  const found = await read(start(phone));
  assert.deepEqual([json(found.state), json(found.unfinished), found.damaged], [json(state), json(progress('sess-running')), false]);
  assert.deepEqual([rows(phone, 'workouts'), rows(phone, 'records'), rows(phone, 'rest')], [501, 2, 2]);
});

test('after the page is loaded again, the native connection is still there', async () => {
  const phone = new FakePhone();
  await start(phone).save(mine(1), KEEP);
  assert.equal((await read(start(phone))).state.sessions.length, 1);
});

test('a save writes only what changed', async () => {
  const phone = new FakePhone();
  const storage = start(phone);
  await storage.save(mine(300), KEEP);
  const { state } = await read(storage);
  const sizes: number[] = [];
  phone.around = (call, name, options) => {
    if (name.endsWith('executeSet')) sizes.push((options.set as unknown[]).length);
    return call();
  };
  await storage.save({ ...state, theme: 'night' }, KEEP);
  await storage.save({ ...state, theme: 'night', sessions: [workout(301), ...state.sessions] }, KEEP);
  await storage.save({ ...state, theme: 'night', sessions: [workout(301), ...state.sessions.slice(1)] }, KEEP);
  assert.deepEqual(sizes, [1, 1, 2], 'the workout of the last save is another object');
  assert.deepEqual((await read(storage)).state.sessions.slice(0, 2).map(({ id }) => id), ['sess-301', 'sess-299']);
});

test('a finished workout comes into the history in the same moment in which it stops to run', async (t) => {
  silent(t);
  const phone = new FakePhone();
  const storage = start(phone);
  await storage.save(mine(1), KEEP);
  await storage.saveWorkout(progress('sess-9'));
  const finished = { ...mine(1), sessions: [buildSession(progress('sess-9')), ...mine(1).sessions] };
  phone.around = async (call, name) => {
    if (name.endsWith('executeSet')) throw new Error('disk full');
    return call();
  };
  assert.equal(await storage.save(finished, { endWorkout: true, deleteCopies: false }), false);
  phone.around = (call) => call();
  let found = await read(start(phone));
  assert.deepEqual([found.state.sessions.length, found.unfinished?.id], [1, 'sess-9']);
  assert.equal(await storage.save(finished, { endWorkout: true, deleteCopies: false }), true);
  found = await read(start(phone));
  assert.deepEqual([found.state.sessions.length, found.unfinished], [2, null]);
});

test('a write that fails halfway changes nothing, and the next save has everything', async (t) => {
  silent(t);
  const phone = new FakePhone();
  const storage = start(phone);
  await storage.save(mine(2), KEEP);
  const sql = phone.databases.get('calilevel')!;
  sql.exec("create trigger full before insert on workouts when new.id = 'sess-4' begin select raise(abort, 'disk full'); end");
  assert.equal(await storage.save({ ...mine(5), theme: 'night' }, KEEP), false);
  assert.deepEqual(json((await read(start(phone))).state), json(mine(2)));
  sql.exec('drop trigger full');
  assert.equal(await storage.save({ ...mine(5), theme: 'night' }, KEEP), true);
  assert.deepEqual(json((await read(start(phone))).state), json({ ...mine(5), theme: 'night' }));
});

test('writes wait for each other, and a failed one does not stop the next', async (t) => {
  silent(t);
  const phone = new FakePhone();
  const storage = start(phone);
  await read(storage);
  let n = 0;
  phone.around = async (call, name) => {
    if (!name.endsWith('executeSet')) return call();
    const turn = ++n;
    await new Promise((resolve) => setTimeout(resolve, 10 - 3 * turn));
    if (turn === 2) throw new Error('disk full');
    return call();
  };
  assert.deepEqual(await Promise.all([1, 2, 3].map((done) => storage.saveWorkout(progress('sess-1', done)))), [true, false, true]);
  assert.equal((await read(storage)).unfinished!.records[0]![1]!.completed && (await read(storage)).unfinished!.records[1]![0]!.completed, true);
});

test('a damaged row is kept apart, and everything else is there', async () => {
  const phone = new FakePhone();
  await start(phone).save(mine(3), KEEP);
  const sql = phone.databases.get('calilevel')!;
  sql.exec("update workouts set body = '{' where id = 'sess-2'; update records set body = 'null' where id = 'pr-1'");
  const first = await read(start(phone));
  assert.deepEqual([first.damaged, first.state.sessions.map(({ id }) => id), first.state.weightedPrs.length, first.state.profile.name], [true, ['sess-3', 'sess-1'], 1, mine(1).profile.name]);
  assert.deepEqual(sql.prepare('select source, body from damaged').all().map((row) => ({ ...row })), [{ source: 'workouts', body: '{' }, { source: 'records', body: 'null' }]);
  assert.equal((await read(start(phone))).damaged, false, 'it is said once');

  sql.exec(`update rest set body = '{"theme":"night","challenges":3}' where id = 'state'`);
  const second = await read(start(phone));
  assert.deepEqual([second.damaged, second.state.theme, second.state.challenges, second.state.sessions.length], [true, 'night', [], 2]);
  assert.equal(rows(phone, 'damaged'), 3);
});

test('a damaged row that cannot be kept: nothing is opened, and trying again works', async (t) => {
  silent(t);
  const phone = new FakePhone();
  await start(phone).save(mine(3), KEEP);
  phone.databases.get('calilevel')!.exec("update workouts set body = '{' where id = 'sess-2'");
  const storage = start(phone);
  phone.around = async (call, name) => {
    if (name.endsWith('executeSet')) throw new Error('disk full');
    return call();
  };
  assert.deepEqual(await storage.load(), { status: 'unread' });
  assert.equal(rows(phone, 'workouts'), 3);
  phone.around = (call) => call();
  assert.equal((await read(storage)).state.sessions.length, 2);
});

test('delete everything: also the damaged rows and the old data, and the rest of it at the next start', async (t) => {
  silent(t);
  const phone = new FakePhone();
  await start(phone).save(mine(3), KEEP);
  phone.databases.get('calilevel')!.exec("update workouts set body = '{' where id = 'sess-2'");
  let old = 'there';
  const broken = start(phone, () => {
    throw new Error('not now');
  });
  await read(broken);
  assert.equal(await broken.save(createInitialState(), { endWorkout: true, deleteCopies: true }), false);
  assert.deepEqual([rows(phone, 'workouts'), rows(phone, 'records'), rows(phone, 'damaged'), old], [0, 0, 0, 'there']);
  phone.close();
  const still = start(phone, () => {
    throw new Error('not now');
  });
  assert.deepEqual(json((await read(still)).state), json(createInitialState()), 'the app opens anyway');
  phone.close();
  const { state } = await read(start(phone, () => void (old = 'gone')));
  assert.deepEqual([json(state), old, rows(phone, 'rest')], [json(createInitialState()), 'gone', 1]);
});

test('the database gets its schema in one transaction, with full safety', async () => {
  const phone = new FakePhone();
  const scripts: Record<string, unknown>[] = [];
  phone.around = (call, name, options) => {
    if (name.endsWith('.execute') || name.endsWith('createConnection')) scripts.push(options);
    return call();
  };
  const driver = new CapacitorSqlDriver(connect(phone), 'calilevel');
  await driver.open();
  await updateSchema(driver);
  await updateSchema(driver);
  assert.equal(await readSchemaVersion(driver), SCHEMA_STEPS.length);
  assert.deepEqual(scripts.map(({ transaction }) => transaction), [undefined, false, true]);
  assert.deepEqual([scripts[0]!.encrypted, scripts[0]!.version, scripts[1]!.statements], [false, 1, 'PRAGMA synchronous = FULL;']);
  assert.doesNotMatch(SCHEMA_STEPS.flat().join(' '), /last_modified|sql_deleted/i);
});

test('steps of the schema run once, and one that fails halfway leaves the version before it', async () => {
  const phone = new FakePhone();
  const driver = new CapacitorSqlDriver(connect(phone), 'calilevel');
  await driver.open();
  const steps = [['create table a (x)'], ['create table b (x)', 'insert into b values (1)']];
  await updateSchema(driver, steps.slice(0, 1));
  await assert.rejects(updateSchema(driver, [steps[0]!, ['create table b (x)', 'not sql']]));
  assert.equal(await readSchemaVersion(driver), 1);
  await updateSchema(driver, steps);
  await updateSchema(driver, steps);
  assert.equal(rows(phone, 'b'), 1);
});

test('a database of a newer app is not touched', async (t) => {
  silent(t);
  const phone = new FakePhone();
  await start(phone).save(mine(3), KEEP);
  phone.databases.get('calilevel')!.exec('pragma user_version = 99');
  const storage = start(phone);
  assert.deepEqual(await storage.load(), { status: 'unread' });
  assert.equal(await storage.save(createInitialState(), KEEP), false);
  assert.equal(rows(phone, 'workouts'), 3);
});

test('Check storage: every line passes, and it has a database of its own', async () => {
  const phone = new FakePhone();
  const connections = connect(phone);
  const storage = new SqliteStorage(new CapacitorSqlDriver(connections, 'calilevel'));
  await storage.save(mine(2), KEEP);
  await storage.saveWorkout(progress('sess-9'));
  for (let n = 0; n < 2; n++) {
    const results = await checkStorage(connections);
    assert.deepEqual(results.map(({ reason }) => reason), Array(7).fill(null));
  }
  const left = phone.databases.get(CHECK_DATABASE)!;
  assert.equal(left.prepare('select count(*) as total from workouts').get()!.total, 0);
  assert.equal(await storage.save({ ...mine(2), theme: 'night' }, KEEP), true, 'the database of the user is still open');
  const found = await read(storage);
  assert.deepEqual([found.state.sessions.length, found.unfinished?.id, found.state.theme], [2, 'sess-9', 'night']);
});

test('Check storage: what fails is said, and the test data is deleted anyway', async (t) => {
  silent(t);
  const phone = new FakePhone();
  phone.around = async (call, name, options) => {
    if (name.endsWith('executeSet') && (options.set as unknown[]).length > 200) throw new Error('disk full');
    return call();
  };
  const results = await checkStorage(connect(phone));
  assert.deepEqual(results.map(({ reason }) => reason === null), [true, true, true, true, false, false, true]);
});
