import { joinExercises } from '../data/exercises';
import type { AppState, WorkoutProgress } from '../types';
import { removeSamples } from '../utils/samples';
import { usableState, type LoadResult } from '../utils/storage';
import { parseProgress } from '../utils/workout';
import type { AppStorage, SaveOptions } from './appStorage';
import { updateSchema } from './schema';
import { SerialQueue } from './serialQueue';
import type { SqlDriver, SqlStatement } from './sqlDriver';

type Ready = Extract<LoadResult, { status: 'ready' }>;
type List = 'workouts' | 'records';
type Entry = { id: string };
/** Rows of the table `rest`. */
type RestId = 'state' | 'workout' | 'moved' | 'delete_old';

const PAGE = 500;

// The plugin looks for the word that asks SQL to give rows back: keep it out of these texts.
const put = (table: List | 'rest', id: string, value: unknown): SqlStatement => ({
  sql: `insert into ${table} (id, body) values (?, ?) on conflict (id) do update set body = excluded.body`,
  values: [id, JSON.stringify(value)],
});
const remove = (table: List | 'rest', id: string): SqlStatement => ({ sql: `delete from ${table} where id = ?`, values: [id] });
const empty = (table: List | 'rest' | 'damaged'): SqlStatement => ({ sql: `delete from ${table}`, values: [] });
const keepDamaged = (source: string, body: string): SqlStatement => ({ sql: 'insert into damaged (source, body) values (?, ?)', values: [source, body] });

const restOf = ({ sessions: _, weightedPrs: __, ...rest }: AppState) => rest;

/** Only the entries that changed. The app never changes an object: it makes a new one. */
function changesOf(table: List, before: readonly Entry[], now: readonly Entry[]): SqlStatement[] {
  const known = new Map(before.map((entry) => [entry.id, entry]));
  const ids = new Set(now.map(({ id }) => id));
  return [...before.filter(({ id }) => !ids.has(id)).map(({ id }) => remove(table, id)), ...now.filter((entry) => known.get(entry.id) !== entry).map((entry) => put(table, entry.id, entry))];
}

/** The newest workout is the first one in the app, and the last one in the database. */
function changes(before: AppState | null, now: AppState): SqlStatement[] {
  return [
    ...changesOf('workouts', before?.sessions ?? [], [...now.sessions].reverse()),
    ...changesOf('records', before?.weightedPrs ?? [], now.weightedPrs),
    ...(before && JSON.stringify(restOf(before)) === JSON.stringify(restOf(now)) ? [] : [put('rest', 'state', restOf(now))]),
  ];
}

function parse(body: string): unknown {
  try {
    return JSON.parse(body);
  } catch {
    return undefined; // not JSON: the caller keeps it as damaged
  }
}

/** One row for each workout, one for each record, one for the rest, and one for the running workout. */
export class SqliteStorage implements AppStorage {
  private readonly queue = new SerialQueue();
  private opening: Promise<void> | null = null;
  /** What is in the database. */
  private saved: AppState | null = null;

  /** `deleteOld`: deletes the data from before the move. Calling it again is harmless. */
  constructor(
    private readonly driver: SqlDriver,
    private readonly deleteOld: () => void = () => undefined,
  ) {}

  /** Calling it again is harmless, and tries again after a failure. */
  open(): Promise<void> {
    this.opening ??= this.driver
      .open()
      .then(() => updateSchema(this.driver))
      .catch((error: unknown) => {
        this.opening = null;
        throw error;
      });
    return this.opening;
  }

  async load(): Promise<LoadResult> {
    try {
      return await this.read();
    } catch (error) {
      console.error(error);
      return { status: 'unread' };
    }
  }

  save(state: AppState, { endWorkout, deleteCopies }: SaveOptions): Promise<boolean> {
    return this.attempt(async () => {
      const statements = [
        ...(deleteCopies ? [empty('workouts'), empty('records'), empty('damaged'), put('rest', 'delete_old', true)] : []),
        ...changes(deleteCopies ? null : this.saved, state),
        ...(endWorkout ? [remove('rest', 'workout')] : []),
      ];
      if (statements.length > 0) await this.driver.write(statements);
      this.saved = state;
      if (deleteCopies) await this.finishDeleting();
    });
  }

