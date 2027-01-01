/** The SQLite schema, as numbered steps. The version is SQLite's own `user_version`. */
import type { SqlDriver } from './sqlDriver';

/** The database was made by a newer version of the app. It is left untouched. */
export class NewerDatabaseError extends Error {
  override name = 'NewerDatabaseError';
}

/**
 * Step n brings the database from version n - 1 to n. NEVER edit a step that has shipped: add
 * a new one. Never name columns `last_modified` and `sql_deleted`: with both, the SQLite plugin
 * turns deletions into updates.
 */
export const SCHEMA_STEPS: readonly (readonly string[])[] = [
  [
    // `n`: the order in which they were added. `body`: JSON.
    'create table workouts (n integer primary key, id text not null unique, body text not null)',
    'create table records (n integer primary key, id text not null unique, body text not null)',
    // `state`: everything else. `workout`: the one that is running. `moved`, `delete_old`: see phoneStorage.ts.
    'create table rest (id text primary key not null, body text not null)',
    // What could not be used, as it was. It goes away only with "Delete everything".
    'create table damaged (n integer primary key, source text not null, body text not null)',
  ],
];

export async function readSchemaVersion(driver: SqlDriver): Promise<number> {
  const [row] = await driver.query({ sql: 'PRAGMA user_version', values: [] });
  const version = row?.user_version;
  if (typeof version !== 'number') throw new Error('The database version could not be read');
  return version;
}

export async function updateSchema(driver: SqlDriver, steps = SCHEMA_STEPS): Promise<void> {
  const current = await readSchemaVersion(driver);
  if (current > steps.length) {
    throw new NewerDatabaseError(`Database version ${current}, but this app knows ${steps.length}`);
  }
  for (let version = current + 1; version <= steps.length; version++) {
    // One transaction: a step and its number are written together or not at all.
    await driver.runScript([...steps[version - 1]!, `PRAGMA user_version = ${version}`]);
  }
}
