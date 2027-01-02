/** "Check storage", in the test app: the real storage of this phone, with a database of its own. The data of the user is never opened. */
import { buildCircuitWorkout, createInitialState, ENDURANCE_CIRCUITS } from '../data/calilevelData';
import type { AppState, WorkoutProgress } from '../types';
import { buildSession } from '../utils/workout';
import { CapacitorSqlDriver, type PluginConnections } from './capacitorSqlDriver';
import { SqliteStorage } from './sqliteStorage';

export const CHECK_DATABASE = 'calilevel_check';
export const MANY = 300;

export interface CheckResult {
  name: string;
  /** Why it failed; null when it passed. */
  reason: string | null;
  ms: number;
}

type Connections = PluginConnections & { closeConnection(database: string, readonly: boolean): Promise<void> };

const progress = (n: number, id = `check-${n}`): WorkoutProgress => {
  const plan = buildCircuitWorkout(ENDURANCE_CIRCUITS[0]!);
  return {
    id,
    date: '2027-01-01',
    plan,
    records: plan.exercises.map((ex) => Array.from({ length: ex.sets }, () => ({ completed: true, value: ex.targetValue, doneAt: 1_798_800_000_123 + n }))),
    exIndex: 0,
    setIndex: 0,
    elapsedSec: 60,
    savedAt: 1_798_800_000_123 + n,
  };
};

function stateWith(workouts: number): AppState {
  const empty = createInitialState();
  const sessions = Array.from({ length: workouts }, (_, n) => buildSession(progress(n), 72.5)).reverse();
  const record = { id: 'check-record', date: '2027-01-01', lift: 'dip' as const, addedKg: 22.5, reps: 5, bodyweightKg: 72.5, estimated1RmKg: 110.8 };
  const goal = { id: 'check-goal', title: 'It’s "100 %"; -- 💪 ذراع', targetValue: 3, currentValue: 1, unit: 'reps', deadlineLabel: '', path: 'skills' as const };
  return { ...empty, profile: { ...empty.profile, name: 'Check' }, sessions, weightedPrs: [record], challenges: [goal] };
}

const NOTHING = { endWorkout: false, deleteCopies: false };

function expect(condition: boolean, reason: string): asserts condition {
  if (!condition) throw new Error(reason);
}

export async function checkStorage(connections: Connections): Promise<CheckResult[]> {
  const results: CheckResult[] = [];
  const driver = new CapacitorSqlDriver(connections, CHECK_DATABASE);
  const close = async () => {
    if ((await connections.isConnection(CHECK_DATABASE, false)).result) await connections.closeConnection(CHECK_DATABASE, false);
  };
  let storage = new SqliteStorage(driver);
  const attempt = async (name: string, task: () => Promise<void>) => {
    const start = performance.now();
    let reason: string | null = null;
    try {
      await task();
    } catch (error) {
      console.error(error);
      reason = error instanceof Error ? error.message : String(error);
    }
    results.push({ name, reason, ms: Math.round(performance.now() - start) });
  };
  const save = async (state: AppState) => expect(await storage.save(state, NOTHING), 'It was not saved');
  /** `running`: the id of the running workout. Its second save is the one that stays. */
  const expectSaved = async (state: AppState, running: string | null = null) => {
    const found = await storage.read();
    expect(!found.damaged, 'Something cannot be used');
    expect(found.state.sessions.length === state.sessions.length, `${found.state.sessions.length} workouts instead of ${state.sessions.length}`);
    expect(JSON.stringify(found.state) === JSON.stringify(state), 'What was read is not what was written');
    expect((found.unfinished?.id ?? null) === running, 'The running workout is not right');
    expect(running === null || found.unfinished?.savedAt === progress(2).savedAt, 'The last set is not there');
  };

  const few = stateWith(3);
  const many = stateWith(MANY);
  await attempt('Open', async () => {
    await close();
    await storage.replaceAll(createInitialState(), null, []);
  });
  await attempt('Write and read', async () => {
    await save(few);
    await expectSaved(few);
  });
  await attempt('Two sets, one right after the other', async () => {
    const first = storage.saveWorkout(progress(1, 'check-running'));
    const second = storage.saveWorkout(progress(2, 'check-running'));
    expect((await first) && (await second), 'It was not saved');
    await expectSaved(few, 'check-running');
  });
  await attempt('A write with a mistake changes nothing', async () => {
    const refused = await driver
      .write([
        { sql: 'delete from workouts', values: [] },
        { sql: 'insert into records (id, body) values (?, ?)', values: ['check', null] },
      ])
      .then(() => false, () => true);
    expect(refused, 'The mistake was accepted');
    await expectSaved(few, 'check-running');
  });
  await attempt(`${MANY} workouts`, async () => {
    await save(many);
    await expectSaved(many, 'check-running');
  });
  await attempt('Close, open again, and read', async () => {
    await close();
    storage = new SqliteStorage(driver);
    await expectSaved(many, 'check-running');
  });
  // Also after a failure.
  await attempt('Delete the test data', async () => {
    await storage.replaceAll(createInitialState(), null, []);
    await expectSaved(createInitialState());
    await close();
  });
  return results;
}
