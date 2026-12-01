# Release isolamento tenant, login e favicon — 2026-12-01

## Contenuto

- Nessun fallback mutabile al tenant selezionato da un admin.
- `x-tenant-id` interno dal middleware e applicazione nel proxy Prisma.
- Telegram, NFC, external API e chiavi personali derivano il tenant dalle proprie credenziali.
- Scelta tenant dopo credenziali solo quando esistono più opzioni autorizzate; nessuna scelta con una sola membership.
- Reload completo dopo switch per riallineare dati, brand e cache client.
- Favicon dinamica, fallback normalizzati e rimozione di `src/app/icon.png`.
- TenantSwitcher condiviso con favicon in header, login e impostazioni.
- Nessuna migration richiesta.
- Commit merge PR #6: `c2c13f9`.
- CI PR #6: run `46743401804` verde.
- Verifica: 58 file, 519 test, lint/typecheck/build e flussi UI reali.
- BUILD_ID: `13X7cl8XB8-mHkEmSTmjE`.
- SHA256: `9cc59c0839fed5ea1066df1b374f2dbb3cddcb388ada1aec669ad451632e938f` (118.497.931 byte).

## Pacchetto e swap

Copiare `presenze-hr-deploy.zip` in `E:\HR\incoming` sull'app server. Non estrarlo in `E:\www\hr`.

```powershell
$sqlcmd = 'E:\HR\tools\sqlcmd-v1.11.0\sqlcmd.exe'
$stage = 'E:\HR\incoming\schema-stage-tenant-isolation'
$expectedHash = '9cc59c0839fed5ea1066df1b374f2dbb3cddcb388ada1aec669ad451632e938f'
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

Non applicare migration e non modificare NSSM. Annotare backup SQL, backup app e BUILD_ID.

## Smoke test obbligatorio

1. Health endpoint OK.
2. Login root: mostrare la scelta solo con più tenant autorizzati; favicon accanto ai nomi.
3. Selezionare NxT Link ed ePartner in entrambe le direzioni e verificare che i dati cambino, non soltanto il brand.
4. Verificare `/login?tenant=nxt-link` e la favicon nel browser con una nuova finestra o cache aggiornata.
5. Chiedere al dipendente ePartner di eseguire una timbratura Telegram mentre un root è su NxT Link: deve riuscire e restare su ePartner.
6. Verificare una tessera NFC associata a ePartner nelle stesse condizioni: deve essere risolta dalla API key del lettore e restare su ePartner.
7. Controllare Stato sistema: database, worker e WebSocket senza errori.

Le timbrature di collaudo devono essere intenzionali e concordate con il dipendente; non usare identificativi inventati in produzione.

## Rollback

Solo su richiesta esplicita: ripristinare il backup applicativo stampato dallo script. Non serve rollback DB. Se si torna al codice precedente, il bug di isolamento machine può ripresentarsi: fermare l'uso di Telegram/NFC finché il rollback non è completato o la hotfix è nuovamente attiva.
