import { useState } from "react";
import {
  Alert,
  Box,
  Button,
  FormControlLabel,
  Paper,
  Stack,
  Switch,
  Typography,
} from "@mui/material";
import { getErrorMessage } from "../domain/swimming";
import { installSupported, type AppUpdater, type UpdatePhase } from "../updates/useAppUpdater";

function describePhase(phase: UpdatePhase): { severity: "info" | "success" | "warning" | "error"; text: string } | null {
  switch (phase.kind) {
    case "checking":
      return { severity: "info", text: "Sprawdzanie dostępności aktualizacji..." };
    case "upToDate":
      return {
        severity: "success",
        text: `Masz najnowszą wersję. Sprawdzono o ${phase.checkedAt.toLocaleTimeString("pl-PL")}.`,
      };
    case "available":
      return { severity: "warning", text: `Dostępna jest nowa wersja ${phase.update.version}.` };
    case "installing":
      return { severity: "info", text: `Trwa instalacja wersji ${phase.update.version}...` };
    case "checkFailed":
      return {
        severity: "error",
        text: `Nie udało się sprawdzić aktualizacji. Sprawdź połączenie z internetem lub spróbuj później. Szczegóły: ${phase.message}`,
      };
    case "installFailed":
      return { severity: "error", text: `Instalacja nie powiodła się: ${phase.message}` };
    default:
      return null;
  }
}

export function SettingsPage({ updater }: { updater: AppUpdater }) {
  const [settingError, setSettingError] = useState("");
  const status = describePhase(updater.phase);
  const busy = updater.phase.kind === "checking" || updater.phase.kind === "installing";

  async function toggleAutoInstall(enabled: boolean) {
    try {
      await updater.changeAutoInstall(enabled);
      setSettingError("");
    } catch (error) {
      setSettingError(getErrorMessage(error));
    }
  }

  return (
    <Stack spacing={2.5}>
      <Box className="page-heading">
        <Box>
          <Typography variant="h5">Ustawienia</Typography>
          <Typography variant="body2" color="text.secondary">
            Wersja aplikacji i aktualizacje.
          </Typography>
        </Box>
      </Box>

      <Paper className="section-card settings-card">
        <Box className="settings-row">
          <Box>
            <Typography variant="h6">Aktualizacje</Typography>
            <Typography variant="body2" color="text.secondary">
              Zainstalowana wersja: {updater.currentVersion || "nieznana"}
            </Typography>
          </Box>
          <Stack direction="row" spacing={1}>
            {updater.phase.kind === "available" && (
              <Button variant="contained" onClick={updater.openDialog}>
                Zobacz wersję {updater.phase.update.version}
              </Button>
            )}
            <Button
              variant="outlined"
              disabled={busy}
              onClick={() => void updater.checkForUpdates("manual")}
            >
              Sprawdź aktualizacje
            </Button>
          </Stack>
        </Box>

        {!installSupported && (
          <Alert severity="info">
            Wersja deweloperska: automatyczne sprawdzanie przy starcie i instalacja są
            wyłączone. Ręczne sprawdzenie działa.
          </Alert>
        )}

        {status && <Alert severity={status.severity}>{status.text}</Alert>}

        <FormControlLabel
          control={
            <Switch
              checked={updater.autoInstall}
              onChange={(event) => void toggleAutoInstall(event.target.checked)}
            />
          }
          label="Instaluj aktualizacje automatycznie"
        />
        <Typography variant="body2" color="text.secondary">
          Aplikacja sprawdza dostępność nowej wersji przy każdym uruchomieniu. Gdy ta opcja
          jest włączona, nowa wersja zostanie od razu pobrana i zainstalowana, a aplikacja
          uruchomi się ponownie. Gdy jest wyłączona, zobaczysz komunikat z wyborem.
          Przed każdą instalacją zapisywana jest kopia bazy danych w folderze „backups”
          obok pliku bazy.
        </Typography>
        {settingError && (
          <Alert severity="error">Nie udało się zapisać ustawienia: {settingError}</Alert>
        )}
      </Paper>
    </Stack>
  );
}
