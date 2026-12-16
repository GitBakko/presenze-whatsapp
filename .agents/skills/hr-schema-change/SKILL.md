---
name: hr-schema-change
description: Gestisce in modo controllato modifiche a Prisma/SQLite/SQL Server con migration versionate e senza accesso implicito al database di produzione
type: prompt
whenToUse: Quando si propone, implementa, verifica o prepara il rilascio di una modifica a prisma/schema.prisma o a prisma/migrations
---

# Modifica schema Prisma

Le modifiche schema richiedono una richiesta esplicita. Non leggere file `.env` e non usare database o snapshot di produzione per lo sviluppo.

## Sviluppo

1. Esamina `git diff -- prisma/schema.prisma` e spiega impatto su dati, indici, vincoli e codice esistente.
2. Conferma che il target sia il database di sviluppo. Non inferire mai un target di produzione.
3. Preferisci modifiche additive e retrocompatibili. Per rename, drop o trasformazioni dati, fermati e concorda una strategia esplicita con migration custom e backup.
4. Prima di applicare una migration, crea un backup del database di sviluppo se contiene dati utili.
5. Crea la migration con:

```bash
npm run db:migrate:dev -- --name <nome-descrittivo>
npm run db:generate
```

6. Verifica SQL e migration generate in `prisma/migrations/`, soprattutto tipi, indici filtrati e vincoli con campi nullable. Non aggirare errori Prisma.
7. Applica con `npm run db:migrate:deploy` solo al target confermato e verifica con `npm run db:migrate:status`.
8. Aggiorna query, tipi, validazioni, audit e test interessati. Esegui test mirati e poi `npm run check`.

Non usare `db:push` per modifiche ordinarie. È consentito solo per provisioning iniziale esplicito su database vuoto.

## Database esistenti senza storico

Per un database già allineato allo schema ma privo di `_prisma_migrations`, registra la baseline senza applicarla:

```bash
npx prisma migrate resolve --applied <baseline-name>
```

Su database nuovi usa normalmente `db:migrate:deploy`.

## Preparazione release

1. Confronta schema e migration con la release precedente:

```bash
git diff <tag-precedente>..HEAD -- prisma/schema.prisma prisma/migrations
```

2. Dichiara nel runbook quali migration vengono applicate, impatto dati e rollback. Includi `prisma/migrations/` nel pacchetto.
3. Per produzione seguire anche `hr-prod-deploy`: backup verificato e `deploy/apply-migration-sqlcmd.ps1` dallo schema-stage prima dello swap del codice, solo con autorizzazione esplicita. Lo script applica la migration e registra il checksum in `_prisma_migrations` senza dipendere da Prisma, evitando P1000 con credenziali valide.
4. Non eseguire mai automaticamente migration di produzione, deploy o rollback del database.
