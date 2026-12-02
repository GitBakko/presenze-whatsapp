# Release 1.1.0 — modifica tenant, sfondo login e versioning — 2026-12-02

## Contenuto

- Modifica tenant root: nome, fuso orario, colore, logo, logo scuro, favicon e sfondo login.
- Slug immutabile; membership e dati operativi invariati.
- Upload/rimozione sfondo disponibile senza restart anche per ID legacy come `ePartner`.
- Versione `1.1.0` visibile nella sidebar e changelog consultabile dalla UI.
- `CHANGELOG.md` incluso nel pacchetto standalone.
- UUID generato a ogni build: sessioni di build precedenti invalidate e nuovo login obbligatorio.
- Redirect da sessione esistente con `Clear-Site-Data: cache`.
- Migration additiva: `20261202101100_tenant_login_background` aggiunge `Tenant.backgroundUrl` nullable.
- Commit merge PR #7: `70ed566`.
- CI PR #7: run `46867491681` verde dopo rerun; il primo fallimento era il download remoto di Manrope, non codice applicativo.
- Verifica: 60 file, 527 test, lint/typecheck/build e UI reale.
- BUILD_ID: `bbjT0eUcOcgqRB9r8J42A`.
- SHA256: `f4496825444ad3a8a2ddd0491819cf38f1fa525cc136a207ffa4a9c06d60f6bb` (118.538.183 byte).

## 0. Copia e staging

Copiare `presenze-hr-deploy.zip` in `E:\HR\incoming` sull'app server.

```powershell
$nssm = 'C:\ProgramData\chocolatey\bin\nssm.exe'
$sqlcmd = 'E:\HR\tools\sqlcmd-v1.11.0\sqlcmd.exe'
$serverInstance = 'SRVDATI.local,1433'
$stage = 'E:\HR\incoming\schema-stage-versioning-1-1-0'
$expectedHash = 'f4496825444ad3a8a2ddd0491819cf38f1fa525cc136a207ffa4a9c06d60f6bb'
$actualHash = (Get-FileHash 'E:\HR\incoming\presenze-hr-deploy.zip' -Algorithm SHA256).Hash.ToLowerInvariant()
if ($actualHash -ne $expectedHash) { throw "Hash pacchetto non valido: $actualHash" }
if (Test-Path $stage) { throw "$stage esiste già: verificarne il contenuto" }
Expand-Archive 'E:\HR\incoming\presenze-hr-deploy.zip' -DestinationPath $stage
```

## 1. Backup SQL

Usare `sa` soltanto per backup e `RESTORE VERIFYONLY`, senza modificare le credenziali applicative:

```powershell
$secureBackupPassword = Read-Host 'Password SQL per sa' -AsSecureString
$backupPassword = (New-Object System.Net.NetworkCredential('', $secureBackupPassword)).Password
$env:SQLCMDPASSWORD = $backupPassword

& "$stage\deploy\backup-db.ps1" `
  -Provider SqlServer -DbName PresenzeHR -ServerInstance $serverInstance `
  -BackupDir 'E:\HR\backups' -Sqlcmd $sqlcmd -SqlUser 'sa' -TrustServerCertificate

Remove-Item Env:SQLCMDPASSWORD -ErrorAction SilentlyContinue
Remove-Variable backupPassword, secureBackupPassword -ErrorAction SilentlyContinue
```

## 2. Recupero DATABASE_URL e migration

Non stampare l'ambiente NSSM:

```powershell
$currentEnv = @(& $nssm get PresenzeHR AppEnvironmentExtra)
$databaseUrlEntry = $currentEnv | Where-Object { $_ -match '^DATABASE_URL=' } | Select-Object -First 1
if (-not $databaseUrlEntry) { throw 'DATABASE_URL non trovato in NSSM' }
$env:DATABASE_URL = $databaseUrlEntry.Substring('DATABASE_URL='.Length)
Remove-Variable currentEnv, databaseUrlEntry -ErrorAction SilentlyContinue

Set-Location $stage
npx -y prisma@6.19.2 migrate deploy --schema="$stage\prisma\schema.prisma"
if ($LASTEXITCODE -ne 0) { throw 'Migration 1.1.0 fallita' }
npx -y prisma@6.19.2 migrate status --schema="$stage\prisma\schema.prisma"
Remove-Item Env:DATABASE_URL -ErrorAction SilentlyContinue
```

Atteso: applicazione di `20261202101100_tenant_login_background` e schema aggiornato. Non usare `db push`.

## 3. Backup e swap

```powershell
$secureBackupPassword = Read-Host 'Password SQL per sa' -AsSecureString
$backupPassword = (New-Object System.Net.NetworkCredential('', $secureBackupPassword)).Password
$env:SQLCMDPASSWORD = $backupPassword

& "$stage\deploy\publish-server.ps1" `
  -ZipPath 'E:\HR\incoming\presenze-hr-deploy.zip' `
  -DatabaseProvider SqlServer `
  -DbName PresenzeHR `
  -ServerInstance $serverInstance `
  -DbBackupDir 'E:\HR\backups' `
  -Sqlcmd $sqlcmd `
  -SqlUser 'sa' `
  -TrustServerCertificate

Remove-Item Env:SQLCMDPASSWORD, Env:DATABASE_URL -ErrorAction SilentlyContinue
Remove-Variable backupPassword, secureBackupPassword -ErrorAction SilentlyContinue
```

Annotare backup SQL, backup app e BUILD_ID. `public\uploads`, inclusi gli asset tenant, viene preservato insieme a `.env`, `logs` e `iis`.

## 4. Smoke test

```powershell
Invoke-WebRequest http://127.0.0.1:3100/api/kiosk/health -UseBasicParsing | Select-Object -ExpandProperty Content
```

1. Dopo il deploy, aprire l'app in una nuova scheda: il login obbligatorio è atteso.
2. Accedere e verificare `v1.1.0` accanto a Changelog nella sidebar.
3. Aprire Changelog e verificare la voce `1.1.0 — 2026-12-02`.
4. Impostazioni → Tenant e branding: aprire Modifica su un tenant, verificare slug bloccato e anteprime.
5. Caricare o rimuovere uno sfondo solo se l'azione è intenzionale, poi verificare la login corrispondente senza restart.
6. Verificare che la favicon del tenant resti corretta dopo il nuovo login.
7. Stato sistema: database, worker e WebSocket senza errori.

## Rollback

Solo su richiesta esplicita: ripristinare il backup applicativo stampato dallo script. La migration è additiva e non richiede rollback DB. Se gli utenti hanno modificato tenant o sfondi dopo la release, il vecchio codice ignora `backgroundUrl` e le modifiche restano nel database ma non vengono mostrate finché la nuova versione non viene ripristinata.
