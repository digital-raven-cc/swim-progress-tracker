<#
.SYNOPSIS
    Tworzy klucz podpisu aktualizacji i wpisuje klucz publiczny do src-tauri\tauri.conf.json.

.DESCRIPTION
    Uruchamiaj na prywatnym komputerze, poza VS Code, z katalogu projektu:

        powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\setup-signing-key.ps1

    albo dwukrotnie kliknij scripts\setup-signing-key.cmd.

    Skrypt:
      1. tworzy klucz prywatny poza repozytorium (domyślnie %USERPROFILE%\.tauri\dzienniczek-zawodnika.key)
         albo używa istniejącego,
      2. wpisuje klucz publiczny do src-tauri\tauri.conf.json,
      3. sprawdza hasło klucza próbnym podpisem,
      4. pomaga zapisać sekrety TAURI_SIGNING_PRIVATE_KEY i TAURI_SIGNING_PRIVATE_KEY_PASSWORD w GitHub
         (przez GitHub CLI, jeśli jest zalogowany, albo ręcznie w przeglądarce).

    Można go uruchamiać wielokrotnie. Nigdy nie nadpisuje istniejącego klucza.
#>
[CmdletBinding()]
param(
    [string]$KeyPath = (Join-Path $HOME '.tauri\dzienniczek-zawodnika.key'),
    [string]$Repository = 'digital-raven-cc/swim-progress-tracker'
)

. (Join-Path $PSScriptRoot 'common.ps1')
trap {
    Write-Host ''
    Write-Host "BŁĄD: $($_.Exception.Message)" -ForegroundColor Red
    exit 1
}

function ConvertTo-PlainText([securestring]$Secure) {
    $bstr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($Secure)
    try {
        return [Runtime.InteropServices.Marshal]::PtrToStringBSTR($bstr)
    }
    finally {
        [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr)
    }
}

function Test-KeyPassword([string]$Tauri, [string]$Key, [string]$Password) {
    $names = @('TAURI_SIGNING_PRIVATE_KEY', 'TAURI_SIGNING_PRIVATE_KEY_PATH', 'TAURI_SIGNING_PRIVATE_KEY_PASSWORD')
    $saved = @{}
    foreach ($name in $names) { $saved[$name] = [Environment]::GetEnvironmentVariable($name, 'Process') }
    $probeDir = Join-Path ([IO.Path]::GetTempPath()) ('dzienniczek-' + [guid]::NewGuid().ToString('N'))
    New-Item -ItemType Directory -Path $probeDir | Out-Null
    try {
        $probe = Join-Path $probeDir 'probe.txt'
        Write-Utf8 $probe 'probe'
        [Environment]::SetEnvironmentVariable('TAURI_SIGNING_PRIVATE_KEY', $null, 'Process')
        [Environment]::SetEnvironmentVariable('TAURI_SIGNING_PRIVATE_KEY_PATH', $Key, 'Process')
        [Environment]::SetEnvironmentVariable('TAURI_SIGNING_PRIVATE_KEY_PASSWORD', $Password, 'Process')
        $result = Invoke-Captured -FilePath $Tauri -Arguments @('signer', 'sign', $probe) -AllowFailure
        return $result.ExitCode -eq 0
    }
    finally {
        foreach ($name in $names) { [Environment]::SetEnvironmentVariable($name, $saved[$name], 'Process') }
        Remove-Item $probeDir -Recurse -Force -ErrorAction SilentlyContinue
    }
}

