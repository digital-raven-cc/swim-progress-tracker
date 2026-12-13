<#
.SYNOPSIS
    Wysyła projekt do GitHub i opcjonalnie publikuje wydanie.

.DESCRIPTION
    Uruchamiaj na prywatnym komputerze, poza VS Code, z katalogu projektu:

        powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\publish-to-github.ps1

    albo dwukrotnie kliknij scripts\publish-to-github.cmd.

    Skrypt:
      1. przy pierwszym uruchomieniu tworzy repozytorium git i dołącza do historii z GitHub
         (commit z plikiem LICENSE), bez nadpisywania czegokolwiek,
      2. ustawia lokalnie tożsamość autora commitów (nie zmienia globalnej konfiguracji git),
      3. sprawdza, czy do commita nie trafią klucze, bazy danych ani pliki tymczasowe,
      4. tworzy commit i wysyła gałąź main,
      5. na żądanie tworzy tag v<wersja>, który uruchamia budowanie wydania w GitHub Actions.

    Można go uruchamiać wielokrotnie, np. po każdej zmianie wersji.

.PARAMETER Release
    Od razu publikuje wydanie dla bieżącej wersji, bez pytania.

.PARAMETER CommitMessage
    Opis commita. Domyślnie "Dzienniczek Zawodnika v<wersja>".
#>
[CmdletBinding()]
param(
    [string]$Repository = 'digital-raven-cc/swim-progress-tracker',
    [string]$RemoteUrl,
    [string]$Branch = 'main',
    [string]$CommitMessage,
    [switch]$Release
)

. (Join-Path $PSScriptRoot 'common.ps1')
trap {
    Write-Host ''
    Write-Host "BŁĄD: $($_.Exception.Message)" -ForegroundColor Red
    exit 1
}

$authorName = 'Robert Malara'
$authorEmail = '33216907+digital-raven-cc@users.noreply.github.com'
$coAuthorTrailer = 'Co-authored-by: Copilot <223556219+Copilot@users.noreply.github.com>'
if (-not $RemoteUrl) { $RemoteUrl = "https://github.com/$Repository.git" }

function Invoke-Git {
    return Invoke-Captured -FilePath 'git' -Arguments $args
}

function Test-Git {
    return (Invoke-Captured -FilePath 'git' -Arguments $args -AllowFailure).ExitCode -eq 0
}

function Get-Lines([string]$Text) {
    return @($Text -split "`r?`n" | Where-Object { $_ })
}

Assert-Command 'git' 'Zainstaluj Git for Windows z https://git-scm.com i uruchom skrypt ponownie.'
Set-Location $script:RepoRoot

Write-Step 'Sprawdzam projekt'
$version = Get-AppVersion
$tag = "v$version"
if ((Get-ConfiguredPubkey) -eq $script:PubkeyPlaceholder) {
    throw 'Brak klucza publicznego aktualizacji. Najpierw uruchom scripts\setup-signing-key.ps1.'
}
$changelog = Read-Utf8 (Join-Path $script:RepoRoot 'CHANGELOG.md')
if ($changelog -notmatch "(?m)^## \[$([regex]::Escape($version))\]") {
    throw "CHANGELOG.md nie ma sekcji '## [$version]'. Opisz zmiany tej wersji."
}
Write-Ok "Wersja $version, klucz publiczny i opis zmian są gotowe."

Write-Step 'Repozytorium git'
if (-not (Test-Path (Join-Path $script:RepoRoot '.git'))) {
    Invoke-Git init --quiet -b $Branch | Out-Null
    Write-Ok "Utworzono repozytorium (gałąź $Branch)."
}
$currentBranch = (Invoke-Git branch --show-current).Output
if ($currentBranch -ne $Branch) {
    throw "Bieżąca gałąź to '$currentBranch'. Przełącz się na '$Branch' (git switch $Branch)."
}
Invoke-Git config user.name $authorName | Out-Null
Invoke-Git config user.email $authorEmail | Out-Null
Write-Ok "Autor commitów w tym repozytorium: $authorName <$authorEmail>"

$remote = Invoke-Captured -FilePath 'git' -Arguments @('remote', 'get-url', 'origin') -AllowFailure
if ($remote.ExitCode -ne 0) {
    Invoke-Git remote add origin $RemoteUrl | Out-Null
    Write-Ok "Dodano zdalne repozytorium origin: $RemoteUrl"
}
elseif ($remote.Output -ne $RemoteUrl) {
    throw "origin wskazuje na $($remote.Output), a oczekiwano $RemoteUrl."
}

Write-Step 'Pobieram stan z GitHub'
Invoke-Git fetch --quiet --tags origin | Out-Null
$remoteRef = "refs/remotes/origin/$Branch"
$hasRemoteBranch = Test-Git rev-parse --verify --quiet $remoteRef
$hasLocalCommit = Test-Git rev-parse --verify --quiet HEAD
if ($hasRemoteBranch -and -not $hasLocalCommit) {
    Invoke-Git reset --quiet $remoteRef | Out-Null
    $restored = @(Get-Lines (Invoke-Git -c core.quotePath=false ls-files --deleted).Output)
    foreach ($file in $restored) {
        Invoke-Git checkout '--' $file | Out-Null
    }
    Write-Ok "Dołączono do historii z GitHub. Pobrane pliki: $(if ($restored) { $restored -join ', ' } else { 'brak' })"
}
elseif ($hasRemoteBranch -and -not (Test-Git merge-base --is-ancestor $remoteRef HEAD)) {
    throw "Gałąź $Branch na GitHub ma zmiany, których nie ma lokalnie. Pobierz je: git pull --rebase origin $Branch"
}
else {
    Write-Ok 'Historia lokalna jest zgodna z GitHub.'
}

