# Release tenant branding e annullamento cassa — 2026-12-01

## Contenuto e prerequisiti

- Creazione tenant root con logo, logo scuro, favicon, colore primario e nome app dinamico `<nome tenant> HR`.
- Login personalizzabile con `/login?tenant=<slug>`; metadati, favicon e tema inclusi.
- Annullamento soft delete dei periodi `WorkTimeAdjustment`, con controllo `version`, motivo e audit `DELETE`.
- Migration additiva: `20261201155050_tenant_branding_worktime_soft_delete`.
- Commit funzionale: `d4c5ffb` sulla PR #4.
- PR #3 mergiata; CI main run `46682966216` verde.
- Verifica locale: 55 file, 511 test, lint/typecheck/build verdi.

La migration aggiunge soltanto colonne e un indice. Non modifica o elimina dati esistenti; i nuovi campi nullable restano `NULL` per i record attuali.

## 0. Build e pacchetto dal PC

Dopo il merge della PR #4 e CI main verde:

```powershell
git switch main
git pull
npm run check
powershell -ExecutionPolicy Bypass -File .\deploy\package.ps1
Get-FileHash .\presenze-hr-deploy.zip -Algorithm SHA256
```

Registrare qui BUILD_ID, commit merge e hash del pacchetto:

- BUILD_ID: `i0J9xfrtByWmnAJvv3jsJ`
- Commit merge: `3d71fe61bcff44fca2c8ff1e903b2548ef9a8435`
- SHA256: `ded0fb5dbb0569acd3f841c3027faa64297460eb2201af06383f7c1a9084c744` (118.535.603 byte)
- CI PR #4: run `46683734916` verde; CI main dopo merge: run `46684730795` verde

Copiare `presenze-hr-deploy.zip` in `E:\HR\incoming` sull'app server, senza estrarlo in `E:\www\hr`.

## 1. Staging e backup SQL

PowerShell amministrativa sull'app server:

```powershell
$nssm = 'C:\ProgramData\chocolatey\bin\nssm.exe'
$sqlcmd = 'E:\HR\tools\sqlcmd-v1.11.0\sqlcmd.exe'
$serverInstance = 'SRVDATI.local,1433'
$stage = 'E:\HR\incoming\schema-stage-tenant-branding'

if (Test-Path $stage) { throw "$stage esiste già: verificarne il contenuto" }
Expand-Archive 'E:\HR\incoming\presenze-hr-deploy.zip' -DestinationPath $stage

$secureBackupPassword = Read-Host 'Password SQL per sa' -AsSecureString
$backupPassword = (New-Object System.Net.NetworkCredential('', $secureBackupPassword)).Password
$env:SQLCMDPASSWORD = $backupPassword

& "$stage\deploy\backup-db.ps1" `
  -Provider SqlServer `
  -DbName PresenzeHR `
  -ServerInstance $serverInstance `
  -BackupDir 'E:\HR\backups' `
  -Sqlcmd $sqlcmd `
  -SqlUser 'sa' `
  -TrustServerCertificate

Remove-Variable backupPassword, secureBackupPassword -ErrorAction SilentlyContinue
Remove-Item Env:SQLCMDPASSWORD -ErrorAction SilentlyContinue
```

Il file `.bak` è scritto sul DB server e verificato con `RESTORE VERIFYONLY`. Non usare l'account applicativo per questo passaggio: non ha i privilegi amministrativi richiesti dalla verifica.

## 2. Recupero DATABASE_URL senza esporlo

Leggere soltanto la voce necessaria da NSSM, senza stampare l'ambiente:

```powershell
$currentEnv = @(& $nssm get PresenzeHR AppEnvironmentExtra)
$databaseUrlEntry = $currentEnv | Where-Object { $_ -match '^DATABASE_URL=' } | Select-Object -First 1
if (-not $databaseUrlEntry) { throw 'DATABASE_URL non trovato in NSSM' }
$env:DATABASE_URL = $databaseUrlEntry.Substring('DATABASE_URL='.Length)
Remove-Variable currentEnv, databaseUrlEntry -ErrorAction SilentlyContinue
```

Non modificare NSSM in questa release: la connessione applicativa esistente resta invariata.

## 3. Applicazione migration

Dopo backup verificato:

```powershell
Set-Location $stage
npx -y prisma@6.19.2 migrate deploy --schema="$stage\prisma\schema.prisma"
if ($LASTEXITCODE -ne 0) { throw 'Migration tenant branding fallita' }
npx -y prisma@6.19.2 migrate status --schema="$stage\prisma\schema.prisma"
Remove-Item Env:DATABASE_URL -ErrorAction SilentlyContinue
```

Atteso: applicazione di `20261201155050_tenant_branding_worktime_soft_delete` e schema aggiornato. Non usare `db push` e non ripetere il porting SQLite.

## 4. Swap applicativo

Il secondo backup usa nuovamente l'account amministrativo soltanto per backup/verifica:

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

Annotare backup applicativo, backup SQL e BUILD_ID stampati. `public\uploads`, incluso `tenant-branding`, viene preservato insieme a `.env`, `logs` e `iis`.

## 5. Smoke test

```powershell
Invoke-WebRequest http://127.0.0.1:3100/api/kiosk/health -UseBasicParsing | Select-Object -ExpandProperty Content
```

Su `https://hr.epartner.it`:

1. Login admin, dashboard e tenant `ePartner` con dati invariati.
2. Impostazioni → Tenant e branding visibile solo a root.
3. Apertura del form e anteprima asset, senza creare un tenant fittizio in produzione.
4. Verifica del brand tenant creato intenzionalmente dall'utente e di `/login?tenant=<slug>`.
5. Profilo dipendente con cassa integrazione: presenza del comando Annulla e dello storico, senza annullare periodi reali per test.
6. Stato sistema: database, worker e WebSocket senza errori.

Le azioni reali di creazione tenant e annullamento periodi vanno eseguite solo quando intenzionali, non come semplice smoke test.

## Rollback

Solo su richiesta esplicita e con i backup stampati dallo script:

1. Fermare `PresenzeHR`.
2. Ripristinare il backup applicativo indicato da `publish-server.ps1`.
3. Riavviare e verificare health.

La migration è additiva e il vecchio codice ignora le nuove colonne: non è richiesto un rollback dello schema. Se però sono stati annullati periodi dopo il deploy, il vecchio codice non filtra `deletedAt` e li mostrerà nuovamente come attivi; prima di un rollback valutare questi record e il loro impatto sui calcoli. Non ripristinare il database senza una strategia per branding e annullamenti registrati dopo la release.
