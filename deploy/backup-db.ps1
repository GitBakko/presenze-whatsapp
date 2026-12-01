# Backup di SQL Server di produzione con supporto legacy SQLite.
# Esegui prima di ogni deploy, oppure schedulato ogni notte con Task Scheduler.

[CmdletBinding()]
param(
  [string]$DbName        = 'PresenzeHR',
  [string]$ServerInstance = 'localhost',
  [string]$DbPath        = 'E:\HR\data\prod.db',
  [string]$BackupDir     = 'E:\HR\backups',
  [int]$KeepDays         = 30,
  [string]$Sqlcmd        = 'C:\Program Files\Microsoft SQL Server\Client SDK\ODBC\170\Tools\Binn\sqlcmd.exe'
)

$ErrorActionPreference = 'Stop'

if (-not (Test-Path $BackupDir)) { New-Item -ItemType Directory -Path $BackupDir | Out-Null }
$timestamp = Get-Date -Format 'yyyyMMdd-HHmmss'

if (Test-Path $DbPath) {
  $dest = Join-Path $BackupDir "prod-$timestamp.db"
  Copy-Item -LiteralPath $DbPath -Destination $dest -Force
  Write-Host "Backup SQLite: $dest ($([math]::Round((Get-Item $dest).Length / 1KB)) KB)"
} else {
  if (-not (Get-Command $Sqlcmd -ErrorAction SilentlyContinue)) {
    throw "sqlcmd non trovato: $Sqlcmd. Passa -Sqlcmd con il percorso corretto."
  }

  $dest = Join-Path $BackupDir "prod-$timestamp.bak"
  & $Sqlcmd -S $ServerInstance -E -d master -Q "BACKUP DATABASE [$DbName] TO DISK = N'$dest' WITH INIT, COMPRESSION, CHECKSUM"
  if ($LASTEXITCODE -ne 0) { throw "BACKUP DATABASE di $DbName fallito (exit $LASTEXITCODE)" }
  if (-not (Test-Path $dest)) { throw "Backup non creato: $dest" }
  Write-Host "Backup SQL Server: $dest ($([math]::Round((Get-Item $dest).Length / 1KB)) KB)"
}

$cutoff = (Get-Date).AddDays(-$KeepDays)
Get-ChildItem -Path $BackupDir -Filter 'prod-*.db*' -ErrorAction SilentlyContinue |
  Where-Object { $_.LastWriteTime -lt $cutoff } |
  ForEach-Object {
    Write-Host "Rimosso backup vecchio: $($_.Name)"
    Remove-Item -LiteralPath $_.FullName -Force
  }
