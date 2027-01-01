import type { SQLiteConnection } from '@capacitor-community/sqlite';

let connections: Promise<SQLiteConnection> | null = null;

/**
 * The one `SQLiteConnection` of the app. NEVER make a second one: its consistency check closes
 * every native connection that it does not know, so also the open database with the data.
 */
export function sqliteConnections(): Promise<SQLiteConnection> {
  connections ??= import('@capacitor-community/sqlite').then(
    ({ CapacitorSQLite, SQLiteConnection }) => new SQLiteConnection(CapacitorSQLite),
  );
  return connections;
}
