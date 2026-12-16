---
name: hr-prod-deploy
description: Usare per preparare o eseguire, solo su richiesta esplicita, il deploy di Presenze HR sul server Windows IIS/NSSM, il packaging standalone e il runbook di release
type: prompt
whenToUse: Deploy o rollback di produzione, packaging di una release, modifica schema da rilasciare oppure richiesta di un runbook operativo
---

# Deploy produzione Presenze HR

Deploy e rollback sono operazioni ad alto rischio e richiedono autorizzazione esplicita. Non eseguire automaticamente push, tag, copia sul server, `db:migrate:deploy`, stop del servizio o rollback. Per packaging e verifiche locali non toccare la produzione.

Server applicativo: IIS ARR + NSSM `PresenzeHR`, HTTP 3100 e WebSocket 3101. Il database SQL Server è su un host remoto della LAN: non assumere che condivida filesystem, account o percorsi con l'app server. Un incidente del 2026-04-17 causò circa 40 minuti di downtime: non improvvisare operazioni su filesystem o IIS.

## Percorsi autorevoli

| Risorsa | Percorso |
|---|---|
| App e NSSM `AppDirectory` | `E:\www\hr` sull'app server |
| IIS physicalPath | `E:\www\hr\iis\` — preservare |
| Upload runtime | `E:\www\hr\public\uploads\` — preservare |
| Staging pacchetto | `E:\HR\incoming` sull'app server |
| Database | `PresenzeHR` sul SQL Server remoto indicato nel runbook |
| Backup SQL | Directory configurata sul DB server, attualmente `E:\HR\backups` |
| SQLite legacy | `E:\HR\data\prod.db` sull'app server, solo pre-migrazione/rollback |
| NSSM | `C:\ProgramData\chocolatey\bin\nssm.exe` |
| Health servizio | `http://127.0.0.1:3100/api/kiosk/health` |

La configurazione effettiva di produzione è in NSSM `AppEnvironmentExtra`, non in un `.env` ricostruito. Non leggere o stampare i valori. Per SQL remoto usare un account dedicato al solo database HR; non passare password sulla riga di comando. `backup-db.ps1` legge la password dalla variabile di sessione `SQLCMDPASSWORD` quando si usa `-SqlUser` e richiede TLS. La validazione del certificato resta il default; `-TrustServerCertificate` è consentito solo per una deroga esplicita autorizzata e documentata nel runbook.

## Sequenza

1. Preparare il runbook `deploy/RELEASE-YYYY-MM-DD.md` usando l'ultimo come modello: commit, BUILD_ID, contenuto, endpoint SQL, stato schema e smoke test specifico.
2. Eseguire localmente `npm run check` e `hr-check`.
3. Determinare se lo schema è cambiato:

```bash
git diff <tag-precedente>..HEAD -- prisma/schema.prisma
```

4. Creare e validare il pacchetto:

```powershell
.\deploy\package.ps1
```

Lo script esegue build, assembla standalone/static/public/Prisma e valida `server.js`, `.next/BUILD_ID` e `prisma/schema.prisma`. Annotare il BUILD_ID.

5. Solo se richiesto, push e tag `rel-YYYY-MM-DD`; attendere CI verde prima del deploy.
6. Copiare manualmente lo ZIP in `E:\HR\incoming` sull'app server. Non estrarlo manualmente in `E:\www\hr`.

## Cambio schema

Seguire anche `hr-schema-change` e il runbook specifico. Le migration compatibili vengono applicate prima dello swap, solo dopo autorizzazione, connessione verificata e backup SQL completato con `RESTORE VERIFYONLY`.

```powershell
Expand-Archive 'E:\HR\incoming\presenze-hr-deploy.zip' -DestinationPath 'E:\HR\incoming\schema-stage' -Force
# Impostare DATABASE_URL nella sola sessione senza stamparlo, come descritto nel runbook.
& 'E:\HR\incoming\schema-stage\deploy\apply-migration-sqlcmd.ps1' `
  -MigrationName '<migration-name>' `
  -MigrationFile 'E:\HR\incoming\schema-stage\prisma\migrations\<migration-name>\migration.sql' `
  -ServerInstance '<host,porta-verificata>' -DbName 'PresenzeHR' -TrustServerCertificate
```

Lo script esegue `migration.sql` con `sqlcmd` e registra il checksum in `_prisma_migrations`, senza dipendere dalla connessione Prisma che in produzione può fallire con P1000 anche con credenziali valide. È idempotente e salta una migration già applicata. Non eseguire `prisma migrate deploy` in produzione salvo necessità specifica di cambiare approccio.

Se lo schema non è cambiato, saltare completamente questo passaggio.

## Swap codice

Dal server, PowerShell amministrativo. Per la prima release con script aggiornati usare la copia in `E:\HR\incoming\schema-stage\deploy`, non quella precedente in `E:\www\hr\deploy`.

```powershell
# SQLCMDPASSWORD deve essere già impostato nella sessione senza essere stampato.
& 'E:\www\hr\deploy\publish-server.ps1' `
  -ZipPath 'E:\HR\incoming\presenze-hr-deploy.zip' `
  -DatabaseProvider SqlServer `
  -ServerInstance '<host,porta-verificata>' `
  -DbBackupDir 'E:\HR\backups' `
  -SqlUser '<login-applicativo>'
```

Lo script valida ZIP e AppDirectory, esegue il backup DB, ferma il servizio, crea un backup datato dell'app, estrae il pacchetto, ripristina `.env`, `public\uploads`, `logs` e `iis`, riavvia e verifica health. Non modifica il contenuto del database.

Il provider non viene dedotto dalla presenza del vecchio `prod.db`: SQL Server resta il default e SQLite richiede `-DatabaseProvider SQLite`. Per SQL Server remoto `DbBackupDir` è un percorso locale al motore SQL; la retention dei `.bak` va applicata sul DB server.

Un errore prima dello stop lascia normalmente il sito attivo: correggere la causa e rieseguire dopo avere verificato lo stato.

## Verifica

```powershell
Invoke-WebRequest http://127.0.0.1:3100/api/kiosk/health -UseBasicParsing | Select-Object -ExpandProperty Content
```

Poi su `https://hr.epartner.it`: login, dashboard e smoke test specifico della release. Verificare anche WebSocket se sono state toccate le notifiche. Non usare dati reali per prove distruttive.

## Rollback

Solo su richiesta esplicita e usando il backup stampato dallo script:

```powershell
$nssm = 'C:\ProgramData\chocolatey\bin\nssm.exe'
& $nssm stop PresenzeHR confirm
$bak = Get-ChildItem 'E:\www\hr.bak-*' -Directory | Sort-Object Name -Descending | Select-Object -First 1
Remove-Item 'E:\www\hr' -Recurse -Force
Move-Item $bak.FullName 'E:\www\hr'
& $nssm start PresenzeHR
```

Il rollback DB non è implicito: valutarlo separatamente. Per modifiche additive il vecchio codice normalmente ignora nuove colonne/tabelle. Dopo traffico reale sul nuovo database, non tornare al vecchio SQLite senza reconciliare le scritture.

## Vincoli

- Non rinominare o spostare manualmente `E:\www\hr`: contiene `iis\` e upload.
- Non toccare la configurazione globale IIS, altri siti o altri database sul SQL Server condiviso.
- Non sopprimere backup o health check con gli switch di skip salvo richiesta motivata.
- Non usare `trustServerCertificate=true` per aggirare errori TLS: sistemare hostname/catena del certificato oppure documentare una deroga esplicita autorizzata.
- Conservare BUILD_ID, commit, esito CI, backup e risultati dei controlli nel runbook.
