---
name: hr-check
description: Verifica modifiche del progetto Presenze HR con test mirati, lint, typecheck, suite completa, build e smoke test appropriati
type: prompt
whenToUse: Prima di considerare completata una modifica, dopo un bugfix o refactor, oppure quando l'utente chiede di validare il progetto
---

# Verifica Presenze HR

Non eseguire deploy, `db:push`, commit o push come parte della verifica.

1. Rileggi la richiesta e identifica comportamento atteso, file modificati e rischi.
2. Esegui i test più vicini al cambiamento. Esempi:
   - parser/calcoli: i relativi `src/lib/*.test.ts`;
   - ferie: i test sotto `src/lib/leaves/`;
   - API: il test della route e i test dei servizi coinvolti;
   - NFC: build Release x86 e checklist hardware quando il lettore è disponibile.
3. Dopo i controlli mirati esegui dalla root:

```bash
npm run check
```

Il comando comprende lint, typecheck, tutti i test Vitest e build standalone.

4. Per modifiche UI o API verifica il flusso reale in sviluppo, non soltanto import e compilazione:
   - usa il browser incorporato per UI, responsive e accessibilità;
   - esercita endpoint reali con autenticazione e dati di test;
   - verifica esplicitamente autorizzazione admin/dipendente quando pertinente;
   - per export XLSX apri il file generato e controlla contenuto e formattazione.
5. Per worker, mail, Telegram o WebSocket verifica avvio, errore e comportamento dopo restart senza usare credenziali o dati di produzione.
6. Controlla `git status` e rimuovi soltanto gli artefatti generati dai tuoi comandi che non servono al deliverable.

Se un controllo non è eseguibile, dichiarane causa e copertura mancante. Non presentare il lavoro come verificato finché i controlli pertinenti non passano. Non correggere test rotti o bug non correlati senza segnalarli.
