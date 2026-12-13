import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  LinearProgress,
  Typography,
} from "@mui/material";
import { installSupported, type AppUpdater, type InstallStep } from "./useAppUpdater";

const stepLabels: Record<InstallStep, string> = {
  backup: "Zapisywanie kopii bazy danych...",
  download: "Pobieranie aktualizacji...",
  install: "Instalowanie. Aplikacja za chwilę uruchomi się ponownie.",
};

function formatMegabytes(bytes: number): string {
  return `${(bytes / 1024 / 1024).toLocaleString("pl-PL", { maximumFractionDigits: 1 })} MB`;
}

export function UpdateDialog({ updater }: { updater: AppUpdater }) {
  const { phase, dialogOpen, closeDialog, install } = updater;

  if (
    phase.kind !== "available" &&
    phase.kind !== "installing" &&
    phase.kind !== "installFailed"
  ) {
    return null;
  }

  const { update } = phase;
  const installing = phase.kind === "installing";
  const percent =
    installing && phase.totalBytes
      ? Math.min(100, Math.round((phase.downloadedBytes / phase.totalBytes) * 100))
      : null;

  return (
    <Dialog open={dialogOpen} onClose={installing ? undefined : closeDialog} fullWidth maxWidth="sm">
      <DialogTitle>Dostępna nowa wersja {update.version}</DialogTitle>
      <DialogContent>
        <Box sx={{ display: "grid", gap: 2 }}>
          <Typography color="text.secondary">
            Zainstalowana wersja: {update.currentVersion}
          </Typography>
          {update.body && (
            <Typography sx={{ whiteSpace: "pre-wrap" }}>{update.body}</Typography>
          )}

          {phase.kind === "available" && (
            <Alert severity="info">
              Przed instalacją aplikacja zapisze kopię bazy danych. Potem zamknie się na
              chwilę i uruchomi ponownie. Twoje dane pozostaną na tym komputerze.
            </Alert>
          )}

          {phase.kind === "available" && !installSupported && (
            <Alert severity="warning">
              To jest wersja deweloperska. Instalacja aktualizacji działa tylko w
              zainstalowanej aplikacji.
            </Alert>
          )}

          {installing && (
            <Box sx={{ display: "grid", gap: 1 }}>
              <Typography>{stepLabels[phase.step]}</Typography>
              <LinearProgress
                variant={percent === null ? "indeterminate" : "determinate"}
                value={percent ?? undefined}
              />
              {phase.step === "download" && phase.downloadedBytes > 0 && (
                <Typography variant="caption" color="text.secondary">
                  {formatMegabytes(phase.downloadedBytes)}
                  {phase.totalBytes ? ` z ${formatMegabytes(phase.totalBytes)}` : ""}
                </Typography>
              )}
            </Box>
          )}

          {phase.kind === "installFailed" && (
            <Alert severity="error">
              Nie udało się zainstalować aktualizacji: {phase.message}
            </Alert>
          )}
        </Box>
      </DialogContent>
      {!installing && (
        <DialogActions>
          <Button onClick={closeDialog}>Później</Button>
          <Button
            variant="contained"
            disabled={!installSupported}
            onClick={() => void install(update)}
          >
            {phase.kind === "installFailed" ? "Spróbuj ponownie" : "Zaktualizuj teraz"}
          </Button>
        </DialogActions>
      )}
    </Dialog>
  );
}
