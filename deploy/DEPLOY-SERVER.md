# Presenze HR — provisioning Windows Server/IIS

Questa guida riguarda il **primo provisioning** del server. Per gli aggiornamenti non estrarre pacchetti né spostare cartelle manualmente: usare `.agents/skills/hr-prod-deploy/SKILL.md`, `deploy/package.ps1`, `deploy/publish-server.ps1` e il runbook della release.

## Architettura e percorsi

```text
https://hr.epartner.it
        │ IIS + ARR + URL Rewrite
        ▼
http://127.0.0.1:3100 — Node 26.13.1, servizio NSSM PresenzeHR
        │
        ├── E:\www\hr              applicazione standalone
        ├── E:\www\hr\iis          physicalPath del sito IIS
        ├── E:\www\hr\public\uploads
        ├── SQL Server remoto       database PresenzeHR sulla LAN
        │   └── E:\HR\backups       backup SQL sul DB server
        ├── E:\HR\backups          backup legacy SQLite/configurazione app
        ├── E:\HR\incoming         pacchetti di release
        └── E:\HR\logs             stdout/stderr del servizio
```

Le notifiche realtime usano anche un WebSocket dedicato sulla porta **3101**, non SSE. La configurazione autorevole è in NSSM `AppEnvironmentExtra`; un eventuale `.env` è solo legacy/fallback.

## Prerequisiti

Sull'**app server** installare:

- Node.js 26.13.1 in `C:\Program Files\nodejs`.
- IIS con URL Rewrite e Application Request Routing; abilitare il reverse proxy nelle impostazioni ARR del server.
- NSSM in `C:\ProgramData\chocolatey\bin\nssm.exe`.
- Microsoft SQL Server Command Line Utilities per backup e operazioni amministrative remote.
- Certificato TLS valido per `hr.epartner.it`.

Sul **DB server** servono SQL Server, il database `PresenzeHR`, una directory backup accessibile al service account SQL e un account applicativo limitato a quel database. Verificare porta TCP, autenticazione e certificato TLS prima del provisioning.

Non modificare altri siti o la configurazione IIS globale oltre all'abilitazione ARR richiesta.

## 1. Build e pacchetto dal PC di sviluppo

```powershell
npm ci
npm run check
.\deploy\package.ps1
```

Copiare `presenze-hr-deploy.zip` in `E:\HR\incoming`. Il packaging valida `server.js`, `.next/BUILD_ID` e `prisma/schema.prisma`.

## 2. Prima estrazione dell'applicazione

**Solo per il primo provisioning**, sul server con PowerShell amministrativo:

```powershell
New-Item -ItemType Directory -Force -Path E:\HR\data, E:\HR\backups, E:\HR\logs, E:\www\hr, E:\www\hr\iis | Out-Null
Expand-Archive 'E:\HR\incoming\presenze-hr-deploy.zip' -DestinationPath 'E:\www\hr' -Force
Test-Path E:\www\hr\server.js
```

Copiare dal repository `deploy/iis-web.config` in `E:\www\hr\iis\web.config`.

## 3. Variabili di produzione

Preparare i valori usando `deploy/env.production.template`, senza salvare secret nel repository o nel runbook. Dopo l'installazione del servizio descritta al passaggio 5, configurarli in NSSM `AppEnvironmentExtra` e riavviare `PresenzeHR` prima del health check.

Impostare almeno:

- `DATABASE_URL=sqlserver://<db-host>:1433;database=PresenzeHR;user=<login>;password=<url-encoded>;encrypt=true;trustServerCertificate=false` con endpoint effettivo e account dedicato al solo database HR
- `AUTH_SECRET` e `NEXTAUTH_SECRET` con lo stesso valore casuale robusto
- `NEXTAUTH_URL=https://hr.epartner.it`
- `AUTH_TRUST_HOST=true`
- `SYSTEM_REGISTRATION_SECRET` solo per la creazione iniziale dell'admin
- `PORT=3100`, `HOSTNAME=127.0.0.1`, `NODE_ENV=production`, `WS_PORT=3101`
- le variabili Telegram/Microsoft Graph soltanto se le integrazioni sono abilitate