  saveWorkout(progress: WorkoutProgress): Promise<boolean> {
    return this.attempt(() => this.driver.write([put('rest', 'workout', progress)]));
  }

  async clearWorkout(): Promise<void> {
    await this.attempt(() => this.driver.write([remove('rest', 'workout')]));
  }

  /** Fails when it cannot be read. What cannot be used is kept apart first. */
  read(): Promise<Ready> {
    return this.run(async () => {
      const rest = new Map((await this.driver.query({ sql: 'select id, body from rest', values: [] })).map((row) => [row.id as RestId, String(row.body)]));
      // It is not a reason to keep the app closed: again at the next start.
      if (rest.has('delete_old')) await this.finishDeleting().catch((error: unknown) => console.error(error));

      const workouts = await this.list('workouts');
      const records = await this.list('records');
      const raw = rest.get('state');
      const found = raw === undefined ? {} : parse(raw);
      const { state, damaged } = usableState(found);
      const notUsable = [...workouts.damaged, ...records.damaged, ...(raw !== undefined && damaged ? [keepDamaged('rest', raw), put('rest', 'state', restOf(state))] : [])];
      if (notUsable.length > 0) await this.driver.write(notUsable);

      const sessions = (workouts.entries as AppState['sessions']).reverse().sort((a, b) => b.timestamp - a.timestamp);
      this.saved = { ...state, sessions, weightedPrs: records.entries as AppState['weightedPrs'] };
      const progress = rest.get('workout');
      const unfinished = progress === undefined ? null : parseProgress(parse(progress));
      const finished = sessions.some(({ id }) => id === unfinished?.id);
      return { status: 'ready', state: joinExercises(removeSamples(this.saved)), damaged: notUsable.length > 0, unfinished: finished ? null : unfinished };
    });
  }

  /** Replaces everything, in one transaction. Only before the move is done. */
  replaceAll(state: AppState, unfinished: WorkoutProgress | null, notUsable: string[]): Promise<void> {
    return this.run(() =>
      this.driver.write([
        ...(['workouts', 'records', 'rest', 'damaged'] as const).map(empty),
        ...changes(null, state),
        ...(unfinished ? [put('rest', 'workout', unfinished)] : []),
        ...notUsable.map((body) => keepDamaged('old', body)),
      ]),
    );
  }

  isMoved(): Promise<boolean> {
    return this.run(async () => (await this.driver.query({ sql: 'select id from rest where id = ?', values: ['moved' satisfies RestId] })).length > 0);
  }

  setMoved(): Promise<void> {
    return this.run(() => this.driver.write([put('rest', 'moved', true)]));
  }

  private async finishDeleting(): Promise<void> {
    this.deleteOld();
    await this.driver.write([remove('rest', 'delete_old')]);
  }

  private async list(table: List): Promise<{ entries: Entry[]; damaged: SqlStatement[] }> {
    const entries: Entry[] = [];
    const damaged: SqlStatement[] = [];
    for (let last = 0, more = true; more; ) {
      const rows = await this.driver.query({ sql: `select n, id, body from ${table} where n > ? order by n limit ${PAGE}`, values: [last] });
      for (const row of rows) {
        const entry = parse(String(row.body)) as Entry | null | undefined;
        if (entry?.id === row.id) entries.push(entry!);
        else damaged.push(keepDamaged(table, String(row.body)), remove(table, String(row.id)));
      }
      more = rows.length === PAGE;
      if (more) last = Number(rows.at(-1)!.n);
    }
    return { entries, damaged };
  }

  private run<T>(task: () => Promise<T>): Promise<T> {
    return this.queue.run(async () => {
      await this.open();
      return task();
    });
  }

  private async attempt(task: () => Promise<void>): Promise<boolean> {
    try {
      await this.run(task);
      return true;
    } catch (error) {
      console.error(error);
      return false;
    }
  }
}
