# Hotfix produzione 1.3.3 — PDF payroll 2026-12-16

## Contenuto

- `pdf-parse` aggiornato a 2.4.5 con API `PDFParse` e chiusura garantita del parser.
- Worker `pdf.worker.mjs` configurato con URL `file://` e incluso nel bundle standalone.
- Inclusi `@napi-rs/canvas` e `@napi-rs/canvas-win32-x64-msvc` nel tracing delle route preview e confirm.
- Corretto l'errore di produzione `ReferenceError: DOMMatrix is not defined`, causato dal binario canvas assente nel pacchetto standalone.
- Il selettore file può essere riutilizzato sullo stesso documento senza ricaricare la pagina.
- Schema e migration: invariati. Non eseguire migration o `db push`.

## Verifiche locali

- Riprodotto l'errore di produzione bloccando il fallback di Node alla cartella di sviluppo: `DOMMatrix is not defined`.
- Dopo la correzione, parsing del PDF reale `TAB. FERIE AL 30.11.2026 E PARTNER.pdf` sul bundle standalone isolato: `Novembre 2026`, ditta `EPARTE`, 8 dipendenti.
- Smoke test end-to-end sul server standalone con database SQL Server Docker temporaneo: autenticazione admin, upload multipart e preview `200 OK` con `Novembre 2026` e 8 righe.
- Il test vieta qualunque caricamento di `@napi-rs/canvas` esterno al bundle standalone.
- `npm run check`: lint e typecheck senza errori, 69 file e 554 test superati, build standalone verde.
- ZIP verificato con `server.js`, schema Prisma, worker PDF, `canvas/index.js`, `icudtl.dat` e `skia.win32-x64-msvc.node`.

## Pacchetto

- Versione: `1.3.3`.
- BUILD_ID: `6cX26-l0A_CNP0t9tF70F`.
- File: `D:\Develop\AI\Hr\presenze-hr-deploy.zip`, 150.110.108 byte.
- SHA256: `D8A16FF20EEB14E42DDE4FFF37BB35713BDD1D7273171721C6FFCBC95609FA03`.
- Commit: non ancora creato al momento del packaging.

## Pubblicazione

Copiare lo ZIP in `E:\HR\incoming`, poi su PowerShell amministrativa:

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

La deroga `TrustServerCertificate` è quella già autorizzata per il certificato autofirmato: TLS resta attivo ma l'identità del certificato non viene validata.

## Verifica

1. Verificare BUILD_ID `6cX26-l0A_CNP0t9tF70F`, versione `1.3.3` e health pubblico.
2. In Impostazioni → Import tabulato paghe, caricare `TAB. FERIE AL 30.11.2026 E PARTNER.pdf`.
3. Atteso: anteprima `Novembre 2026`, ditta `EPARTE`, 8 dipendenti, senza errore 500.
4. Verificare valori e corrispondenza dipendenti prima di confermare l'import.
5. In caso di errore, leggere `E:\www\hr\logs\stderr.log`; non devono comparire `DOMMatrix is not defined` o `Cannot find module '@napi-rs/canvas'`.

## Esito post-deploy

- Deploy della `1.3.3` completato; health pubblico e versione applicativa verificati.
- Verifica funzionale completata dall'utente con import del PDF reale in produzione, senza errori.
- Hotfix considerato verificato e operativo.

## Rollback

Solo applicativo, usando il backup stampato dallo script. Nessun rollback database richiesto.

## Nota

Il PDF originale non viene incluso nel repository per evitare la distribuzione di dati HR reali. Il lavoro M6 sui profili di import configurabili per tenant non è incluso in questa hotfix.
