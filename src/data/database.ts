import Database from "@tauri-apps/plugin-sql";

let databasePromise: Promise<Database> | undefined;

export function getDatabase(): Promise<Database> {
  databasePromise ??= Database.load("sqlite:swim-progress-tracker.db").then(
    async (database) => {
      await database.execute("PRAGMA foreign_keys = ON");
      return database;
    },
  );

  return databasePromise;
}
