# Dzienniczek Zawodnika

Lokalna aplikacja Windows do zapisywania profili pływaków, zawodów i wyników.

## Instalacja

1. Pobierz plik `Dzienniczek Zawodnika_<wersja>_x64-setup.exe` z [najnowszego wydania](https://github.com/digital-raven-cc/swim-progress-tracker/releases/latest).
2. Uruchom instalator. Uprawnienia administratora nie są potrzebne, bo aplikacja instaluje się tylko dla bieżącego użytkownika (`%LOCALAPPDATA%`).
3. Jeśli na komputerze brakuje środowiska Microsoft Edge WebView2, instalator pobierze je automatycznie. Wymaga to połączenia z internetem. W Windows 10 i 11 WebView2 zwykle jest już zainstalowane.

Instalator nie ma płatnego certyfikatu wydawcy, dlatego Windows SmartScreen może pokazać ostrzeżenie „System Windows ochronił ten komputer”. Wybierz „Więcej informacji”, a następnie „Uruchom mimo to”.

## Aktualizacje

- Po uruchomieniu aplikacja sprawdza, czy w repozytorium jest nowsza wersja. Jeśli tak, pokazuje opis zmian i przycisk „Zaktualizuj teraz”.
- W „Ustawieniach” można ręcznie sprawdzić aktualizacje i włączyć opcję „Instaluj aktualizacje automatycznie”.
- Przed instalacją aktualizacji aplikacja zapisuje kopię bazy danych w `%APPDATA%\pl.local.swimprogress\backups`.
- Aktualizacje są podpisane. Aplikacja odrzuca pliki bez poprawnego podpisu.

## Dane

Profile, zawody i wyniki są przechowywane w lokalnej bazie SQLite: `%APPDATA%\pl.local.swimprogress\swim-progress-tracker.db`.

Ta wersja nie szyfruje bazy na poziomie aplikacji. Dane są lokalne, ale nie należy traktować pliku bazy jako zaszyfrowanego sejfu. Do czasu wdrożenia szyfrowania używaj zabezpieczeń konta Windows i szyfrowania dysku.

## Rozwój

Wymagane narzędzia: Node.js LTS, Rust (stable, co najmniej 1.94) oraz Visual Studio Build Tools z obciążeniem „Programowanie aplikacji klasycznych w języku C++”. Uprawnienia administratora ani „Developer PowerShell” nie są potrzebne.

```powershell
npm.cmd install
npm.cmd run tauri dev
```

Jeśli PowerShell zgłasza `running scripts is disabled`, używaj `npm.cmd` zamiast `npm`, albo zezwól na skrypty dla swojego konta: `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`.

Testy i lokalny instalator (bez podpisu aktualizacji):

```powershell
npm.cmd test
cargo test --manifest-path src-tauri/Cargo.toml
npm.cmd run tauri:build:unsigned
```

Instalator powstaje w `src-tauri\target\release\bundle\nsis`. W trybie `tauri dev` aplikacja nie sprawdza aktualizacji automatycznie i nie instaluje ich.

Jeśli pierwszy build kończy się błędem `failed to bundle project: Access is denied. (os error 5)` zaraz po `extracting NSIS`, to najczęściej antywirus blokuje świeżo rozpakowane pliki. Usuń folder `%LOCALAPPDATA%\tauri\nsis-<wersja>` (np. `nsis-3.13`) albo zmień jego nazwę na `NSIS`, a potem uruchom build ponownie.

## Wydawanie nowej wersji

Skrypty uruchamiaj w zwykłym oknie PowerShell (poza VS Code), z katalogu projektu. Pliki `.cmd` w folderze `scripts` można też uruchomić dwukrotnym kliknięciem.

Jednorazowo:

1. `powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\setup-signing-key.ps1`
   - tworzy klucz podpisu w `%USERPROFILE%\.tauri\dzienniczek-zawodnika.key` (poza repozytorium),
   - wpisuje klucz publiczny do `src-tauri\tauri.conf.json`,
   - pomaga dodać sekrety `TAURI_SIGNING_PRIVATE_KEY` i `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` w GitHub.

   Zrób kopię zapasową klucza i hasła. Bez nich zainstalowane aplikacje nie przyjmą kolejnych aktualizacji.

Przy każdym wydaniu:

1. Podnieś wersję w `package.json`, `src-tauri\tauri.conf.json` i `src-tauri\Cargo.toml`.
2. Dopisz sekcję `## [<wersja>]` w `CHANGELOG.md`. Jej treść trafi do opisu wydania i okna aktualizacji.
3. `powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\publish-to-github.ps1 -Release`
   - tworzy commit i wysyła go do GitHub,
   - tworzy tag `v<wersja>`, który uruchamia workflow `.github\workflows\release.yml`,
   - workflow testuje projekt, buduje i podpisuje instalator oraz publikuje wydanie z plikiem `latest.json` dla aktualizatora.

## Licencja

GPL-3.0-or-later. Szczegóły w pliku `LICENSE` w repozytorium.
