# Backup di SQL Server di produzione con supporto legacy SQLite.
# Esegui prima di ogni deploy, oppure schedulato ogni notte con Task Scheduler.

[CmdletBinding()]
param(
  [ValidateSet('SqlServer', 'SQLite')]
  [string]$Provider       = 'SqlServer',
  [string]$DbName         = 'PresenzeHR',
  [string]$ServerInstance = 'localhost',
  [string]$DbPath         = 'E:\HR\data\prod.db',
  [string]$BackupDir      = 'E:\HR\backups',
  [int]$KeepDays          = 30,
  [string]$Sqlcmd,
  [string]$SqlUser,
  [switch]$UseIntegratedSecurity,
  [switch]$TrustServerCertificate
)

$ErrorActionPreference = 'Stop'
$timestamp = Get-Date -Format 'yyyyMMdd-HHmmss'

function Resolve-Sqlcmd {
  param([string]$RequestedPath)

  if ($RequestedPath) {
    $requested = Get-Command $RequestedPath -ErrorAction SilentlyContinue
    if (-not $requested) { throw "sqlcmd non trovato: $RequestedPath" }
    return $requested.Source
  }

  $command = Get-Command sqlcmd.exe -ErrorAction SilentlyContinue
  if ($command) { return $command.Source }

  $roots = @(
    'C:\Program Files\Microsoft SQL Server',
    'C:\Program Files (x86)\Microsoft SQL Server',
    'E:\HR\tools'
  )
  foreach ($root in $roots) {
    if (-not (Test-Path $root)) { continue }
    $found = Get-ChildItem $root -Filter sqlcmd.exe -Recurse -ErrorAction SilentlyContinue |
      Sort-Object FullName -Descending |
      Select-Object -First 1
    if ($found) { return $found.FullName }
  }

  throw 'sqlcmd non trovato. Installa Microsoft SQL Server Command Line Utilities oppure passa -Sqlcmd.'
}

if ($Provider -eq 'SQLite') {
  if (-not (Test-Path $DbPath)) { throw "Database SQLite non trovato: $DbPath" }
  if (-not (Test-Path $BackupDir)) { New-Item -ItemType Directory -Path $BackupDir -Force | Out-Null }

  $dest = Join-Path $BackupDir "prod-$timestamp.db"
  Copy-Item -LiteralPath $DbPath -Destination $dest -Force
  foreach ($suffix in '-wal', '-shm') {
    $side = "$DbPath$suffix"
    if (Test-Path $side) {
      Copy-Item -LiteralPath $side -Destination (Join-Path $BackupDir "prod-$timestamp.db$suffix") -Force
    }
  }
  Write-Host "Backup SQLite: $dest ($([math]::Round((Get-Item $dest).Length / 1KB)) KB)"

  $cutoff = (Get-Date).AddDays(-$KeepDays)
  Get-ChildItem -Path $BackupDir -Filter 'prod-*.db*' -ErrorAction SilentlyContinue |
    Where-Object { $_.LastWriteTime -lt $cutoff } |
    ForEach-Object {
      Write-Host "Rimosso backup vecchio: $($_.Name)"
      Remove-Item -LiteralPath $_.FullName -Force
    }
  return
}

# Per SQL Server remoto BackupDir è un percorso locale al motore SQL, non all'app server.
$resolvedSqlcmd = Resolve-Sqlcmd $Sqlcmd
if ($UseIntegratedSecurity -eq $false) {
  if (-not $SqlUser) { throw 'Specifica -SqlUser oppure -UseIntegratedSecurity.' }
  if (-not $env:SQLCMDPASSWORD) { throw 'Imposta SQLCMDPASSWORD nella sessione oppure usa -UseIntegratedSecurity.' }
}

$previousErrorActionPreference = $ErrorActionPreference
try {
  $ErrorActionPreference = 'Continue'
  $versionOutput = & $resolvedSqlcmd --version 2>$null
  $versionExitCode = $LASTEXITCODE
} finally {
  $ErrorActionPreference = $previousErrorActionPreference
}
$encryptionFlag = if ($versionExitCode -eq 0 -and ($versionOutput -match 'Version:')) { '-Nm' } else { '-N' }

$dbIdentifier = $DbName.Replace(']', ']]')
$dest = Join-Path $BackupDir "prod-$timestamp.bak"
$backupLiteral = $dest.Replace("'", "''")
$query = "BACKUP DATABASE [$dbIdentifier] TO DISK = N'$backupLiteral' WITH INIT, COMPRESSION, CHECKSUM; RESTORE VERIFYONLY FROM DISK = N'$backupLiteral' WITH CHECKSUM;"
$sqlcmdArgs = @('-S', $ServerInstance, '-d', 'master', $encryptionFlag, '-b')
if ($TrustServerCertificate) { $sqlcmdArgs += '-C' }
$sqlcmdArgs += @('-Q', $query)
if ($UseIntegratedSecurity) {
  $sqlcmdArgs += '-E'
} else {
  $sqlcmdArgs += @('-U', $SqlUser)
}

& $resolvedSqlcmd @sqlcmdArgs
if ($LASTEXITCODE -ne 0) { throw "Backup e verifica di $DbName falliti (exit $LASTEXITCODE)" }
Write-Host "Backup SQL Server verificato con RESTORE VERIFYONLY: $dest (percorso sul server $ServerInstance)"
Write-Host 'Retention SQL non eseguita automaticamente: applicare la retention sul filesystem del database server.'
