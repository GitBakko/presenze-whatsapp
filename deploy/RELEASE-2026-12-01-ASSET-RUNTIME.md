# Hotfix asset tenant runtime — 2026-12-01

## Contenuto

- Handler dinamico `/uploads/tenant-branding/[...path]` per loghi e favicon creati dopo l'avvio di Next.
- Nessuna migration o modifica dati; URL e asset esistenti restano invariati.
- Commit merge PR #5: `004a537`.
- CI PR #5: run `46692131045` verde.
- Verifica: 56 file, 514 test e scenario HTTP reale con file creato dopo l'avvio e risposta `200 image/png` senza restart.
- BUILD_ID: `IwY5CEBffC4JVfCioFVLJ`.
- SHA256: `fe9fa94f10228034e5d243a44ce8506656e79a5793a7087902297fe34eb50827` (118.537.694 byte).

## Pacchetto

Copiare `presenze-hr-deploy.zip` in `E:\HR\incoming` sull'app server, sostituendo il pacchetto precedente. Non estrarlo in `E:\www\hr`.

## Backup e swap

PowerShell amministrativa sull'app server:

```powershell
$sqlcmd = 'E:\HR\tools\sqlcmd-v1.11.0\sqlcmd.exe'
$stage = 'E:\HR\incoming\schema-stage-asset-runtime'
$expectedHash = 'fe9fa94f10228034e5d243a44ce8506656e79a5793a7087902297fe34eb50827'
$actualHash = (Get-FileHash 'E:\HR\incoming\presenze-hr-deploy.zip' -Algorithm SHA256).Hash.ToLowerInvariant()
if ($actualHash -ne $expectedHash) { throw "Hash pacchetto non valido: $actualHash" }
if (Test-Path $stage) { throw "$stage esiste già: verificarne il contenuto" }
Expand-Archive 'E:\HR\incoming\presenze-hr-deploy.zip' -DestinationPath $stage

$secureBackupPassword = Read-Host 'Password SQL per sa' -AsSecureString
$backupPassword = (New-Object System.Net.NetworkCredential('', $secureBackupPassword)).Password
$env:SQLCMDPASSWORD = $backupPassword

& "$stage\deploy\publish-server.ps1" `
  -ZipPath 'E:\HR\incoming\presenze-hr-deploy.zip' `
  -DatabaseProvider SqlServer `
  -DbName PresenzeHR `
  -ServerInstance 'SRVDATI.local,1433' `
  -DbBackupDir 'E:\HR\backups' `
  -Sqlcmd $sqlcmd `
  -SqlUser 'sa' `
  -TrustServerCertificate

Remove-Item Env:SQLCMDPASSWORD, Env:DATABASE_URL -ErrorAction SilentlyContinue
Remove-Variable backupPassword, secureBackupPassword -ErrorAction SilentlyContinue
```

Non eseguire migration e non modificare NSSM. Il backup SQL usa l'account amministrativo solo per backup e `RESTORE VERIFYONLY`; l'app continua a usare `presenzehr_app`.

## Verifica

```powershell
Invoke-WebRequest http://127.0.0.1:3100/api/kiosk/health -UseBasicParsing | Select-Object -ExpandProperty Content
Invoke-WebRequest 'https://hr.epartner.it/uploads/tenant-branding/8cdb57ec-7af0-47b1-84e3-3d318e78a7de/logo.png' -UseBasicParsing | Select-Object StatusCode
```

Atteso: health OK e asset `200`. Verificare anche `logo-dark.png`, `favicon.ico`, sidebar e `/login?tenant=nxt-link`.

Per i prossimi tenant, creare un asset intenzionalmente e verificare che sia disponibile subito, senza restart di `PresenzeHR`.

## Rollback

Solo su richiesta esplicita: ripristinare il backup applicativo stampato da `publish-server.ps1`. Non serve rollback DB. Dopo il rollback gli asset creati dopo l'ultimo avvio potrebbero richiedere un restart per essere nuovamente indicizzati dal vecchio codice Next.
