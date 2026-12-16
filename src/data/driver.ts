/** The small slice of SQLite the app relies on. expo-sqlite implements it on device, node:sqlite in tests. */
export type SqlValue = string | number | null;

export interface Driver {
  exec(sql: string): Promise<void>;
  run(sql: string, params?: SqlValue[]): Promise<void>;
  all<T>(sql: string, params?: SqlValue[]): Promise<T[]>;
  close(): Promise<void>;
}
