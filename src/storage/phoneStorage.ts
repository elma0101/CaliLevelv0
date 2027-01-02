/**
 * Where the data is on the phone, and its one move from the web storage to SQLite.
 *
 * 1. Read the old data. 2. Write it to SQLite in one transaction. 3. Read it back and compare. 4. Mark the move as done.
 * Until step 4, the old data is the truth, and what is in SQLite is written again at the next start. From step 4 on, it is
 * only SQLite. The old data stays on the phone as it was, until "Delete everything".
 */
import type { AppState, WorkoutProgress } from '../types';
import { deleteAppState, loadAppState, type LoadResult } from '../utils/storage';
import { browserStorage, type AppStorage } from './appStorage';
import type { SqliteStorage } from './sqliteStorage';

/**
 * A second mark, outside of the database, for when the database cannot be opened or is empty suddenly:
 * then nothing else says that the old data is not the truth any more. `started`: step 4 began, and may be done.
 */
export type MoveMark = 'started' | 'done' | null;
export interface MoveMarks {
  read(): Promise<MoveMark>;
  write(mark: 'started' | 'done'): Promise<void>;
  /** Step 4 did not happen. */
  clear(): Promise<void>;
}

export interface Opened {
  storage: AppStorage;
  result: LoadResult;
  /** The data could not be moved: the app goes on with the old storage, and must say so. */
  notMoved: boolean;
}

export async function openPhoneStorage(database: SqliteStorage, marks: MoveMarks): Promise<Opened> {
  const unread: Opened = { storage: database, result: { status: 'unread' }, notMoved: false };
  let mark: MoveMark | 'unknown';
  try {
    mark = await marks.read();
  } catch (error) {
    console.error(error);
    mark = 'unknown'; // the database may know it
  }

  let moved: boolean;
  try {
    moved = await database.isMoved();
  } catch (error) {
    console.error(error);
    return mark === null ? goOnWithTheOld(loadAppState()) : unread;
  }

  if (moved) {
    if (mark !== 'done') await marks.write('done').catch((error: unknown) => console.error(error)); // again at the next start
    return { storage: database, result: await database.load(), notMoved: false };
  }
  // It was moved, and this is another, empty database. The data is not lost silently, and the old copy is not shown as if it were new.
  if (mark === 'done') return unread;

  if (mark === 'unknown') return goOnWithTheOld(loadAppState());

  const old = loadAppState();
  if (old.status === 'unread') return { storage: browserStorage, result: old, notMoved: false };
  try {
    const result = await copy(database, old);
    await marks.write('started');
    return { storage: database, result: (await finish(database, marks)) ? result : { status: 'unread' }, notMoved: false };
  } catch (error) {
    console.error(error);
    await marks.clear().catch((reason: unknown) => console.error(reason));
    return goOnWithTheOld(old);
  }
}

/** Writes a backup into a new database, checks it, and marks it as the truth. Fails when one of it did not work. */
export async function startWith(database: SqliteStorage, backup: AppState): Promise<void> {
  await copy(database, { status: 'ready', state: backup, damaged: false, unfinished: null });
  await database.setMoved();
}

const goOnWithTheOld = (result: LoadResult): Opened => ({ storage: browserStorage, result, notMoved: result.status === 'ready' });

/** Steps 2 and 3. */
async function copy(database: SqliteStorage, old: Extract<LoadResult, { status: 'ready' }>): Promise<LoadResult> {
  const { state, notUsable } = withIds(old.state);
  await database.replaceAll(state, old.unfinished, notUsable);
  const found = await database.read();
  if (contents(found.state, found.unfinished) !== contents(state, old.unfinished)) throw new Error('The moved data is not the same as the old data');
  return { ...found, damaged: old.damaged || notUsable.length > 0 };
}

/** Step 4. False when nobody can say if the mark is there: then neither of the two storages may be used. */
async function finish(database: SqliteStorage, marks: MoveMarks): Promise<boolean> {
  try {
    await database.setMoved();
  } catch (error) {
    console.error(error);
    try {
      if (!(await database.isMoved())) throw new NotMarkedError('The move could not be marked as done');
    } catch (reason) {
      if (reason instanceof NotMarkedError) throw reason;
      console.error(reason);
      return false;
    }
  }
  await marks.write('done').catch((error: unknown) => console.error(error)); // again at the next start
  return true;
}

class NotMarkedError extends Error {}

/**
 * A row needs an id, and one id is one row. The old storage did not check that.
 * The same workout twice: the one with its sets, as in an import. What has no row is kept as it was.
 */
function withIds(state: AppState): { state: AppState; notUsable: string[] } {
  const notUsable: string[] = [];
  const once = <T extends { id: string }>(list: T[], isBetter: (entry: T, than: T) => boolean): T[] => {
    const found = new Map<string, T>();
    for (const entry of list) {
      if (typeof entry?.id !== 'string') {
        notUsable.push(JSON.stringify(entry));
        continue;
      }
      const same = found.get(entry.id);
      const keep = same && !isBetter(entry, same) ? same : entry;
      const other = keep === same ? entry : same;
      if (other && JSON.stringify(other) !== JSON.stringify(keep)) notUsable.push(JSON.stringify(other));
      found.set(entry.id, keep);
    }
    return [...found.values()];
  };
  return {
    state: {
      ...state,
      sessions: once(state.sessions, (entry, than) => Boolean(entry.sets) && !than.sets),
      weightedPrs: once(state.weightedPrs, () => false),
    },
    notUsable,
  };
}

/** Everything, as one text. The order of the workouts is not a part of it: the database has its own. */
function contents({ sessions, weightedPrs, ...rest }: AppState, unfinished: WorkoutProgress | null): string {
  const sorted = (list: { id: string }[]) => [...list].sort((a, b) => (a.id < b.id ? -1 : 1));
  const inOrder = (_: string, value: unknown) =>
    typeof value === 'object' && value !== null && !Array.isArray(value) ? Object.fromEntries(Object.entries(value).sort(([a], [b]) => (a < b ? -1 : 1))) : value;
  return JSON.stringify([sorted(sessions), sorted(weightedPrs), rest, unfinished], inOrder);
}

/** For `SqliteStorage`: the data from before the move. */
export const deleteOldData = deleteAppState;
