[CmdletBinding()]
param(
  [Parameter(Mandatory = $true)]
  [string]$MigrationName,
  [Parameter(Mandatory = $true)]
  [string]$MigrationFile,
  [string]$ServerInstance = 'SRVDATI.local,1433',
  [string]$DbName = 'PresenzeHR',
  [string]$Sqlcmd,
  [string]$SqlUser = 'sa',
  [switch]$TrustServerCertificate
)

$ErrorActionPreference = 'Stop'
if ($MigrationName -notmatch '^[A-Za-z0-9_]+$') { throw 'MigrationName non valido' }
if (-not $env:SQLCMDPASSWORD) { throw 'Imposta SQLCMDPASSWORD nella sessione' }
if (-not (Test-Path $MigrationFile)) { throw "Migration SQL non trovata: $MigrationFile" }
$MigrationFile = (Resolve-Path $MigrationFile).Path

$resolvedSqlcmd = $Sqlcmd
if (-not $resolvedSqlcmd) {
  $command = Get-Command sqlcmd.exe -ErrorAction SilentlyContinue
  if ($command) { $resolvedSqlcmd = $command.Source }
}
if (-not $resolvedSqlcmd) {
  $roots = @('C:\Program Files\Microsoft SQL Server', 'C:\Program Files (x86)\Microsoft SQL Server', 'E:\HR\tools')
  foreach ($root in $roots) {
    if (-not (Test-Path $root)) { continue }
    $found = Get-ChildItem $root -Filter sqlcmd.exe -Recurse -ErrorAction SilentlyContinue |
      Sort-Object FullName -Descending | Select-Object -First 1
    if ($found) { $resolvedSqlcmd = $found.FullName; break }
  }
}
if (-not $resolvedSqlcmd) { throw 'sqlcmd non trovato' }

$commonArgs = @('-S', $ServerInstance, '-N', '-U', $SqlUser, '-d', $DbName, '-b')
if ($TrustServerCertificate) { $commonArgs += '-C' }

$applied = @(& $resolvedSqlcmd @commonArgs -h -1 -Q "SET NOCOUNT ON; SELECT COUNT(*) FROM dbo._prisma_migrations WHERE migration_name = '$MigrationName'")
if ($LASTEXITCODE -ne 0) { throw 'Lettura storico migration fallita' }
if ([int]$applied[0].ToString().Trim() -eq 0) {
  & $resolvedSqlcmd @commonArgs -i $MigrationFile
  if ($LASTEXITCODE -ne 0) { throw "Esecuzione migration $MigrationName fallita" }

  $checksum = (Get-FileHash $MigrationFile -Algorithm SHA256).Hash.ToLower()
  & $resolvedSqlcmd @commonArgs -Q "
SET XACT_ABORT ON;
BEGIN TRANSACTION;
INSERT INTO dbo._prisma_migrations
  (id, checksum, finished_at, migration_name, logs, rolled_back_at, started_at, applied_steps_count)
VALUES
  (NEWID(), '$checksum', SYSUTCDATETIME(), '$MigrationName', NULL, NULL, SYSUTCDATETIME(), 1);
COMMIT TRANSACTION;
"
  if ($LASTEXITCODE -ne 0) { throw 'Registrazione migration fallita' }
  Write-Host "Migration applicata e registrata: $MigrationName"
} else {
  Write-Host "Migration già applicata: $MigrationName"
}
