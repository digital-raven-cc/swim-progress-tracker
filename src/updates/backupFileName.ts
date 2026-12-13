function pad(value: number): string {
  return String(value).padStart(2, "0");
}

export function buildBackupFileName(targetVersion: string, now: Date): string {
  const safeVersion =
    targetVersion.replace(/[^0-9A-Za-z.-]/g, "-").replace(/^[.-]+/, "") || "nieznana";
  const stamp = [
    now.getFullYear(),
    pad(now.getMonth() + 1),
    pad(now.getDate()),
    pad(now.getHours()),
    pad(now.getMinutes()),
    pad(now.getSeconds()),
  ].join("-");

  return `przed-aktualizacja-${safeVersion}-${stamp}.db`;
}
