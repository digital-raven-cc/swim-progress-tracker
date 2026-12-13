import { useCallback, useEffect, useRef, useState } from "react";
import { getVersion } from "@tauri-apps/api/app";
import { relaunch } from "@tauri-apps/plugin-process";
import { check, type Update } from "@tauri-apps/plugin-updater";
import { backupDatabaseBeforeUpdate } from "../data/backup";
import { getAutoInstallUpdates, setAutoInstallUpdates } from "../data/settings";
import { getErrorMessage } from "../domain/swimming";

export type InstallStep = "backup" | "download" | "install";

export type UpdatePhase =
  | { kind: "idle" }
  | { kind: "checking" }
  | { kind: "upToDate"; checkedAt: Date }
  | { kind: "available"; update: Update }
  | {
      kind: "installing";
      update: Update;
      step: InstallStep;
      downloadedBytes: number;
      totalBytes: number | null;
    }
  | { kind: "checkFailed"; message: string }
  | { kind: "installFailed"; update: Update; message: string };

export const installSupported = !import.meta.env.DEV;

export function useAppUpdater(databaseReady: boolean) {
  const [currentVersion, setCurrentVersion] = useState("");
  const [phase, setPhase] = useState<UpdatePhase>({ kind: "idle" });
  const [dialogOpen, setDialogOpen] = useState(false);
  const [autoInstall, setAutoInstallState] = useState(false);
  const startupCheckDone = useRef(false);
  const busy = useRef(false);

  useEffect(() => {
    getVersion()
      .then(setCurrentVersion)
      .catch(() => setCurrentVersion(""));
  }, []);

  const install = useCallback(async (update: Update) => {
    if (!installSupported || busy.current) return;
    busy.current = true;
    setDialogOpen(true);
    const progress = { downloadedBytes: 0, totalBytes: null as number | null };
    setPhase({ kind: "installing", update, step: "backup", ...progress });

    try {
      await backupDatabaseBeforeUpdate(update.version);
      setPhase({ kind: "installing", update, step: "download", ...progress });

      await update.downloadAndInstall((event) => {
        if (event.event === "Started") {
          progress.totalBytes = event.data.contentLength ?? null;
        } else if (event.event === "Progress") {
          progress.downloadedBytes += event.data.chunkLength;
        }
        setPhase({
          kind: "installing",
          update,
          step: event.event === "Finished" ? "install" : "download",
          ...progress,
        });
      });

      await relaunch();
    } catch (error) {
      setPhase({ kind: "installFailed", update, message: getErrorMessage(error) });
    } finally {
      busy.current = false;
    }
  }, []);

  const checkForUpdates = useCallback(
    async (source: "startup" | "manual") => {
      if (busy.current) return;
      busy.current = true;
      setPhase({ kind: "checking" });

      let found: Update | null = null;
      try {
        found = await check({ timeout: 30_000 });
      } catch (error) {
        setPhase({ kind: "checkFailed", message: getErrorMessage(error) });
        return;
      } finally {
        busy.current = false;
      }

      if (!found) {
        setPhase({ kind: "upToDate", checkedAt: new Date() });
        return;
      }

      setPhase({ kind: "available", update: found });
      const installAutomatically =
        source === "startup" && installSupported && (await getAutoInstallUpdates());
      if (installAutomatically) {
        await install(found);
      } else {
        setDialogOpen(true);
      }
    },
    [install],
  );

  useEffect(() => {
    if (!databaseReady) return;
    getAutoInstallUpdates()
      .then(setAutoInstallState)
      .catch(() => setAutoInstallState(false));

    if (!installSupported || startupCheckDone.current) return;
    startupCheckDone.current = true;
    void checkForUpdates("startup");
  }, [checkForUpdates, databaseReady]);

  const changeAutoInstall = useCallback(async (enabled: boolean) => {
    await setAutoInstallUpdates(enabled);
    setAutoInstallState(enabled);
  }, []);

  const closeDialog = useCallback(() => {
    if (busy.current) return;
    setDialogOpen(false);
    setPhase((current) =>
      current.kind === "installFailed"
        ? { kind: "available", update: current.update }
        : current,
    );
  }, []);

  return {
    currentVersion,
    phase,
    dialogOpen,
    autoInstall,
    checkForUpdates,
    install,
    changeAutoInstall,
    openDialog: () => setDialogOpen(true),
    closeDialog,
  };
}

export type AppUpdater = ReturnType<typeof useAppUpdater>;
