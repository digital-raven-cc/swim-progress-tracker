import { describe, expect, it } from "vitest";
import { buildBackupFileName } from "./backupFileName";

const fileNamePattern = /^[A-Za-z0-9][A-Za-z0-9._-]*\.db$/;

describe("buildBackupFileName", () => {
  it("includes target version and local timestamp", () => {
    const name = buildBackupFileName("0.4.0", new Date(2026, 11, 3, 9, 5, 7));

    expect(name).toBe("przed-aktualizacja-0.4.0-2026-12-03-09-05-07.db");
  });

  it("never produces path separators or characters rejected by the backend", () => {
    const name = buildBackupFileName("..\\..\\1.0.0+build/7", new Date(2026, 0, 1));

    expect(name).toMatch(fileNamePattern);
    expect(name).not.toContain("\\");
    expect(name).not.toContain("/");
  });

  it("falls back when version has no usable characters", () => {
    expect(buildBackupFileName("+++", new Date(2026, 0, 1))).toContain(
      "przed-aktualizacja-nieznana-",
    );
  });
});
