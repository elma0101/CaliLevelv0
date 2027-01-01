import { Capacitor } from '@capacitor/core';
import { browserStorage } from './appStorage';
import type { MoveMark, MoveMarks, Opened } from './phoneStorage';

const DATABASE = 'calilevel';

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

async function makePhone() {
  const [{ sqliteConnections }, { CapacitorSqlDriver }, { SqliteStorage }, { deleteOldData, openPhoneStorage }] = await Promise.all([
    import('./sqliteConnections'),
    import('./capacitorSqlDriver'),
    import('./sqliteStorage'),
    import('./phoneStorage'),
  ]);
  const database = new SqliteStorage(new CapacitorSqlDriver(await sqliteConnections(), DATABASE), deleteOldData);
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
