# Open points HR

Ultimo aggiornamento: 2026-12-17

Stati possibili: `DA FARE`, `IN CORSO`, `VERIFICA`, `COMPLETATO`, `PIANIFICATO`.

## Modifiche richieste

| ID | Punto | Stato | Avanzamento e criterio di chiusura |
|---|---|---|---|
| M1 | Storico consegne report con destinatario, stato, data, errore e retry | COMPLETATO | Esiti persistiti per tenant/destinatario, tabella con tentativi/consegne/errori e retry mirato. Refresh anche dopo “Invia ora”. Test API e worker verdi; verifica browser su errore e retry. |
| M2 | Gestione utenti: inviti multipli, ruoli/tenant, ultimo accesso e procedure guidate | COMPLETATO | Inviti fino a 20 email con password temporanea, associazione account esistenti, ultimo login, ruoli dalla membership e contesto HTTP asincrono corretto. Verifica browser su invito, ultimo accesso e isolamento ePartner/NxT Link. |
| M3 | Revisione presenze e anomalie: anteprima, azioni massive e alternativa al doppio clic | COMPLETATO | Celle attivabili con un clic/tap, anteprima live con il calcolatore di dominio e risoluzione multipla con motivo/conferma. Verifica browser su preview e selezione/risoluzione multipla. |
| M4 | Uniformità responsive e accessibilità delle sottopagine amministrative | COMPLETATO | `PageTitle` applicato a tutte le sottopagine rimanenti, icone decorative coerenti, controlli touch e focus. Verifica browser a 375, 768 e 1280 px senza overflow. |
| M5 | Provisioning e deploy SQL Server più affidabili | COMPLETATO | `db:provision:fresh` con doppia conferma per produzione, schema/indici/storico verificati su database vuoto, indice filtrato `User.employeeId` e ricerca `sqlcmd` anche in `E:\HR\tools`. |
| M6 | Profili di import payroll configurabili per tenant | COMPLETATO | Migration additiva, registro con mapping azienda/header/righe/categorie/locale, selezione coerente in anteprima/conferma, validazione e storico profilo. Fallback `EPARTE` limitato al proprio tenant. Browser: profilo salvato, PDF 8/8 associati, NxT Link senza eredità, responsive 375/768/1280. Suite: 69 file e 558 test, build verde. |
| M6.1 | Validazione di un tracciato payroll reale per il secondo tenant | PIANIFICATO | Prerequisito esterno: al momento non esiste un vero tracciato per il secondo tenant. Quando sarà disponibile un PDF anonimizzato, configurare il profilo, verificare anteprima/valori e aggiungere un fixture sintetico rappresentativo. Non blocca il rilascio dell'infrastruttura M6. |

## Nuove funzionalità

Priorità proposta il 2026-12-17 in base a valore operativo, riuso delle fondamenta esistenti, dipendenze e impatto sui calcoli. Non è un ordine vincolante. Per i soli punti residui l'ordine è **MOB1 → F2 → F4 → F3**; M6.1 resta subordinata alla disponibilità del tracciato reale e non blocca questa sequenza.

| ID | Punto | Priorità | Stato | Rivalidazione sul codice attuale e criterio di chiusura |
|---|---|---|---|---|
| F1 | Richieste di rettifica timbrature da parte del dipendente | P1 | COMPLETATO | Migration additiva, snapshot originale/proposto, richiesta dipendente con motivazione e diff, approvazione/rifiuto admin con note, controllo richieste obsolete, applicazione atomica condivisa con revisione presenze, ricalcolo anomalie e audit `EMPLOYEE_REQUEST`. Browser desktop verificato end-to-end dipendente/admin; test SQL su stale, audit e isolamento. Emulazione mobile non verificata per errore dello strumento browser. |
| F2 | Workflow di approvazione straordinari | P3 | PIANIFICATO | Presenti straordinario calcolato da schedule, blocchi `OVERTIME_START/END` informativi e report/export. Manca qualunque stato autorizzativo. Definire stati calcolato/autorizzato/esportabile, approvazione per giorno o periodo, note e comportamento dei report pre-esistenti. |
| F3 | Turni, rotazioni ed eccezioni calendario | P6 | PIANIFICATO | Presenti `EmployeeSchedule` statico per giorno settimanale, fallback lun-ven e `WorkTimeAdjustment` per riduzioni datate. Mancano validità temporale degli orari, turni temporanei, rotazioni e sostituzioni. Alto impatto: presenze, anomalie, ferie, maturazione, report e kiosk devono usare la stessa risoluzione dello schedule. |
| F4 | MFA configurabile per tenant | P5 | PIANIFICATO | Nessuna implementazione MFA/TOTP presente. Esistono password temporanee, cambio obbligatorio, recupero self-service e rate limiting. Aggiungere TOTP, codici di recupero e obbligo opzionale admin senza indebolire recupero password e sessioni esistenti. |
| F5 | Centro audit amministrativo | P4 | COMPLETATO | API e UI aggregano `AttendanceRecordEdit`, `LeaveRequestEdit`, `WorkTimeAdjustmentAudit` e payroll senza duplicare log. Filtri per periodo Europe/Rome, operatore, dipendente, azione e modulo; paginazione aggregata. Browser desktop: 4 moduli, filtro dipendente e zero eventi nel secondo tenant. Suite completa: 69 file e 559 test, build verde. Emulazione mobile non verificata per errore dello strumento browser. |

## Timbratura mobile

| ID | Punto | Priorità | Stato | Rivalidazione sul codice attuale e criterio di chiusura |
|---|---|---|---|---|
| MOB1 | PWA per timbrare dal cellulare, attivabile dall'admin | P2 | PIANIFICATO | Presenti timbrature NFC e Telegram con classifier comune, `EmployeeApiKey` personale tenant-scoped per la sola lettura e UI responsive. Assenti manifest/service worker PWA, enrollment dispositivo e endpoint mobile di timbratura. Prima estrarre un servizio di timbratura condiviso per non creare una terza logica; poi attivazione tenant/dispositivo, associazione monouso, credenziale revocabile, timestamp server, online-first e niente geolocalizzazione obbligatoria nella prima versione. |
