---
name: hr-prod-deploy
description: Usare per preparare o eseguire, solo su richiesta esplicita, il deploy di Presenze HR sul server Windows IIS/NSSM, il packaging standalone e il runbook di release
type: prompt
whenToUse: Deploy o rollback di produzione, packaging di una release, modifica schema da rilasciare oppure richiesta di un runbook operativo
---

# Deploy produzione Presenze HR

Deploy e rollback sono operazioni ad alto rischio e richiedono autorizzazione esplicita. Non eseguire automaticamente push, tag, copia sul server, `db:migrate:deploy`, stop del servizio o rollback. Per packaging e verifiche locali non toccare la produzione.

Server: IIS ARR + NSSM `PresenzeHR`, HTTP 3100 e WebSocket 3101. Un incidente del 2026-04-17 causò circa 40 minuti di downtime: non improvvisare operazioni su filesystem o IIS.

## Percorsi autorevoli

| Risorsa | Percorso |
|---|---|
| App e NSSM `AppDirectory` | `E:\www\hr` |
| IIS physicalPath | `E:\www\hr\iis\` — preservare |
| Upload runtime | `E:\www\hr\public\uploads\` — preservare |
| Staging pacchetto | `E:\HR\incoming` |
| Database | `E:\HR\data\prod.db` |
| Backup DB | `E:\HR\backups` |
| NSSM | `C:\ProgramData\chocolatey\bin\nssm.exe` |
| Health pubblico servizio | `http://127.0.0.1:3100/api/kiosk/health` |

La configurazione effettiva di produzione è in NSSM `AppEnvironmentExtra`, non in un `.env` ricostruito. Non leggere o stampare i valori.

## Sequenza

1. Preparare il runbook `deploy/RELEASE-YYYY-MM-DD.md` usando l'ultimo come modello: commit, BUILD_ID, contenuto, stato schema e smoke test specifico.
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
6. Copiare manualmente lo ZIP in `E:\HR\incoming` sul server. Non estrarlo manualmente in `E:\www\hr`.

## Cambio schema

Seguire anche `hr-schema-change`. Le migration compatibili vengono applicate prima dello swap, solo dopo autorizzazione e backup verificato:

```powershell
Expand-Archive 'E:\HR\incoming\presenze-hr-deploy.zip' -DestinationPath 'E:\HR\incoming\schema-stage' -Force
$env:DATABASE_URL = 'file:E:/HR/data/prod.db'
npx prisma migrate deploy --schema='E:\HR\incoming\schema-stage\prisma\schema.prisma'
```

La CLI Prisma deve corrispondere a `@prisma/client`. Modifiche non additive richiedono una strategia separata; non procedere con questa sequenza.

Se lo schema non è cambiato, saltare completamente questo passaggio.

## Swap codice

Dal server, PowerShell amministrativo:

```powershell
E:\www\hr\deploy\publish-server.ps1 -ZipPath 'E:\HR\incoming\presenze-hr-deploy.zip'
```

Lo script valida ZIP e AppDirectory, esegue il backup DB, ferma il servizio, crea un backup datato dell'app, estrae il pacchetto, ripristina `.env`, `public\uploads`, `logs` e `iis`, riavvia e verifica health. Non modifica il contenuto del database.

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

Il rollback DB non è implicito: valutarlo separatamente. Per modifiche additive il vecchio codice normalmente ignora nuove colonne/tabelle.

## Vincoli

- Non rinominare o spostare manualmente `E:\www\hr`: contiene `iis\` e upload.
- Non toccare la configurazione globale IIS o altri siti.
- Non sopprimere backup o health check con gli switch di skip salvo richiesta motivata.
- Conservare BUILD_ID, commit, esito CI, backup e risultati dei controlli nel runbook.