Write-Step 'Przygotowuję commit'
Invoke-Git add --all | Out-Null
$staged = @(Get-Lines (Invoke-Git -c core.quotePath=false diff --cached --name-only).Output)
$forbidden = @($staged | Where-Object {
        $_ -match '(^|/)(node_modules|target|_requirements-to-be-deleted)/' -or
        $_ -match '\.(key|pem|pfx|db|db-shm|db-wal)$' -or
        $_ -match '(^|/)\.env(\..*)?$'
    })
if ($forbidden.Count -gt 0) {
    Invoke-Git rm -r --cached --quiet '--' @forbidden | Out-Null
    throw "Te pliki nie mogą trafić do repozytorium (uzupełnij .gitignore):$([Environment]::NewLine)$($forbidden -join [Environment]::NewLine)"
}

if ($staged.Count -gt 0) {
    if (-not $CommitMessage) { $CommitMessage = "Dzienniczek Zawodnika $tag" }
    Invoke-Git commit --quiet -m $CommitMessage -m $coAuthorTrailer | Out-Null
    $author = (Invoke-Git log -1 '--format=%an <%ae>').Output
    if ($author -ne "$authorName <$authorEmail>") {
        throw "Commit ma nieoczekiwanego autora: $author"
    }
    Write-Ok "Utworzono commit ($($staged.Count) plików): $CommitMessage"
}
else {
    Write-Ok 'Brak nowych zmian do zatwierdzenia.'
}

Write-Step 'Wysyłam do GitHub'
$range = if ($hasRemoteBranch) { "$remoteRef..HEAD" } else { 'HEAD' }
$pending = @(Get-Lines (Invoke-Git log --oneline $range).Output)
if ($pending.Count -gt 0) {
    $pending | ForEach-Object { Write-Host "    $_" }
    if (-not (Confirm-Choice "Wysłać $($pending.Count) commit(y) do $RemoteUrl (gałąź $Branch)?")) {
        Write-Note 'Przerwano. Nic nie zostało wysłane.'
        return
    }
    git push --set-upstream origin $Branch
    Assert-ExitCode 'git push'
    Write-Ok 'Wysłano.'
}
else {
    Write-Ok "GitHub ma już wszystkie commity gałęzi $Branch."
}

Write-Step "Wydanie $tag"
$remoteTag = (Invoke-Git ls-remote --tags origin "refs/tags/$tag").Output
if ($remoteTag) {
    Write-Ok "Tag $tag już jest na GitHub. Aby wydać nową wersję, podnieś wersję w package.json, src-tauri\tauri.conf.json, src-tauri\Cargo.toml i dopisz sekcję w CHANGELOG.md."
    return
}
if (-not $Release -and -not (Confirm-Choice "Opublikować wydanie ${tag}? GitHub Actions zbuduje i podpisze instalator." $false)) {
    Write-Note "Pominięto. Aby opublikować później, uruchom skrypt z parametrem -Release."
    return
}

$secretNames = @('TAURI_SIGNING_PRIVATE_KEY', 'TAURI_SIGNING_PRIVATE_KEY_PASSWORD')
$secretsChecked = $false
if (Get-Command gh -ErrorAction SilentlyContinue) {
    $secretList = Invoke-Captured -FilePath 'gh' -Arguments @('secret', 'list', '--repo', $Repository) -AllowFailure
    if ($secretList.ExitCode -eq 0) {
        $missing = @($secretNames | Where-Object { $secretList.Output -notmatch "(?m)^$_\s" })
        if ($missing.Count -gt 0) {
            throw "Brakuje sekretów GitHub: $($missing -join ', '). Uruchom scripts\setup-signing-key.ps1."
        }
        $secretsChecked = $true
        Write-Ok 'Sekrety podpisu są ustawione.'
    }
}
if (-not $secretsChecked -and -not (Confirm-Choice "Czy sekrety $($secretNames -join ' i ') są dodane w https://github.com/$Repository/settings/secrets/actions ?" $false)) {
    Write-Note 'Najpierw dodaj sekrety (scripts\setup-signing-key.ps1), potem uruchom skrypt z parametrem -Release.'
    return
}

$head = (Invoke-Git rev-parse HEAD).Output
$localTag = Invoke-Captured -FilePath 'git' -Arguments @('rev-parse', '--verify', '--quiet', "refs/tags/$tag^{commit}") -AllowFailure
if ($localTag.ExitCode -eq 0) {
    if ($localTag.Output -ne $head) {
        throw "Lokalny tag $tag wskazuje inny commit niż HEAD. Usuń go (git tag -d $tag) albo podnieś wersję."
    }
}
else {
    Invoke-Git tag -a $tag -m "Dzienniczek Zawodnika $tag" | Out-Null
}
git push origin "refs/tags/$tag"
Assert-ExitCode "Wysyłanie tagu $tag"
Write-Ok "Wysłano tag $tag. Budowanie trwa zwykle kilkanaście minut."
Write-Ok "Postęp: https://github.com/$Repository/actions"
Write-Ok "Wydanie: https://github.com/$Repository/releases/tag/$tag"
