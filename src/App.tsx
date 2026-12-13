import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import {
  Alert,
  AppBar,
  Box,
  Button,
  Chip,
  CssBaseline,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  MenuItem,
  Paper,
  Snackbar,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  ThemeProvider,
  Toolbar,
  Typography,
  createTheme,
} from "@mui/material";
import AddRoundedIcon from "@mui/icons-material/AddRounded";
import AssessmentOutlinedIcon from "@mui/icons-material/AssessmentOutlined";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import DeleteOutlineRoundedIcon from "@mui/icons-material/DeleteOutlineRounded";
import EventOutlinedIcon from "@mui/icons-material/EventOutlined";
import GroupsOutlinedIcon from "@mui/icons-material/GroupsOutlined";
import PoolRoundedIcon from "@mui/icons-material/PoolRounded";
import QueryStatsRoundedIcon from "@mui/icons-material/QueryStatsRounded";
import SettingsOutlinedIcon from "@mui/icons-material/SettingsOutlined";
import { getDatabase } from "./data/database";
import {
  listMeets,
  listProfiles,
  listResults,
  removeProfile,
  removeResult,
  saveMeet,
  saveProfile,
  saveResult,
  type Meet,
  type Profile,
  type ProfileInput,
  type ResultRecord,
} from "./data/repository";
import {
  formatSwimTime,
  getErrorMessage,
  parseSwimTime,
  strokes,
  type ResultStatus,
  type Stroke,
} from "./domain/swimming";
import { SettingsPage } from "./pages/SettingsPage";
import { UpdateDialog } from "./updates/UpdateDialog";
import { useAppUpdater } from "./updates/useAppUpdater";
import "./App.css";

type Page = "overview" | "profiles" | "meets" | "results" | "settings";

const theme = createTheme({
  palette: {
    mode: "light",
    primary: { main: "#126b65", dark: "#0d514d", light: "#d8eeeb" },
    secondary: { main: "#e89a45" },
    background: { default: "#f5f7fb", paper: "#ffffff" },
    text: { primary: "#172b3a", secondary: "#647583" },
    divider: "#e6ebf0",
  },
  shape: { borderRadius: 14 },
  typography: {
    fontFamily: '"Inter", "Segoe UI", Arial, sans-serif',
    h4: { fontWeight: 750, letterSpacing: "-0.04em" },
    h5: { fontWeight: 700, letterSpacing: "-0.025em" },
    h6: { fontWeight: 700 },
    button: { fontWeight: 650, textTransform: "none" },
  },
  components: {
    MuiButton: {
      styleOverrides: {
        root: { borderRadius: 10, paddingInline: 16 },
        contained: { boxShadow: "none" },
      },
    },
    MuiPaper: {
      styleOverrides: {
        rounded: { backgroundImage: "none" },
      },
    },
    MuiTableCell: {
      styleOverrides: {
        head: { color: "#647583", fontWeight: 650, whiteSpace: "nowrap" },
        root: { borderColor: "#e6ebf0" },
      },
    },
  },
});

const pageItems: Array<{
  page: Page;
  label: string;
  icon: typeof AssessmentOutlinedIcon;
}> = [
  { page: "overview", label: "Przegląd", icon: AssessmentOutlinedIcon },
  { page: "profiles", label: "Zawodnicy", icon: GroupsOutlinedIcon },
  { page: "meets", label: "Zawody", icon: EventOutlinedIcon },
  { page: "results", label: "Wyniki", icon: QueryStatsRoundedIcon },
  { page: "settings", label: "Ustawienia", icon: SettingsOutlinedIcon },
];

const pageTitles: Record<Page, string> = {
  overview: "Przegląd",
  profiles: "Zawodnicy",
  meets: "Zawody",
  results: "Wyniki",
  settings: "Ustawienia",
};

