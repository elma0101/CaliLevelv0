/** The little that the store needs from SQLite: the plugin in the app, `node:sqlite` in tests. */
export type SqlValue = string | number | null;

export interface SqlStatement {
  sql: string;
  /** Values for the `?` of the statement. They are never written into the SQL text. */
  values: SqlValue[];
}

export interface SqlDriver {
  /** Opens the database, or keeps the one that is open. */
  open(): Promise<void>;
  query(statement: SqlStatement): Promise<Record<string, unknown>[]>;
  /** Runs the statements in one transaction: all of them or none. Never an empty list. */
  write(statements: SqlStatement[]): Promise<void>;
  /** Runs statements without values, for the schema, in one transaction. */
  runScript(statements: string[]): Promise<void>;
}
