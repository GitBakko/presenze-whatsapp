# Hotfix produzione 1.4.1 — KPI ferie monte ore

## Contenuto e identità

- Correzione dei 3 KPI ferie/permessi: giorni di ferie convertiti in ore, sommati ai permessi e rappresentati nuovamente come giorni e ore.
- Ore giornaliere derivate dallo schedule del dipendente, inclusi part-time verticali e orizzontali.
- Esempio verificato: 1,67 giorni × 8 + 28,16 ore = 41,52 ore = 5 giorni e 1,52 ore.
- Commit sorgente `4632356`; merge PR #11 su `main`: `d61279a`; CI lint/typecheck/test/build verde.
- BUILD_ID: `Sx6osam8l6XAoP8Rd02kl`.
- Pacchetto: `D:\Develop\AI\Hr\presenze-hr-deploy.zip`, 150.382.920 byte.
- SHA256: `A0D9DED724433E8DD531C1D189494CE788ECDDBD40CC9E3AA86AE48EF733FF67`.
- ZIP validato: 2675 entry, BUILD_ID coerente, server.js e schema Prisma presenti.
- Verifica locale: `npm run check` standard verde, 69 file e 565 test, build standalone; browser con valore atteso 5 giorni e 1,52 ore.
- Schema e migration invariati: non eseguire migration o `db push`.

## Pubblicazione

Copiare `presenze-hr-deploy.zip` in `E:\HR\incoming`, poi PowerShell amministrativa:

```powershell
$sqlcmd = $null
$command = Get-Command sqlcmd.exe -ErrorAction SilentlyContinue
if ($command) {
  $sqlcmd = $command.Source
} else {
  $sqlcmd = Get-ChildItem 'C:\Program Files\Microsoft SQL Server' -Filter sqlcmd.exe -Recurse -ErrorAction SilentlyContinue |
    Sort-Object FullName -Descending | Select-Object -First 1 -ExpandProperty FullName
}
if (-not $sqlcmd) {
  $sqlcmd = Get-ChildItem 'E:\HR\tools' -Filter sqlcmd.exe -Recurse -ErrorAction SilentlyContinue |
    Sort-Object FullName -Descending | Select-Object -First 1 -ExpandProperty FullName
}
if (-not $sqlcmd) { throw 'sqlcmd non trovato' }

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

La deroga `TrustServerCertificate` è quella già autorizzata per il certificato autofirmato.

## Verifica

1. Health pubblico e versione `1.4.1`.
2. Dettaglio di Giovanni Fabrizi: con 1,67 giorni ferie e 28,16 ore permessi, il residuo deve essere 5 giorni e 1,52 ore.
3. Gli stessi valori devono comparire in Ferie → Per dipendente e nella scheda saldo.
4. Verificare un dipendente part-time per confermare la conversione basata sul proprio schedule.

## Rollback

Solo applicativo con il backup stampato da `publish-server.ps1`; nessun rollback database.

## Esito

- Deploy completato; health pubblico e login HTTP 200 verificati.
- Sessione amministrativa ePartner: versione `1.4.1` confermata.
- Dettaglio Giovanni Fabrizi verificato in produzione: residuo `5 giorni e 1,52 ore`, futuro `0 giorni e 4 ore`, da maturare `0 giorni e 0 ore`.
- Hotfix operativa; nessuna migration richiesta.