function todayAsDateInput(): string {
  const date = new Date();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

function formatDate(value: string): string {
  return new Intl.DateTimeFormat("pl-PL", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${value}T00:00:00Z`));
}

function strokeLabel(stroke: Stroke): string {
  return strokes.find((item) => item.value === stroke)?.label ?? stroke;
}

function resultLabel(result: ResultRecord): string {
  if (result.resultStatus === "disqualified") {
    return `Dyskwalifikacja (${result.disqualificationCode})`;
  }
  return formatSwimTime(result.timeCentiseconds ?? 0);
}

type ProfileDialogProps = {
  open: boolean;
  profile: Profile | null;
  onClose: () => void;
  onSave: (input: ProfileInput, id?: string) => Promise<void>;
};

function ProfileDialog({
  open,
  profile,
  onClose,
  onSave,
}: ProfileDialogProps) {
  const [name, setName] = useState("");
  const [school, setSchool] = useState("");
  const [className, setClassName] = useState("");
  const [birthDate, setBirthDate] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setName(profile?.name ?? "");
    setSchool(profile?.school ?? "");
    setClassName(profile?.className ?? "");
    setBirthDate(profile?.birthDate ?? "");
    setError("");
  }, [open, profile]);

  async function submit() {
    if (!name.trim()) {
      setError("Podaj imię i nazwisko zawodnika.");
      return;
    }

    setSaving(true);
    setError("");
    try {
      await onSave({
        name: name.trim(),
        school: school.trim() || null,
        className: className.trim() || null,
        birthDate: birthDate || null,
      }, profile?.id);
      onClose();
    } catch (saveError) {
      setError(getErrorMessage(saveError));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm">
      <DialogTitle>{profile ? "Edytuj profil" : "Nowy zawodnik"}</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
          {error && <Alert severity="error">{error}</Alert>}
          <TextField
            autoFocus
            required
            label="Imię i nazwisko"
            value={name}
            onChange={(event) => setName(event.target.value)}
            fullWidth
          />
          <TextField
            label="Szkoła lub klub"
            value={school}
            onChange={(event) => setSchool(event.target.value)}
            fullWidth
          />
          <Box className="form-grid">
            <TextField
              label="Klasa"
              value={className}
              onChange={(event) => setClassName(event.target.value)}
            />
            <TextField
              label="Data urodzenia"
              type="date"
              value={birthDate}
              onChange={(event) => setBirthDate(event.target.value)}
              slotProps={{ inputLabel: { shrink: true } }}
            />
          </Box>
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2.5 }}>
        <Button onClick={onClose} color="inherit">Anuluj</Button>
        <Button onClick={() => void submit()} variant="contained" disabled={saving}>
          Zapisz profil
        </Button>
      </DialogActions>
    </Dialog>
  );
}

type MeetDialogProps = {
  open: boolean;
  onClose: () => void;
  onSave: (meet: Omit<Meet, "id">) => Promise<void>;
};

function MeetDialog({ open, onClose, onSave }: MeetDialogProps) {
  const [eventDate, setEventDate] = useState(todayAsDateInput());
  const [location, setLocation] = useState("");
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setEventDate(todayAsDateInput());
    setLocation("");
    setName("");
    setError("");
  }, [open]);

  async function submit() {
    if (!eventDate || !location.trim()) {
      setError("Podaj datę i miejscowość zawodów.");
      return;
    }

    setSaving(true);
    setError("");
    try {
      await onSave({
        eventDate,
        location: location.trim(),
        name: name.trim() || null,
      });
      onClose();
    } catch (saveError) {
      setError(getErrorMessage(saveError));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm">
      <DialogTitle>Dodaj zawody</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
          {error && <Alert severity="error">{error}</Alert>}
          <TextField
            required
            label="Data zawodów"
            type="date"
            value={eventDate}
            onChange={(event) => setEventDate(event.target.value)}
            slotProps={{ inputLabel: { shrink: true } }}
          />
          <TextField
            required
            label="Miejscowość"
            value={location}
            onChange={(event) => setLocation(event.target.value)}
          />
          <TextField
            label="Nazwa zawodów (opcjonalnie)"
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2.5 }}>
        <Button onClick={onClose} color="inherit">Anuluj</Button>
        <Button onClick={() => void submit()} variant="contained" disabled={saving}>
          Zapisz zawody
        </Button>
      </DialogActions>
    </Dialog>
  );
}

type ResultDialogProps = {
  open: boolean;
  profiles: Profile[];
  meets: Meet[];
  onClose: () => void;
  onSave: (result: Parameters<typeof saveResult>[0]) => Promise<void>;
};

function ResultDialog({
  open,
  profiles,
  meets,
  onClose,
  onSave,
}: ResultDialogProps) {
  const [profileId, setProfileId] = useState("");
  const [isTraining, setIsTraining] = useState(false);
  const [meetId, setMeetId] = useState("");
  const [eventDate, setEventDate] = useState(todayAsDateInput());
  const [distance, setDistance] = useState("50");
  const [stroke, setStroke] = useState<Stroke>("freestyle");
  const [status, setStatus] = useState<ResultStatus>("time");
  const [time, setTime] = useState("");
  const [disqualificationCode, setDisqualificationCode] = useState("");
  const [points, setPoints] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setProfileId(profiles[0]?.id ?? "");
    setIsTraining(false);
    setMeetId(meets[0]?.id ?? "");
    setEventDate(todayAsDateInput());
    setDistance("50");
    setStroke("freestyle");
    setStatus("time");
    setTime("");
    setDisqualificationCode("");
    setPoints("");
    setError("");
  }, [open, profiles, meets]);

  async function submit() {
    const distanceMeters = Number(distance);
    const selectedMeet = meets.find((meet) => meet.id === meetId);
    const timeCentiseconds = status === "time" ? parseSwimTime(time) : null;
    const parsedPoints = points.trim() ? Number(points) : null;

    if (!profileId) {
      setError("Najpierw utwórz profil zawodnika.");
      return;
    }
    if (!Number.isInteger(distanceMeters) || distanceMeters <= 0) {
      setError("Dystans musi być dodatnią liczbą całkowitą.");
      return;
    }
    if (isTraining && !eventDate) {
      setError("Podaj datę startu treningowego.");
      return;
    }
    if (!isTraining && !selectedMeet) {
      setError("Dodaj zawody lub wybierz zawody z listy.");
      return;
    }
    if (status === "time" && timeCentiseconds === null) {
      setError("Wpisz czas w formacie 52,24 lub 1:31,91.");
      return;
    }
    if (status === "disqualified" && !disqualificationCode.trim()) {
      setError("Podaj kod dyskwalifikacji.");
      return;
    }
    if (
      parsedPoints !== null &&
      (!Number.isSafeInteger(parsedPoints) || parsedPoints < 0)
    ) {
      setError("Punkty muszą być nieujemną liczbą całkowitą.");
      return;
    }

    setSaving(true);
    setError("");
    try {
      await onSave({
        profileId,
        isTraining,
        meetId: isTraining ? null : meetId,
        eventDate: isTraining ? eventDate : selectedMeet!.eventDate,
        distanceMeters,
        stroke,
        resultStatus: status,
        timeCentiseconds,
        disqualificationCode:
          status === "disqualified" ? disqualificationCode.trim() : null,
        points: isTraining ? null : parsedPoints,
      });
      onClose();
    } catch (saveError) {
      setError(getErrorMessage(saveError));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm">
      <DialogTitle>Dodaj start</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
          {error && <Alert severity="error">{error}</Alert>}
          <TextField
            select
            label="Zawodnik"
            value={profileId}
            onChange={(event) => setProfileId(event.target.value)}
            disabled={profiles.length === 0}
          >
            {profiles.map((profile) => (
              <MenuItem key={profile.id} value={profile.id}>{profile.name}</MenuItem>
            ))}
          </TextField>
          <TextField
            select
            label="Rodzaj startu"
            value={isTraining ? "training" : "official"}
            onChange={(event) => setIsTraining(event.target.value === "training")}
          >
            <MenuItem value="official">Zawody</MenuItem>
            <MenuItem value="training">Start treningowy</MenuItem>
          </TextField>
          {isTraining ? (
            <TextField
              label="Data startu"
              type="date"
              value={eventDate}
              onChange={(event) => setEventDate(event.target.value)}
              slotProps={{ inputLabel: { shrink: true } }}
            />
          ) : (
            <TextField
              select
              label="Zawody"
              value={meetId}
              onChange={(event) => setMeetId(event.target.value)}
              disabled={meets.length === 0}
              helperText={meets.length === 0 ? "Najpierw dodaj zawody." : undefined}
            >
              {meets.map((meet) => (
                <MenuItem key={meet.id} value={meet.id}>
                  {formatDate(meet.eventDate)} · {meet.location}
                  {meet.name ? ` · ${meet.name}` : ""}
                </MenuItem>
              ))}
            </TextField>
          )}
          <Box className="form-grid">
            <TextField
              label="Dystans (m)"
              type="number"
              value={distance}
              onChange={(event) => setDistance(event.target.value)}
              slotProps={{ htmlInput: { min: 1, step: 1 } }}
            />
            <TextField
              select
              label="Styl"
              value={stroke}
              onChange={(event) => setStroke(event.target.value as Stroke)}
            >
              {strokes.map((item) => (
                <MenuItem key={item.value} value={item.value}>{item.label}</MenuItem>
              ))}
            </TextField>
          </Box>
          <TextField
            select
            label="Wynik"
            value={status}
            onChange={(event) => setStatus(event.target.value as ResultStatus)}
          >
            <MenuItem value="time">Czas</MenuItem>
            <MenuItem value="disqualified">Dyskwalifikacja</MenuItem>
          </TextField>
          {status === "time" ? (
            <TextField
              label="Czas"
              placeholder="52,24"
              value={time}
              onChange={(event) => setTime(event.target.value)}
              helperText="Zapisz setne sekundy, np. 52,24 lub 1:31,91."
            />
          ) : (
            <TextField
              label="Kod dyskwalifikacji"
              value={disqualificationCode}
              onChange={(event) => setDisqualificationCode(event.target.value)}
            />
          )}
          <TextField
            label="Punkty (opcjonalnie)"
            type="number"
            value={points}
            onChange={(event) => setPoints(event.target.value)}
            disabled={isTraining}
            helperText={isTraining ? "Starty treningowe nie otrzymują punktów." : undefined}
            slotProps={{ htmlInput: { min: 0, step: 1 } }}
          />
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2.5 }}>
        <Button onClick={onClose} color="inherit">Anuluj</Button>
        <Button
          onClick={() => void submit()}
          variant="contained"
          disabled={saving || profiles.length === 0 || (!isTraining && meets.length === 0)}
        >
          Zapisz start
        </Button>
      </DialogActions>
    </Dialog>
  );
}

function App() {
  const [page, setPage] = useState<Page>("overview");
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [meets, setMeets] = useState<Meet[]>([]);
  const [results, setResults] = useState<ResultRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [databaseReady, setDatabaseReady] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [notice, setNotice] = useState("");
  const [profileDialogOpen, setProfileDialogOpen] = useState(false);
  const [editingProfile, setEditingProfile] = useState<Profile | null>(null);
  const [meetDialogOpen, setMeetDialogOpen] = useState(false);
  const [resultDialogOpen, setResultDialogOpen] = useState(false);
  const [profileFilter, setProfileFilter] = useState("all");
  const [strokeFilter, setStrokeFilter] = useState("all");
  const [distanceFilter, setDistanceFilter] = useState("all");
  const [typeFilter, setTypeFilter] = useState("all");

  const reload = useCallback(async () => {
    const [nextProfiles, nextMeets, nextResults] = await Promise.all([
      listProfiles(),
      listMeets(),
      listResults(),
    ]);
    setProfiles(nextProfiles);
    setMeets(nextMeets);
    setResults(nextResults);
  }, []);

  useEffect(() => {
    async function boot() {
      try {
        await getDatabase();
        await reload();
        setDatabaseReady(true);
      } catch (error) {
        setLoadError(getErrorMessage(error));
      } finally {
        setLoading(false);
      }
    }

    void boot();
  }, [reload]);

  const updater = useAppUpdater(databaseReady);

  const visibleResults = useMemo(
    () =>
      results.filter((result) => {
        if (profileFilter !== "all" && result.profileId !== profileFilter) return false;
        if (strokeFilter !== "all" && result.stroke !== strokeFilter) return false;
        if (distanceFilter !== "all" && result.distanceMeters !== Number(distanceFilter)) {
          return false;
        }
        if (typeFilter === "training" && !result.isTraining) return false;
        if (typeFilter === "official" && result.isTraining) return false;
        return true;
      }),
    [distanceFilter, profileFilter, results, strokeFilter, typeFilter],
  );

  async function saveAndReload(action: () => Promise<void>, message: string) {
    await action();
    await reload();
    setNotice(message);
    setLoadError("");
  }

  async function deleteProfile(profile: Profile) {
    const confirmed = window.confirm(
      `Usunąć profil ${profile.name} razem z przypisanymi wynikami?`,
    );
    if (!confirmed) return;
    try {
      await saveAndReload(
        () => removeProfile(profile.id),
        "Profil i jego wyniki zostały usunięte.",
      );
    } catch (error) {
      setLoadError(getErrorMessage(error));
    }
  }

  async function deleteResult(result: ResultRecord) {
    const confirmed = window.confirm(
      `Usunąć start ${result.distanceMeters} m, ${strokeLabel(result.stroke)}?`,
    );
    if (!confirmed) return;
    try {
      await saveAndReload(() => removeResult(result.id), "Wynik został usunięty.");
    } catch (error) {
      setLoadError(getErrorMessage(error));
    }
  }

  function openProfileEditor(profile?: Profile) {
    setEditingProfile(profile ?? null);
    setProfileDialogOpen(true);
  }

  const recentResults = results.slice(0, 5);

  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <Box className="app-shell">
        <Box component="aside" className="sidebar">
          <Box className="brand">
            <Box className="brand-mark"><PoolRoundedIcon /></Box>
            <Box>
              <Typography variant="subtitle1" sx={{ fontWeight: 750 }}>Dzienniczek</Typography>
              <Typography variant="caption" color="text.secondary">Zawodnika</Typography>
            </Box>
          </Box>
          <Typography className="nav-caption">MENU</Typography>
          <List className="nav-list" disablePadding>
            {pageItems.map(({ page: itemPage, label, icon: Icon }) => (
              <ListItemButton
                key={itemPage}
                selected={page === itemPage}
                onClick={() => setPage(itemPage)}
                className="nav-item"
              >
                <ListItemIcon><Icon fontSize="small" /></ListItemIcon>
                <ListItemText primary={label} />
              </ListItemButton>
            ))}
          </List>
          <Box className="sidebar-footer">
            <Typography variant="caption" color="text.secondary">
              Dane zapisywane lokalnie
            </Typography>
            <Typography variant="caption" color="text.secondary">
              {updater.currentVersion ? `Wersja ${updater.currentVersion}` : ""}
            </Typography>
          </Box>
        </Box>

        <Box component="main" className="main-area">
          <AppBar position="static" color="transparent" elevation={0} className="topbar">
            <Toolbar disableGutters className="topbar-content">
              <Box>
                <Typography variant="caption" color="text.secondary">PŁYWANIE / POSTĘPY</Typography>
                <Typography variant="h6">{pageTitles[page]}</Typography>
              </Box>
              <Stack direction="row" spacing={1} className="topbar-actions">
                <Button
                  variant="outlined"
                  startIcon={<AddRoundedIcon />}
                  onClick={() => openProfileEditor()}
                >
                  Zawodnik
                </Button>
                <Button
                  variant="contained"
                  startIcon={<AddRoundedIcon />}
                  onClick={() => setResultDialogOpen(true)}
                >
                  Dodaj start
                </Button>
              </Stack>
            </Toolbar>
          </AppBar>

          <Box className="page-content">
            {loadError && (
              <Alert
                severity="error"
                action={
                  <IconButton
                    aria-label="Zamknij komunikat"
                    color="inherit"
                    size="small"
                    onClick={() => setLoadError("")}
                  >
                    <CloseRoundedIcon fontSize="inherit" />
                  </IconButton>
                }
              >
                {loading ? "Nie udało się otworzyć lokalnej bazy danych: " : ""}
                {loadError}
              </Alert>
            )}

            {loading ? (
              <Paper className="empty-panel">
                <Typography color="text.secondary">Otwieranie lokalnej bazy danych...</Typography>
              </Paper>
            ) : page === "overview" ? (
              <OverviewPage
                profileCount={profiles.length}
                meetCount={meets.length}
                resultCount={results.length}
                recentResults={recentResults}
                onNavigate={setPage}
                onAddProfile={() => openProfileEditor()}
                onAddMeet={() => setMeetDialogOpen(true)}
                onAddResult={() => setResultDialogOpen(true)}
              />
            ) : page === "profiles" ? (
              <ProfilesPage
                profiles={profiles}
                onAdd={() => openProfileEditor()}
                onEdit={openProfileEditor}
                onDelete={(profile) => void deleteProfile(profile)}
              />
            ) : page === "meets" ? (
              <MeetsPage meets={meets} onAdd={() => setMeetDialogOpen(true)} />
            ) : page === "settings" ? (
              <SettingsPage updater={updater} />
            ) : (
              <ResultsPage
                results={visibleResults}
                profiles={profiles}
                profileFilter={profileFilter}
                strokeFilter={strokeFilter}
                distanceFilter={distanceFilter}
                typeFilter={typeFilter}
                onProfileFilter={setProfileFilter}
                onStrokeFilter={setStrokeFilter}
                onDistanceFilter={setDistanceFilter}
                onTypeFilter={setTypeFilter}
                onAdd={() => setResultDialogOpen(true)}
                onDelete={(result) => void deleteResult(result)}
              />
            )}
          </Box>
        </Box>
      </Box>

      <ProfileDialog
        open={profileDialogOpen}
        profile={editingProfile}
        onClose={() => setProfileDialogOpen(false)}
        onSave={(input, id) =>
          saveAndReload(
            () => saveProfile(input, id),
            id ? "Profil został zaktualizowany." : "Profil zawodnika został dodany.",
          )
        }
      />
      <MeetDialog
        open={meetDialogOpen}
        onClose={() => setMeetDialogOpen(false)}
        onSave={(meet) => saveAndReload(() => saveMeet(meet), "Zawody zostały dodane.")}
      />
      <ResultDialog
        open={resultDialogOpen}
        profiles={profiles}
        meets={meets}
        onClose={() => setResultDialogOpen(false)}
        onSave={(result) => saveAndReload(() => saveResult(result), "Start został zapisany.")}
      />
      <UpdateDialog updater={updater} />
      <Snackbar
        open={Boolean(notice)}
        autoHideDuration={4000}
        onClose={() => setNotice("")}
        message={notice}
      />
    </ThemeProvider>
  );
}

type OverviewPageProps = {
  profileCount: number;
  meetCount: number;
  resultCount: number;
  recentResults: ResultRecord[];
  onNavigate: (page: Page) => void;
  onAddProfile: () => void;
  onAddMeet: () => void;
  onAddResult: () => void;
};

function OverviewPage({
  profileCount,
  meetCount,
  resultCount,
  recentResults,
  onNavigate,
  onAddProfile,
  onAddMeet,
  onAddResult,
}: OverviewPageProps) {
  return (
    <Stack spacing={3}>
      <Box className="welcome-panel">
        <Box className="welcome-copy">
          <Chip label="TWOJE POSTĘPY, W JEDNYM MIEJSCU" size="small" />
          <Typography variant="h4">Każdy start ma znaczenie.</Typography>
          <Typography color="text.secondary">
            Zapisuj wyniki zawodników i obserwuj, jak zmieniają się ich czasy.
          </Typography>
        </Box>
        <Box className="welcome-actions">
          <Button variant="contained" startIcon={<AddRoundedIcon />} onClick={onAddProfile}>
            Dodaj zawodnika
          </Button>
          <Button variant="outlined" onClick={onAddMeet}>Dodaj zawody</Button>
        </Box>
        <Box className="welcome-decoration" aria-hidden="true">
          <span /><span /><span /><span /><span />
        </Box>
      </Box>

      <Box className="stat-grid">
        <StatCard label="Zawodnicy" value={profileCount} icon={<GroupsOutlinedIcon />} />
        <StatCard label="Zawody" value={meetCount} icon={<EventOutlinedIcon />} />
        <StatCard label="Zapisane starty" value={resultCount} icon={<QueryStatsRoundedIcon />} />
      </Box>

      <Paper className="section-card">
        <Box className="section-heading">
          <Box>
            <Typography variant="h6">Ostatnie starty</Typography>
            <Typography variant="body2" color="text.secondary">
              Wyniki zapisane w tym urządzeniu
            </Typography>
          </Box>
          <Button onClick={() => onNavigate("results")}>Wszystkie wyniki</Button>
        </Box>
        {recentResults.length === 0 ? (
          <EmptyState
            title="Tu pojawią się pierwsze wyniki"
            description="Dodaj zawodnika, zawody i zapisz jego start."
            actionLabel="Dodaj start"
            onAction={onAddResult}
          />
        ) : (
          <ResultsTable results={recentResults} compact />
        )}
      </Paper>
    </Stack>
  );
}

function StatCard({
  label,
  value,
  icon,
}: {
  label: string;
  value: number;
  icon: ReactNode;
}) {
  return (
    <Paper className="stat-card">
      <Box className="stat-icon">{icon}</Box>
      <Typography variant="h5">{value}</Typography>
      <Typography variant="body2" color="text.secondary">{label}</Typography>
    </Paper>
  );
}

function ProfilesPage({
  profiles,
  onAdd,
  onEdit,
  onDelete,
}: {
  profiles: Profile[];
  onAdd: () => void;
  onEdit: (profile: Profile) => void;
  onDelete: (profile: Profile) => void;
}) {
  return (
    <Stack spacing={2.5}>
      <PageHeading
        title="Profile zawodników"
        description="Zarządzaj osobnymi profilami na tym urządzeniu."
        buttonLabel="Dodaj zawodnika"
        onAdd={onAdd}
      />
      {profiles.length === 0 ? (
        <EmptyState
          title="Nie ma jeszcze profili"
          description="Dodaj pierwszy profil, aby zacząć zapisywać wyniki."
          actionLabel="Utwórz profil"
          onAction={onAdd}
        />
      ) : (
        <Box className="profile-grid">
          {profiles.map((profile) => (
            <Paper key={profile.id} className="profile-card">
              <Box className="profile-avatar">
                {profile.name.trim().charAt(0).toLocaleUpperCase("pl-PL")}
              </Box>
              <Box className="profile-details">
                <Typography variant="h6">{profile.name}</Typography>
                <Typography variant="body2" color="text.secondary">
                  {profile.school || "Nie podano szkoły lub klubu"}
                </Typography>
                {(profile.className || profile.birthDate) && (
                  <Typography variant="caption" color="text.secondary">
                    {[profile.className, profile.birthDate ? formatDate(profile.birthDate) : null]
                      .filter(Boolean)
                      .join(" · ")}
                  </Typography>
                )}
              </Box>
              <Box className="profile-actions">
                <Button size="small" onClick={() => onEdit(profile)}>Edytuj</Button>
                <IconButton
                  size="small"
                  aria-label={`Usuń profil ${profile.name}`}
                  onClick={() => onDelete(profile)}
                >
                  <DeleteOutlineRoundedIcon fontSize="small" />
                </IconButton>
              </Box>
            </Paper>
          ))}
        </Box>
      )}
    </Stack>
  );
}

function MeetsPage({ meets, onAdd }: { meets: Meet[]; onAdd: () => void }) {
  return (
    <Stack spacing={2.5}>
      <PageHeading
        title="Zawody"
        description="Dodaj wydarzenie, aby przypisać do niego oficjalne starty."
        buttonLabel="Dodaj zawody"
        onAdd={onAdd}
      />
      {meets.length === 0 ? (
        <EmptyState
          title="Brak dodanych zawodów"
          description="Zawody mogą mieć nazwę, datę i miejscowość. Nazwa jest opcjonalna."
          actionLabel="Dodaj zawody"
          onAction={onAdd}
        />
      ) : (
        <TableContainer component={Paper} className="table-card">
          <Table>
            <TableHead>
              <TableRow>
                <TableCell>Data</TableCell>
                <TableCell>Miejscowość</TableCell>
                <TableCell>Nazwa zawodów</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {meets.map((meet) => (
                <TableRow key={meet.id} hover>
                  <TableCell>{formatDate(meet.eventDate)}</TableCell>
                  <TableCell>{meet.location}</TableCell>
                  <TableCell>{meet.name || "Bez nazwy"}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}
    </Stack>
  );
}

type ResultsPageProps = {
  results: ResultRecord[];
  profiles: Profile[];
  profileFilter: string;
  strokeFilter: string;
  distanceFilter: string;
  typeFilter: string;
  onProfileFilter: (value: string) => void;
  onStrokeFilter: (value: string) => void;
  onDistanceFilter: (value: string) => void;
  onTypeFilter: (value: string) => void;
  onAdd: () => void;
  onDelete: (result: ResultRecord) => void;
};

function ResultsPage({
  results,
  profiles,
  profileFilter,
  strokeFilter,
  distanceFilter,
  typeFilter,
  onProfileFilter,
  onStrokeFilter,
  onDistanceFilter,
  onTypeFilter,
  onAdd,
  onDelete,
}: ResultsPageProps) {
  return (
    <Stack spacing={2.5}>
      <PageHeading
        title="Wyniki i starty"
        description="Przeglądaj starty treningowe oraz wyniki z zawodów."
        buttonLabel="Dodaj start"
        onAdd={onAdd}
      />
      <Paper className="filter-card">
        <TextField
          select
          label="Zawodnik"
          value={profileFilter}
          onChange={(event) => onProfileFilter(event.target.value)}
        >
          <MenuItem value="all">Wszyscy zawodnicy</MenuItem>
          {profiles.map((profile) => (
            <MenuItem key={profile.id} value={profile.id}>{profile.name}</MenuItem>
          ))}
        </TextField>
        <TextField
          select
          label="Styl"
          value={strokeFilter}
          onChange={(event) => onStrokeFilter(event.target.value)}
        >
          <MenuItem value="all">Wszystkie style</MenuItem>
          {strokes.map((stroke) => (
            <MenuItem key={stroke.value} value={stroke.value}>{stroke.label}</MenuItem>
          ))}
        </TextField>
        <TextField
          select
          label="Dystans"
          value={distanceFilter}
          onChange={(event) => onDistanceFilter(event.target.value)}
        >
          <MenuItem value="all">Wszystkie dystanse</MenuItem>
          {[25, 50, 100, 200, 400, 800, 1500].map((distance) => (
            <MenuItem key={distance} value={String(distance)}>{distance} m</MenuItem>
          ))}
        </TextField>
        <TextField
          select
          label="Rodzaj startu"
          value={typeFilter}
          onChange={(event) => onTypeFilter(event.target.value)}
        >
          <MenuItem value="all">Wszystkie</MenuItem>
          <MenuItem value="official">Z zawodów</MenuItem>
          <MenuItem value="training">Treningowe</MenuItem>
        </TextField>
      </Paper>
      {results.length === 0 ? (
        <EmptyState
          title="Nie znaleziono wyników"
          description="Zmień filtry albo dodaj pierwszy start."
          actionLabel="Dodaj start"
          onAction={onAdd}
        />
      ) : (
        <ResultsTable results={results} onDelete={onDelete} />
      )}
    </Stack>
  );
}

function ResultsTable({
  results,
  compact = false,
  onDelete,
}: {
  results: ResultRecord[];
  compact?: boolean;
  onDelete?: (result: ResultRecord) => void;
}) {
  return (
    <TableContainer>
      <Table size={compact ? "small" : "medium"}>
        <TableHead>
          <TableRow>
            <TableCell>Data</TableCell>
            <TableCell>Zawodnik</TableCell>
            <TableCell>Konkurencja</TableCell>
            <TableCell>Wynik</TableCell>
            <TableCell>Źródło</TableCell>
            <TableCell align="right">Punkty</TableCell>
            {onDelete && <TableCell align="right" />}
          </TableRow>
        </TableHead>
        <TableBody>
          {results.map((result) => (
            <TableRow key={result.id} hover>
              <TableCell>{formatDate(result.eventDate)}</TableCell>
              <TableCell>{result.profileName}</TableCell>
              <TableCell>{result.distanceMeters} m · {strokeLabel(result.stroke)}</TableCell>
              <TableCell>
                <Typography sx={{ fontWeight: 650 }}>{resultLabel(result)}</Typography>
              </TableCell>
              <TableCell>
                <Chip
                  size="small"
                  variant="outlined"
                  color={result.isTraining ? "default" : "primary"}
                  label={
                    result.isTraining
                      ? "Trening"
                      : [result.meetLocation, result.meetName].filter(Boolean).join(" · ")
                  }
                />
              </TableCell>
              <TableCell align="right">{result.points ?? "-"}</TableCell>
              {onDelete && (
                <TableCell align="right">
                  <IconButton
                    size="small"
                    aria-label="Usuń start"
                    onClick={() => onDelete(result)}
                  >
                    <DeleteOutlineRoundedIcon fontSize="small" />
                  </IconButton>
                </TableCell>
              )}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableContainer>
  );
}

function PageHeading({
  title,
  description,
  buttonLabel,
  onAdd,
}: {
  title: string;
  description: string;
  buttonLabel: string;
  onAdd: () => void;
}) {
  return (
    <Box className="page-heading">
      <Box>
        <Typography variant="h5">{title}</Typography>
        <Typography variant="body2" color="text.secondary">{description}</Typography>
      </Box>
      <Button variant="contained" startIcon={<AddRoundedIcon />} onClick={onAdd}>
        {buttonLabel}
      </Button>
    </Box>
  );
}

function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
}: {
  title: string;
  description: string;
  actionLabel: string;
  onAction: () => void;
}) {
  return (
    <Paper className="empty-panel">
      <Box className="empty-icon"><PoolRoundedIcon /></Box>
      <Typography variant="h6">{title}</Typography>
      <Typography color="text.secondary">{description}</Typography>
      <Button variant="contained" onClick={onAction}>{actionLabel}</Button>
    </Paper>
  );
}

export default App;
