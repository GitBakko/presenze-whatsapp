# Istruzioni per agenti — Presenze HR

## Progetto

Presenze HR è un'applicazione italiana multi-tenant per timbrature, anomalie, ferie/ROL e report payroll. L'app gira su un singolo Windows Server con IIS/ARR e NSSM, non in ambiente serverless; SQL Server è su un host dedicato della LAN. L'isolamento tra tenant è obbligatorio: root agisce solo in un tenant esplicito.

Stack: Next.js 16 App Router, React 19, TypeScript strict, Prisma 6, SQL Server, NextAuth v5, Tailwind 4, ExcelJS, Recharts e Vitest. Il servizio NFC in `tools/PresenzeNfcService` usa C# e .NET Framework 4.8.

UI e messaggi di dominio sono in italiano. Mantenere lo stile e le convenzioni dei moduli esistenti; non aggiungere dipendenze senza una necessità concreta.

## Mappa

- `src/app/(dashboard)/`: pagine protette.
- `src/app/api/`: API Route Handler.
- `src/lib/`: dominio, persistenza, integrazioni e worker.
- `src/components/`: componenti React condivisi.
- `prisma/schema.prisma`: modello dati.
- `tools/PresenzeNfcService/`: servizio Windows per il kiosk NFC.
- `deploy/`: packaging, pubblicazione e runbook di release.
- `docs/superpowers/`: specifiche e piani storici, non necessariamente attuali.

Codice, schema e test correnti sono la fonte primaria. Per gli aggiornamenti di produzione usare `.agents/skills/hr-prod-deploy/SKILL.md`, gli script correnti in `deploy/` e l'ultimo runbook di release.

## Comandi

```bash
npm run dev
npm run lint
npm run typecheck
npm test
npm run build
npm run check
npm run db:generate
```

Per un test mirato:

```bash
npx vitest run src/lib/calculator.test.ts
npx vitest run -t "overtime"
```

Dopo modifiche al codice eseguire prima i test mirati, poi `npm run check`. Per modifiche UI verificare anche il flusso reale nel browser, con dati di sviluppo. Non eseguire build, test o smoke test contro la produzione.

## UX/UI

- Mantenere l'identità Executive Ledger e i token in `src/app/globals.css`; ePartner è il fallback, mentre logo, favicon, nome e colore primario possono essere personalizzati dal tenant senza nuovi stili per singola pagina.
- Per audit, modifiche e review seguire `.agents/skills/hr-ui-review/SKILL.md`.
- Chrome neutro, sentence case, icone Lucide coerenti, colori semantici solo per stati e dati.
- Target touch almeno 44×44 px, focus visibile, tastiera, reduced motion e layout senza scroll orizzontale a 375/768/1280 px.
- Le modali aprono il focus sul primo campo del form, mai sulla X; callback di chiusura stabili tramite ref per evitare refocus durante la digitazione.

## Regole di dominio

- Date e orari di dominio sono stringhe `YYYY-MM-DD` e `HH:MM`, non `DateTime`. Usare `src/lib/tz.ts` e `src/lib/date-utils.ts` per conversioni e data corrente Europe/Rome.
- Non usare `toISOString().split("T")[0]` per ottenere date locali; la regola ESLint `local/no-iso-split` lo impedisce.
- Le pause NON si sottraggono dalle ore lavorate: `hoursWorked` è l'intervallo ENTRY→EXIT.
- Gli straordinari calcolati dipendono dallo schedule; i blocchi `OVERTIME_START/END` espliciti sono informativi.
- Gli import sono idempotenti tramite il vincolo su employee/date/type/declaredTime; preservarlo.
- I saldi ferie/ROL sono ricalcolati dai record. Solo `*CarryOver` e `*AccrualAdjust` sono input manuali autorevoli; `*Accrued` e `*Used` persistiti non guidano il calcolo.
- Giorni lavorativi e maturazione devono rispettare schedule, festività italiane, assunzione e cessazione.
- `WorkTimeAdjustment` riduce l'orario effettivo senza alterare timbrature o schedule. Ferie, maturazione, malattia e permessi speciali sono proporzionali; ROL resta in ore effettive entro il limite giornaliero. Periodi attivi non sovrapposti, modifiche e annullamenti auditati con `version`, annullamento solo soft delete con storico preservato; niente cancellazione fisica. Gli snapshot delle richieste preservano minuti e consumo.
- Le modifiche a ferie e presenze devono preservare audit trail e, per `LeaveRequest`, il controllo ottimistico tramite `version`.
- Per parser, calcoli, saldi, sovrapposizioni ed export aggiungere o aggiornare test con dati sintetici e casi limite deterministici.