Dopo avere installato il servizio, verificare la presenza delle chiavi richieste senza stamparne i valori. Non copiare nei log l'output di `nssm get ... AppEnvironmentExtra`, perché contiene segreti.

## 4. Inizializzazione database

Per il primo database vuoto, dalla sessione PowerShell amministrativa sull'app server. Impostare `DATABASE_URL` nella sola sessione con endpoint e credenziali effettivi, senza stamparlo; usare la procedura protetta del runbook di release:

```powershell
Set-Location E:\www\hr
$env:DATABASE_URL = 'sqlserver://<db-host>:1433;database=PresenzeHR;user=<login>;password=<url-encoded>;encrypt=true;trustServerCertificate=false'
$env:HR_FRESH_PROVISION = '1'
$env:HR_ALLOW_PRODUCTION_PROVISION = '1'
node .\scripts\provision-fresh-sqlserver.mjs
Remove-Item Env:DATABASE_URL, Env:HR_FRESH_PROVISION, Env:HR_ALLOW_PRODUCTION_PROVISION -ErrorAction SilentlyContinue
```

Lo script esegue il provisioning iniziale da schema corrente, gli indici filtrati e registra tutte le migration come già applicate, evitando di rieseguire la baseline SQLite storica incompatibile con lo shadow database SQL Server. Richiede entrambe le conferme per il database di produzione e non va usato per aggiornamenti o database contenenti dati da modificare. Per un database esistente già allineato ma privo di storico migration, registrare prima la baseline con `prisma migrate resolve --applied <baseline-name>`. Per le release successive non usare questa sezione: seguire `hr-schema-change` e il runbook. Non eseguire `db:push` o `migrate deploy` senza avere verificato target e backup.

## 5. Servizio NSSM

Il pacchetto include lo script con i percorsi correnti:

```powershell
E:\www\hr\deploy\install-service.ps1
```

Lo script configura `E:\www\hr` come `AppDirectory`, avvio automatico, log in `E:\HR\logs` e restart dopo crash. Verificare:

```powershell
& 'C:\ProgramData\chocolatey\bin\nssm.exe' status PresenzeHR
Invoke-WebRequest http://127.0.0.1:3100/api/kiosk/health -UseBasicParsing | Select-Object -ExpandProperty Content
```

## 6. Sito IIS

Creare il sito HTTPS per `hr.epartner.it` con physicalPath `E:\www\hr\iis` e il certificato appropriato. Il `web.config` inoltra il traffico HTTP al servizio Node sulla porta 3100.

Consentire la porta WebSocket 3101 secondo la configurazione di rete adottata e verificare le notifiche dal browser. Non seguire vecchie guide basate su buffering SSE.

## 7. Primo admin e backup

1. Aprire `https://hr.epartner.it/register` e creare il primo admin usando il secret di registrazione.
2. Accedere e verificare dashboard e impostazioni.
3. Rimuovere/svuotare `SYSTEM_REGISTRATION_SECRET` dalla configurazione NSSM e riavviare il servizio.
4. Generare una API key per il kiosk da **Impostazioni → Chiavi API**.
5. Configurare schedule e un dipendente di test.
6. Pianificare `deploy/backup-db.ps1` con Task Scheduler e verificare un ripristino su un ambiente non produttivo.

## Aggiornamenti successivi

Non ripetere la prima estrazione e non arrestare/avviare manualmente il servizio per lo swap. La sequenza autorevole è:

1. `npm run check` e smoke test locali.
2. Runbook con stato schema e BUILD_ID.
3. `deploy/package.ps1`.
4. CI verde e copia dello ZIP in `E:\HR\incoming`.
5. Eventuali migration autorizzate secondo `hr-schema-change` e il runbook, dopo backup SQL verificato.
6. `E:\www\hr\deploy\publish-server.ps1 -ZipPath 'E:\HR\incoming\presenze-hr-deploy.zip' -DatabaseProvider SqlServer -ServerInstance '<host,porta>' -DbBackupDir 'E:\HR\backups' -SqlUser '<login>'`, con `SQLCMDPASSWORD` impostato nella sessione come descritto dal runbook.
7. Health check, smoke test browser e rollback tramite il backup creato dallo script se necessario.
