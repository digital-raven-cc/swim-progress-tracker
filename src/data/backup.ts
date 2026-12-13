import { invoke } from "@tauri-apps/api/core";
import { getDatabase } from "./database";
import { buildBackupFileName } from "../updates/backupFileName";

export async function backupDatabaseBeforeUpdate(targetVersion: string): Promise<string> {
  const fileName = buildBackupFileName(targetVersion, new Date());
  const path = await invoke<string>("prepare_backup_file", { fileName });
  const database = await getDatabase();
  await database.execute("VACUUM INTO ?", [path]);
  return path;
}
