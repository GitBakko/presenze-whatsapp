---
name: hr-schema-change
description: Gestisce in modo controllato modifiche a Prisma/SQLite nel progetto HR, senza migrations e senza accesso implicito al database di produzione
type: prompt
whenToUse: Quando si propone, implementa, verifica o prepara il rilascio di una modifica a prisma/schema.prisma
---

# Modifica schema Prisma

Le modifiche schema richiedono una richiesta esplicita. Non leggere file `.env` e non usare database o snapshot di produzione per lo sviluppo.

## Sviluppo

1. Esamina `git diff -- prisma/schema.prisma` e spiega impatto su dati, indici, vincoli e codice esistente.
2. Conferma che il target sia il database di sviluppo. Non inferire mai un target di produzione.
3. Preferisci modifiche additive e retrocompatibili. Per rename, drop o trasformazioni dati, fermati e concorda una strategia esplicita: `db:push` non è una migration versionata.
4. Prima del `db:push` autorizzato, crea un backup del database di sviluppo se contiene dati utili.
5. Esegui soltanto dopo autorizzazione:

```bash
npm run db:push
npm run db:generate
```

6. Aggiorna query, tipi, validazioni, audit e test interessati. Non aggirare vincoli o errori Prisma.
7. Esegui i test mirati e poi `npm run check`.

## Preparazione release

1. Confronta lo schema con il tag della release precedente:

```bash
git diff <tag-precedente>..HEAD -- prisma/schema.prisma
```

2. Dichiara nel runbook che lo schema è cambiato e quali operazioni sono additive o richiedono attenzione.
3. Per produzione seguire anche `hr-prod-deploy`: backup verificato e `db:push` dallo schema-stage prima dello swap del codice, solo con autorizzazione esplicita.
4. Non eseguire mai automaticamente il `db:push` di produzione, il deploy o il rollback del database.