$KeyPath = [IO.Path]::GetFullPath($KeyPath)
$publicKeyPath = "$KeyPath.pub"
$repoPrefix = [IO.Path]::GetFullPath($script:RepoRoot).TrimEnd('\') + '\'
if ($KeyPath.StartsWith($repoPrefix, [StringComparison]::OrdinalIgnoreCase)) {
    throw "Klucz prywatny nie może leżeć w katalogu projektu ($KeyPath). Wybierz ścieżkę poza repozytorium."
}

Write-Step 'Sprawdzam narzędzia'
$tauri = Join-Path $script:RepoRoot 'node_modules\.bin\tauri.cmd'
if (-not (Test-Path $tauri)) {
    Assert-Command 'npm.cmd' 'Zainstaluj Node.js LTS z https://nodejs.org i uruchom skrypt ponownie.'
    Write-Note 'Brak zależności projektu. Uruchamiam npm ci.'
    Push-Location $script:RepoRoot
    try {
        npm.cmd ci
        Assert-ExitCode 'npm ci'
    }
    finally {
        Pop-Location
    }
}
Write-Ok 'Tauri CLI jest dostępne.'

Write-Step 'Klucz podpisu'
if (Test-Path $KeyPath) {
    if (-not (Test-Path $publicKeyPath)) {
        throw "Istnieje klucz prywatny $KeyPath, ale brakuje pliku $publicKeyPath. Przywróć go z kopii zapasowej."
    }
    Write-Ok "Używam istniejącego klucza: $KeyPath"
}
else {
    $keyDirectory = Split-Path $KeyPath -Parent
    New-Item -ItemType Directory -Path $keyDirectory -Force | Out-Null
    Write-Note 'Tauri poprosi teraz o hasło do klucza. Ustaw niepuste hasło i zapisz je w menedżerze haseł.'
    & $tauri signer generate -w $KeyPath
    Assert-ExitCode 'Generowanie klucza'
    if (-not (Test-Path $KeyPath) -or -not (Test-Path $publicKeyPath)) {
        throw 'Tauri nie utworzył plików klucza.'
    }
    Write-Ok "Utworzono klucz: $KeyPath"
}

$publicKey = (Read-Utf8 $publicKeyPath).Trim()
if ($publicKey -notmatch '^[A-Za-z0-9+/]+=*$') {
    throw "Plik $publicKeyPath nie zawiera poprawnego klucza publicznego."
}

Write-Step 'Klucz publiczny w src-tauri\tauri.conf.json'
$configuredKey = Get-ConfiguredPubkey
if ($configuredKey -eq $publicKey) {
    Write-Ok 'Konfiguracja zawiera już ten klucz publiczny.'
}
elseif ($configuredKey -eq $script:PubkeyPlaceholder) {
    $configText = Read-Utf8 $script:ConfigPath
    Write-Utf8 $script:ConfigPath $configText.Replace($script:PubkeyPlaceholder, $publicKey)
    if ((Get-ConfiguredPubkey) -ne $publicKey) {
        throw 'Nie udało się zapisać klucza publicznego w tauri.conf.json.'
    }
    Write-Ok 'Wpisano klucz publiczny.'
}
else {
    throw ("tauri.conf.json zawiera inny klucz publiczny niż $publicKeyPath. " +
        'Zmiana klucza po wydaniu wersji odcina zainstalowane aplikacje od aktualizacji. ' +
        'Użyj właściwego pliku klucza (parametr -KeyPath).')
}

Write-Step 'Sprawdzam hasło klucza'
$password = $null
for ($attempt = 1; $attempt -le 3 -and -not $password; $attempt++) {
    $candidate = ConvertTo-PlainText (Read-Host 'Podaj hasło klucza' -AsSecureString)
    if (-not $candidate) {
        Write-Note 'Hasło nie może być puste.'
    }
    elseif (Test-KeyPassword -Tauri $tauri -Key $KeyPath -Password $candidate) {
        $password = $candidate
    }
    else {
        Write-Note 'Hasło nie pasuje do klucza.'
    }
}
if (-not $password) {
    throw ('Nie udało się potwierdzić hasła. Jeśli klucz nie był jeszcze użyty w żadnym wydaniu, ' +
        "usuń $KeyPath i $publicKeyPath, przywróć wartość $($script:PubkeyPlaceholder) w tauri.conf.json i uruchom skrypt ponownie.")
}
Write-Ok 'Hasło pasuje do klucza.'

Write-Step "Sekrety GitHub Actions w repozytorium $Repository"
$secretsUrl = "https://github.com/$Repository/settings/secrets/actions"
$ghReady = $false
if (Get-Command gh -ErrorAction SilentlyContinue) {
    $ghReady = (Invoke-Captured -FilePath 'gh' -Arguments @('auth', 'status') -AllowFailure).ExitCode -eq 0
    if (-not $ghReady) {
        Write-Note 'GitHub CLI jest zainstalowane, ale niezalogowane (gh auth login).'
    }
}

if ($ghReady -and (Confirm-Choice 'Zapisać oba sekrety w GitHub przez GitHub CLI?')) {
    Read-Utf8 $KeyPath | gh secret set TAURI_SIGNING_PRIVATE_KEY --repo $Repository
    Assert-ExitCode 'Zapisywanie sekretu TAURI_SIGNING_PRIVATE_KEY'
    $password | gh secret set TAURI_SIGNING_PRIVATE_KEY_PASSWORD --repo $Repository
    Assert-ExitCode 'Zapisywanie sekretu TAURI_SIGNING_PRIVATE_KEY_PASSWORD'
    Write-Ok 'Sekrety zapisane.'
}
else {
    Write-Note "Otwórz $secretsUrl i dodaj dwa sekrety (New repository secret):"
    Write-Note '  TAURI_SIGNING_PRIVATE_KEY           - cała zawartość pliku klucza prywatnego'
    Write-Note '  TAURI_SIGNING_PRIVATE_KEY_PASSWORD  - hasło klucza'
    Start-Process $secretsUrl
    if (Confirm-Choice 'Skopiować klucz prywatny do schowka?') {
        Set-Clipboard -Value (Read-Utf8 $KeyPath)
        Read-Host 'Wklej klucz jako TAURI_SIGNING_PRIVATE_KEY, zapisz i naciśnij Enter (wyczyszczę schowek)' | Out-Null
        Set-Clipboard -Value ' '
        Write-Note 'Jeśli używasz historii schowka Windows (Win+V), usuń z niej wpis z kluczem.'
    }
    else {
        Write-Note "Klucz prywatny znajdziesz w pliku $KeyPath"
    }
    Read-Host 'Dodaj sekret TAURI_SIGNING_PRIVATE_KEY_PASSWORD (wpisz hasło ręcznie) i naciśnij Enter' | Out-Null
}
$password = $null

Write-Step 'Gotowe'
Write-Ok "Klucz prywatny: $KeyPath"
Write-Note 'Zrób kopię zapasową pliku klucza i hasła (np. w menedżerze haseł).'
Write-Note 'Bez nich nie wydasz aktualizacji, które zainstalowane aplikacje przyjmą.'
Write-Note 'Następny krok: scripts\publish-to-github.ps1'
