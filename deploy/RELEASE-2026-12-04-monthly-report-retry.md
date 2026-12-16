# Release produzione 1.2.1 — report mensile e retry

## Contenuto e impatto

- Esiti di consegna registrati per tenant e destinatario tramite le chiavi `AppSetting` esistenti.
- Il mese non viene chiuso con invii falliti, parziali o senza destinatari.
- I retry automatici coinvolgono solo i destinatari non completati, evitando duplicati.
- L'invio manuale “Invia ora” resta indipendente dai marcatori automatici.
- Oggetto email e nomi file XLSX includono rispettivamente nome e slug del tenant.
- Branch: `feat/password-recovery`.
- BUILD_ID: `yfMyt_5v9NdxdKA3p0uXq`.
- Pacchetto: `D:\Develop\AI\Hr\presenze-hr-deploy.zip`, 135.123.043 byte.
- SHA256: `AEBA7F98E8625855C3CE696E62C701E2BEE11D8FD470A9C79F614CD314D8345B`.
- Verifica locale: 66 file e 548 test, typecheck e build standalone verdi.
- Schema e migration: invariati rispetto alla release 1.2.0. Non eseguire `db push` o `migrate deploy`.

## Packaging

```powershell
.\deploy\package.ps1
Get-FileHash .\presenze-hr-deploy.zip -Algorithm SHA256
```

Copiare lo ZIP in `E:\HR\incoming` sull'app server.

## Collaudo Microsoft Graph prima dello swap

Sulla versione attualmente in produzione, senza modificare dati al di fuori degli account di prova concordati:

1. Nel secondo tenant creare o usare un account controllato con membership attiva `ADMIN` o `OWNER`, account attivo, email reale e `receiveMonthlyReport = true`.
2. Selezionare esplicitamente quel tenant e aprire Impostazioni → Report automatico.
3. Verificare configurazione `monthlyReportEnabled` e `monthlyReportDay`, quindi usare “Invia ora”.
4. Controllare ricezione dell'email e aprire l'allegato XLSX: devono comparire solo dipendenti e presenze del secondo tenant.
5. Verificare che gli altri amministratori abilitati nel tenant ricevano la stessa comunicazione solo se previsto.

Questo collaudo verifica Graph, destinatari e contenuto senza dipendere dal nuovo retry. Non usare indirizzi inventati o account non autorizzati.

## Pubblicazione sull'app server

Usare il blocco PowerShell di `deploy/RELEASE-2026-12-04.md` per la ricerca di `sqlcmd` e il backup, ma **saltare completamente il passaggio Prisma/migration**. Eseguire soltanto:

```powershell
$secureAdminPassword = Read-Host 'Password SQL amministratore per backup verificato' -AsSecureString
$env:SQLCMDPASSWORD = (New-Object System.Net.NetworkCredential('', $secureAdminPassword)).Password
& 'E:\www\hr\deploy\publish-server.ps1' `
  -ZipPath 'E:\HR\incoming\presenze-hr-deploy.zip' `
  -DatabaseProvider SqlServer -ServerInstance 'SRVDATI.local,1433' `
  -DbBackupDir 'E:\HR\backups' -SqlUser 'sa' -Sqlcmd $sqlcmd -TrustServerCertificate
Invoke-WebRequest 'http://127.0.0.1:3100/api/kiosk/health' -UseBasicParsing |
  Select-Object -ExpandProperty Content
Remove-Item Env:SQLCMDPASSWORD -ErrorAction SilentlyContinue
Remove-Variable secureAdminPassword -ErrorAction SilentlyContinue
```

## Verifica post-deploy

- Versione `1.2.1` visibile e health check OK.
- Invio manuale dal secondo tenant ancora funzionante.
- Gli esiti automatici successivi devono creare chiavi `monthlyReportSent-<YYYY-MM>-<userId>` solo dopo consegna riuscita.
- `lastReportSent` deve comparire solo quando tutti i destinatari risultano consegnati.
- Non cancellare chiavi o impostazioni esistenti per forzare un invio in produzione.

## Rollback

Solo applicativo, usando il backup stampato da `publish-server.ps1`. Nessun rollback database richiesto.

## Esito

- Pacchetto con BUILD_ID `yfMyt_5v9NdxdKA3p0uXq` pubblicato in produzione il 2026-12-04 e confermato dall'utente.
- Health check pubblico `https://hr.epartner.it/api/kiosk/health` verificato con `ok: true` dopo il deploy.
- Login pubblica NxT Link caricata correttamente dopo il cambio BUILD_ID.
- Retry per destinatario, isolamento XLSX e nomi file/oggetto tenant coperti da 548 test locali e build standalone verde.
- Ricezione email Microsoft Graph e invio reale dal secondo tenant non verificati dall'agente in produzione; da completare con un account controllato.