## Server, worker e realtime

- I singleton condivisi devono essere ancorati a `globalThis`: in standalone i moduli possono essere duplicati tra chunk.
- I worker di durata pari al processo si avviano da `src/instrumentation.ts`, solo nel runtime Node.js.
- Mail ingest, report mensili e WebSocket fanno parte del processo applicativo: non introdurre assunzioni serverless o più repliche senza una progettazione esplicita.
- Le notifiche realtime usano un WebSocket dedicato (`WS_PORT`, default 3101), non SSE.
- Il bus realtime è effimero; non usarlo come persistenza.
- Il tenant va propagato per l'intera operazione asincrona con `runWithTenant`; non usare `enterWith` dopo un `await`. Il middleware interno imposta `x-tenant-id` e il proxy Prisma lo applica a ogni query; niente fallback mutabile al tenant scelto da un admin. Telegram, NFC e chiavi personali derivano il tenant esclusivamente dalle proprie credenziali/associazioni.

## Autenticazione e autorizzazione

- `src/middleware.ts` verifica sessione/account attivo e CSRF same-origin, ma non sostituisce l'autorizzazione della route.
- Ogni API deve scegliere esplicitamente il proprio controllo: `checkAuth()` per admin, `checkAuthAny()` per utenti attivi, `resolveEmployeeId()` per limitare i dati del dipendente.
- `src/lib/tenant-context.ts` e il proxy in `src/lib/db.ts` applicano `tenantId` a query e scritture. Non aggiungere modelli tenant senza campo e relazione `tenantId`; usare chiavi uniche composite e indici filtrati per campi opzionali.
- Le integrazioni machine usano Bearer token: `ApiKey` per kiosk/external ed `EmployeeApiKey` per il portale dipendente, entrambe tenant-scoped e associate al contesto del tenant.
- Root può operare cross-tenant solo selezionando esplicitamente un tenant; non è un bypass ai filtri ORM.
- Le route pubbliche nel matcher devono avere un meccanismo di autenticazione specifico.
- Validare input ai confini e preservare gli shape di risposta esistenti, salvo cambio richiesto.
- Non loggare secret, token, API key, documenti payroll o dati HR non necessari.

## Database

- Usare `npm run db:migrate:dev` per creare migration in sviluppo e `npm run db:migrate:deploy` per applicarle in CI/staging/produzione. Le migration in `prisma/migrations/` sono versionate.
- Non usare `db:push` per modifiche schema ordinarie; è consentito solo per provisioning iniziale esplicito.
- Dopo una modifica autorizzata a `prisma/schema.prisma`, seguire `.agents/skills/hr-schema-change/SKILL.md` ed eseguire `npm run db:generate`.
- Non usare database o snapshot di produzione per sviluppo e test. Non inviare database, fixture payroll o upload a servizi esterni.

## Deploy e operazioni

- Commit, push, tag, installazione servizi e deploy richiedono una richiesta esplicita dell'utente.
- La configurazione di produzione autorevole è in NSSM `AppEnvironmentExtra`, non in un `.env` ricostruito.
- Non rinominare o spostare manualmente `E:\www\hr`: la pubblicazione usa `deploy/publish-server.ps1`.
- `iis/`, `public/uploads/`, `logs/` e l'eventuale `.env` devono essere preservati durante lo swap.
- Non modificare la configurazione globale IIS o altri siti sul server.
- Per le migration additive in produzione usare `deploy/apply-migration-sqlcmd.ps1`, che applica `migration.sql` con `sqlcmd`, registra il checksum in `_prisma_migrations` ed è idempotente. Non ripetere `prisma migrate deploy` in produzione: può fallire con P1000 anche con credenziali valide.
- Non eseguire `db:migrate:deploy` sulla produzione senza runbook, backup e autorizzazione esplicita.

## File locali e segreti

Non leggere `.env`, `.env.local`, chiavi private o altri segreti. Usare `.env.example` e i template per conoscere i nomi delle variabili. `.kimi-code/local.toml` contiene solo preferenze locali e non deve essere versionato.
