/**
 * For the tests only: the native side of the phone, on Node's own SQLite. It does what the Android code of
 * @capacitor-community/sqlite 9.0.0, @capacitor/filesystem and @capacitor/local-notifications 9.0.1 does, for the calls that the app makes.
 */
import { DatabaseSync } from 'node:sqlite';

type Options = Record<string, unknown>;
type Call = (plugin: string, method: string, options: Options) => Promise<unknown>;

export const PLUGINS = {
  CapacitorSQLite: ['checkConnectionsConsistency', 'createConnection', 'closeConnection', 'isDBOpen', 'open', 'query', 'execute', 'executeSet'],
  Filesystem: ['readdir', 'writeFile', 'deleteFile'],
  LocalNotifications: ['checkPermissions', 'requestPermissions', 'createChannel', 'schedule', 'cancel', 'removeDeliveredNotificationsById'],
  KeepAwake: ['keepAwake', 'allowSleep'],
  Haptics: ['vibrate'],
};

export class FakePhone {
  /** They stay when the app is closed. */
  readonly databases = new Map<string, DatabaseSync>();
  readonly files = new Set<string>();
  private readonly connections = new Map<string, { open: boolean }>();
  readonly calls: string[] = [];
  /** May the app send notifications? `prompt`: nobody asked yet. */
  notifications: 'prompt' | 'granted' | 'denied' = 'granted';
  /** What the user answers when the phone asks. */
  answer: 'granted' | 'denied' = 'granted';
  readonly scheduled = new Map<number, { title: string; body: string; channelId: string; at: number }>();
  readonly channels = new Map<string, Options>();
  awake = false;
  vibrations = 0;
  /** Around each call. It may fail, or never end, before or after the real call. */
  around: (call: () => Promise<unknown>, name: string, options: Options) => Promise<unknown> = (call) => call();

  /** The app was closed: native connections go away. What was written stays. */
  close(): void {
    this.connections.clear();
    this.awake = false;
    this.around = (call) => call();
  }

  readonly call: Call = (plugin, method, options) => {
    const name = `${plugin}.${method}`;
    this.calls.push(name);
    return this.around(async () => this.run(name, options), name, options);
  };

  private run(name: string, options: Options): unknown {
    const database = String(options.database);
    const sql = () => {
      if (!this.connections.get(database)?.open) throw new Error('Database not opened');
      return this.databases.get(database)!;
    };
    switch (name) {
      case 'CapacitorSQLite.checkConnectionsConsistency': {
        const known = options.dbNames as string[];
        for (const open of [...this.connections.keys()]) if (!known.includes(open)) this.connections.delete(open);
        const result = known.length > 0 && known.length === this.connections.size;
        if (!result) this.connections.clear();
        return { result };
      }
      case 'CapacitorSQLite.createConnection':
        if (this.connections.has(database)) throw new Error(`Connection ${database} already exists`);
        this.connections.set(database, { open: false });
        return;
      case 'CapacitorSQLite.closeConnection':
        if (!this.connections.delete(database)) throw new Error(`No available connection for database ${database}`);
        return;
      case 'CapacitorSQLite.isDBOpen':
        return { result: this.connections.get(database)!.open };
      case 'CapacitorSQLite.open':
        if (this.connections.get(database)!.open) throw new Error('opened twice');
        if (!this.databases.has(database)) this.databases.set(database, new DatabaseSync(':memory:'));
        this.connections.get(database)!.open = true;
        return;
      case 'CapacitorSQLite.query':
        return { values: sql().prepare(String(options.statement)).all(...(options.values as string[])).map((row) => ({ ...row })) };
      case 'CapacitorSQLite.execute': {
        // The Android code splits the script at `;` and a new line.
        const statements = String(options.statements).split(';\n').filter((text) => text.trim());
        this.write(sql(), options.transaction === true, () => statements.forEach((text) => sql().exec(text)));
        return { changes: { changes: 0 } };
      }
      case 'CapacitorSQLite.executeSet': {
        const set = options.set as { statement: string; values: string[] }[];
        if (set.length === 0) throw new Error('lastId equals -1');
        if (set.some(({ values }) => Array.isArray(values[0]))) throw new Error('The Android code would write these values into the SQL text');
        this.write(sql(), options.transaction === true, () => set.forEach(({ statement, values }) => sql().prepare(statement).run(...values)));
        return { changes: { changes: set.length, values: [] } };
      }
      case 'Filesystem.readdir':
        return { files: [...this.files].map((file) => ({ name: file })) };
      case 'Filesystem.writeFile':
        this.files.add(String(options.path));
        return { uri: `file:///${String(options.path)}` };
      case 'Filesystem.deleteFile':
        if (!this.files.delete(String(options.path))) throw new Error('File does not exist');
        return;
      case 'LocalNotifications.checkPermissions':
        return { display: this.notifications };
      case 'LocalNotifications.requestPermissions':
        if (this.notifications === 'prompt') this.notifications = this.answer;
        return { display: this.notifications };
      case 'LocalNotifications.createChannel':
        this.channels.set(String(options.id), options);
        return;
      case 'LocalNotifications.schedule':
        if (this.notifications !== 'granted') throw new Error('The phone asked for the permission without a reason');
        for (const { id, title, body, channelId, isExactNotification, schedule } of options.notifications as {
          id: number;
          title: string;
          body: string;
          channelId: string;
          isExactNotification?: boolean;
          schedule: { at: string };
        }[]) {
          if (isExactNotification !== false) throw new Error('The settings of the phone opened, for exact alarms');
          if (!this.channels.has(channelId)) throw new Error(`No channel ${channelId}`);
          this.scheduled.set(id, { title, body, channelId, at: Date.parse(schedule.at) });
        }
        return { notifications: [] };
      case 'LocalNotifications.cancel':
        for (const { id } of options.notifications as { id: number }[]) this.scheduled.delete(id);
        return;
      case 'LocalNotifications.removeDeliveredNotificationsById':
        return;
      case 'KeepAwake.keepAwake':
      case 'KeepAwake.allowSleep':
        this.awake = name === 'KeepAwake.keepAwake';
        return;
      case 'Haptics.vibrate':
        this.vibrations++;
        return;
      default:
        throw new Error(`The fake phone does not know ${name}`);
    }
  }

  private write(database: DatabaseSync, transaction: boolean, work: () => void): void {
    if (!transaction) return work();
    database.exec('begin');
    try {
      work();
      database.exec('commit');
    } catch (error) {
      database.exec('rollback');
      throw error;
    }
  }
}

/** The plugin as the app sees it, without the bridge of Capacitor. */
export const pluginOf = (phone: FakePhone): Record<string, (options?: Options) => Promise<unknown>> =>
  Object.fromEntries(
    PLUGINS.CapacitorSQLite.map((method) => [
      method,
      // What goes over the bridge is JSON.
      (options = {}) => phone.call('CapacitorSQLite', method, JSON.parse(JSON.stringify(options))).then((found) => (found === undefined ? undefined : JSON.parse(JSON.stringify(found)))),
    ]),
  );
