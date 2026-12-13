import { getDatabase } from "./database";

const autoInstallUpdatesKey = "updates.autoInstall";

async function readSetting(key: string): Promise<string | null> {
  const database = await getDatabase();
  const rows = await database.select<Array<{ value: string }>>(
    "SELECT value FROM app_settings WHERE key = ?",
    [key],
  );
  return rows[0]?.value ?? null;
}

async function writeSetting(key: string, value: string): Promise<void> {
  const database = await getDatabase();
  await database.execute(
    `INSERT INTO app_settings (key, value) VALUES (?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')`,
    [key, value],
  );
}

export async function getAutoInstallUpdates(): Promise<boolean> {
  return (await readSetting(autoInstallUpdatesKey)) === "true";
}

export async function setAutoInstallUpdates(enabled: boolean): Promise<void> {
  await writeSetting(autoInstallUpdatesKey, enabled ? "true" : "false");
}
