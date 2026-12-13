Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'
$OutputEncoding = New-Object System.Text.UTF8Encoding $false
[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding $false

$script:RepoRoot = Split-Path $PSScriptRoot -Parent
$script:ConfigPath = Join-Path $script:RepoRoot 'src-tauri\tauri.conf.json'
$script:PackagePath = Join-Path $script:RepoRoot 'package.json'
$script:PubkeyPlaceholder = 'REPLACE_WITH_UPDATER_PUBLIC_KEY'
$script:Utf8NoBom = New-Object System.Text.UTF8Encoding $false

function Write-Step([string]$Message) {
    Write-Host ''
    Write-Host "==> $Message" -ForegroundColor Cyan
}

function Write-Ok([string]$Message) {
    Write-Host "    $Message" -ForegroundColor Green
}

function Write-Note([string]$Message) {
    Write-Host "    $Message" -ForegroundColor Yellow
}

function Read-Utf8([string]$Path) {
    return [System.IO.File]::ReadAllText($Path, $script:Utf8NoBom)
}

function Write-Utf8([string]$Path, [string]$Text) {
    [System.IO.File]::WriteAllText($Path, $Text, $script:Utf8NoBom)
}

function Confirm-Choice([string]$Question, [bool]$Default = $true) {
    $hint = if ($Default) { '[T/n]' } else { '[t/N]' }
    while ($true) {
        $answer = (Read-Host "$Question $hint").Trim().ToLowerInvariant()
        if (-not $answer) { return $Default }
        if ($answer -in @('t', 'tak', 'y', 'yes')) { return $true }
        if ($answer -in @('n', 'nie', 'no')) { return $false }
    }
}

function Invoke-Captured {
    param(
        [Parameter(Mandatory)][string]$FilePath,
        [string[]]$Arguments = @(),
        [switch]$AllowFailure
    )
    $previous = $ErrorActionPreference
    $ErrorActionPreference = 'Continue'
    try {
        $lines = & $FilePath @Arguments 2>&1 | ForEach-Object { "$_" }
        $exitCode = $LASTEXITCODE
    }
    finally {
        $ErrorActionPreference = $previous
    }
    $output = (@($lines) -join [Environment]::NewLine).Trim()
    if ($exitCode -ne 0 -and -not $AllowFailure) {
        throw "Polecenie '$FilePath $($Arguments -join ' ')' zakończyło się kodem $exitCode.$([Environment]::NewLine)$output"
    }
    return [pscustomobject]@{ ExitCode = $exitCode; Output = $output }
}

function Assert-ExitCode([string]$Action) {
    if ($LASTEXITCODE -ne 0) {
        throw "$Action zakończyło się kodem $LASTEXITCODE."
    }
}

function Get-AppVersion {
    $config = Read-Utf8 $script:ConfigPath | ConvertFrom-Json
    $package = Read-Utf8 $script:PackagePath | ConvertFrom-Json
    if ($config.version -ne $package.version) {
        throw "Wersja w tauri.conf.json ($($config.version)) różni się od wersji w package.json ($($package.version))."
    }
    return [string]$config.version
}

function Get-ConfiguredPubkey {
    $config = Read-Utf8 $script:ConfigPath | ConvertFrom-Json
    return [string]$config.plugins.updater.pubkey
}

function Assert-Command([string]$Name, [string]$Hint) {
    if (-not (Get-Command $Name -ErrorAction SilentlyContinue)) {
        throw "Nie znaleziono polecenia '$Name'. $Hint"
    }
}
