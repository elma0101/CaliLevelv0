import { Capacitor } from '@capacitor/core';
import type { AppState } from '../types';
import { startAgainInBrowser } from '../utils/storage';
import { browserStorage } from './appStorage';
import type { MoveMark, MoveMarks, Opened } from './phoneStorage';

/** The first database has no number. After "Start again with a backup file", the app uses the next one, and never touches the one before. */
const databaseName = (number: number) => (number === 1 ? 'calilevel' : `calilevel_${number}`);
/** An empty file, with the number of the database behind it. Writing it is the moment when the app changes to that database. */
const DATABASE_FILE = 'calilevel-database-';

/** Fails when it is not known: another database may have older data. */
async function databaseNumber(): Promise<number> {
  const { Filesystem, Directory } = await import('@capacitor/filesystem');
  const { files } = await Filesystem.readdir({ path: '', directory: Directory.Data });
  const numbers = files.filter(({ name }) => name.startsWith(DATABASE_FILE)).map(({ name }) => Number(name.slice(DATABASE_FILE.length)));
  return Math.max(1, ...numbers.filter(Number.isInteger));
}

/** Empty files in the private folder of the app. The phone does not delete them when it needs room. */
const FILES = { started: 'calilevel-move-started', done: 'calilevel-move-done' };

async function fileMarks(): Promise<MoveMarks> {
  const { Filesystem, Directory, Encoding } = await import('@capacitor/filesystem');
  return {
    async read(): Promise<MoveMark> {
      const { files } = await Filesystem.readdir({ path: '', directory: Directory.Data });
      const has = (file: string) => files.some(({ name }) => name === file);
      return has(FILES.done) ? 'done' : has(FILES.started) ? 'started' : null;
    },
    async write(mark) {
      await Filesystem.writeFile({ path: FILES[mark], data: 'yes', directory: Directory.Data, encoding: Encoding.UTF8 });
    },
    async clear() {
      const { files } = await Filesystem.readdir({ path: '', directory: Directory.Data });
      if (files.some(({ name }) => name === FILES.started)) await Filesystem.deleteFile({ path: FILES.started, directory: Directory.Data });
    },
  };
}

let phone: ReturnType<typeof makePhone> | null = null;

async function connect(number: number) {
  const [{ sqliteConnections }, { CapacitorSqlDriver }, { SqliteStorage }, { deleteOldData }] = await Promise.all([
    import('./sqliteConnections'),
    import('./capacitorSqlDriver'),
    import('./sqliteStorage'),
    import('./phoneStorage'),
  ]);
  return new SqliteStorage(new CapacitorSqlDriver(await sqliteConnections(), databaseName(number)), deleteOldData);
}

async function makePhone() {
  const { openPhoneStorage } = await import('./phoneStorage');
  const database = await connect(await databaseNumber());
  const marks = await fileMarks();
  return () => openPhoneStorage(database, marks);
}

let opening: Promise<Opened> | null = null;

/** Two at the same time would move the data twice: the second caller gets the answer of the first. */
export function openStorage(): Promise<Opened> {
  opening ??= open().finally(() => (opening = null));
  return opening;
}

/** The storage of this device, with what is in it. It never fails: `unread` says that the data could not be read. Also for "Try again". */
async function open(): Promise<Opened> {
  if (!Capacitor.isNativePlatform()) return { storage: browserStorage, result: await browserStorage.load(), notMoved: false };
  try {
    phone ??= makePhone();
    return await (await phone)();
  } catch (error) {
    console.error(error);
    phone = null;
    return { storage: browserStorage, result: { status: 'unread' }, notMoved: false };
  }
}

/**
 * The saved data cannot be read, and the user chose a backup. It goes into a new database. The broken one stays as it is.
 * Closed at any moment before the last step, the app is as before. Null: it failed, and nothing was changed.
 */
export async function startAgain(backup: AppState): Promise<Opened | null> {
  try {
    if (Capacitor.isNativePlatform()) {
      const [{ Filesystem, Directory, Encoding }, { startWith }] = await Promise.all([import('@capacitor/filesystem'), import('./phoneStorage')]);
      const number = (await databaseNumber()) + 1;
      await startWith(await connect(number), backup);
      await Filesystem.writeFile({ path: `${DATABASE_FILE}${number}`, data: 'yes', directory: Directory.Data, encoding: Encoding.UTF8 });
      phone = null;
    } else {
      startAgainInBrowser(backup);
    }
  } catch (error) {
    console.error(error);
    return null;
  }
  return openStorage();
}
