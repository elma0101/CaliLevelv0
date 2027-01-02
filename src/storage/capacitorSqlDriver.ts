/**
 * SqlDriver on @capacitor-community/sqlite. Written after reading the source of version 9.0.0;
 * read it again before moving to a newer major version.
 */
import type { SQLiteConnection, SQLiteDBConnection } from '@capacitor-community/sqlite';
import type { SqlDriver, SqlStatement } from './sqlDriver';

export type PluginDatabase = Pick<SQLiteDBConnection, 'open' | 'isDBOpen' | 'query' | 'execute' | 'executeSet'>;

export interface PluginConnections
  extends Pick<SQLiteConnection, 'checkConnectionsConsistency' | 'isConnection'> {
  createConnection(database: string, encrypted: boolean, mode: string, version: number, readonly: boolean): Promise<PluginDatabase>;
  retrieveConnection(database: string, readonly: boolean): Promise<PluginDatabase>;
}

export class CapacitorSqlDriver implements SqlDriver {
  private database: PluginDatabase | null = null;

  constructor(
    private readonly connections: PluginConnections,
    private readonly name: string,
  ) {}

  async open(): Promise<void> {
    // After a WebView reload the native side still has the connection and JavaScript does not:
    // creating it would fail. This check closes such a connection, so it can be made again.
    await this.connections.checkConnectionsConsistency();
    const { result: exists } = await this.connections.isConnection(this.name, false);
    // Version 1 without upgrade statements: the plugin then leaves `user_version` to schema.ts.
    const database = exists
      ? await this.connections.retrieveConnection(this.name, false)
      : await this.connections.createConnection(this.name, false, 'no-encryption', 1, false);
    // Opening an open database would leave the first native handle behind.
    if (!(await database.isDBOpen()).result) await database.open();
    // A finished save must survive a dead battery too. Not allowed inside a transaction.
    await database.execute('PRAGMA synchronous = FULL;', false);
    this.database = database;
  }

  async query({ sql, values }: SqlStatement): Promise<Record<string, unknown>[]> {
    const result = await this.opened().query(sql, values);
    return (result.values ?? []) as Record<string, unknown>[];
  }

  async write(statements: SqlStatement[]): Promise<void> {
    // One call with its own transaction. `values` must be there, and flat: with nested lists
    // the Android code writes the values into the SQL text.
    const set = statements.map(({ sql, values }) => ({ statement: sql, values }));
    await this.opened().executeSet(set, true, 'no');
  }

  async runScript(statements: string[]): Promise<void> {
    // The Android code splits the script at `;` followed by a new line.
    await this.opened().execute(statements.map((statement) => `${statement};\n`).join(''), true);
  }

  private opened(): PluginDatabase {
    if (!this.database) throw new Error('The database is not open');
    return this.database;
  }
}
