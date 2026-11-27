---
name: hr-ui-review
description: Audit e pulizia UX/UI del gestionale HR con identità Executive Ledger, accessibilità, responsive e verifica browser senza redesign generici
type: prompt
whenToUse: Quando si progettano, modificano o revisionano pagine, componenti, stili, navigazione, modali o interazioni del progetto HR
---

# UX/UI Presenze HR

## Direzione

- Prodotto operativo per admin HR e dipendenti: preciso, tranquillo, da registro di lavoro.
- Mantenere logo ePartner, token `src/app/globals.css`, Inter/Manrope e struttura delle sezioni.
- Chrome neutro; il colore sta in presenze, anomalie, saldi e grafici. Non introdurre gradienti decorativi, blob, glow o nuove palette casuali.
- Il dettaglio distintivo è la sottile riga teal di selezione, non una nuova decorazione.

## Regole

- Riutilizzare componenti e token esistenti; niente nuove dipendenze UI senza necessità.
- Sentence case, gerarchia tramite dimensione e colore, pesi non superiori a 600 salvo il logo. Numeri comparabili con `tabular-nums`.
- Icone Lucide da 16–18 px, stroke 1.5, colore del testo secondario; niente emoji come icone o decorazione.
- Target touch almeno 44×44 px, focus visibile, navigazione tastiera, autocomplete nei form e aggiornamenti asincroni annunciati.
- Modali con Escape, focus trap/ripristino, backdrop non invasivo e `overscroll-contain`.
- Focus iniziale sul primo campo del form, non sulla X; `useModalA11y` deve evitare refocus durante i rerender e preservare la digitazione nei campi tempo.
- Niente `transition-all` o animazioni di layout; rispettare reduced motion.
- Verificare contenuti lunghi, empty/loading/error state e assenza di scroll orizzontale a 375, 768 e 1280 px.

## Workflow

1. Leggi `src/app/globals.css`, shell e componenti interessati. Per refactoring esistente usa `unslop` in polish mode e `web-design-guidelines`; per nuove pagine puoi usare `frontend-design`. Hallmark solo per una redesign esplicitamente richiesta.
2. Elenca problemi osservati con file/riga. Non cambiare identità, ordine delle sezioni, dati o flussi per rendere la schermata semplicemente diversa.
3. Applica la modifica minima che risolve gerarchia, leggibilità, accessibilità e responsive.
4. Verifica i flussi reali nel browser incorporato con dati di sviluppo. Disabilita le integrazioni esterne senza leggere i secret; non creare account o record solo per ottenere screenshot.
5. Confronta screenshot desktop/mobile quando disponibili ed esegui `npm run check`. Dichiara ciò che richiede ancora una sessione autenticata o hardware.
