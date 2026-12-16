# Open points HR

Ultimo aggiornamento: 2026-12-04

Stati possibili: `DA FARE`, `IN CORSO`, `VERIFICA`, `COMPLETATO`, `PIANIFICATO`.

## Modifiche richieste

| ID | Punto | Stato | Avanzamento e criterio di chiusura |
|---|---|---|---|
| M1 | Storico consegne report con destinatario, stato, data, errore e retry | COMPLETATO | Esiti persistiti per tenant/destinatario, tabella con tentativi/consegne/errori e retry mirato. Refresh anche dopo “Invia ora”. Test API e worker verdi; verifica browser su errore e retry. |
| M2 | Gestione utenti: inviti multipli, ruoli/tenant, ultimo accesso e procedure guidate | COMPLETATO | Inviti fino a 20 email con password temporanea, associazione account esistenti, ultimo login, ruoli dalla membership e contesto HTTP asincrono corretto. Verifica browser su invito, ultimo accesso e isolamento ePartner/NxT Link. |
| M3 | Revisione presenze e anomalie: anteprima, azioni massive e alternativa al doppio clic | COMPLETATO | Celle attivabili con un clic/tap, anteprima live con il calcolatore di dominio e risoluzione multipla con motivo/conferma. Verifica browser su preview e selezione/risoluzione multipla. |
| M4 | Uniformità responsive e accessibilità delle sottopagine amministrative | COMPLETATO | `PageTitle` applicato a tutte le sottopagine rimanenti, icone decorative coerenti, controlli touch e focus. Verifica browser a 375, 768 e 1280 px senza overflow. |
| M5 | Provisioning e deploy SQL Server più affidabili | COMPLETATO | `db:provision:fresh` con doppia conferma per produzione, schema/indici/storico verificati su database vuoto, indice filtrato `User.employeeId` e ricerca `sqlcmd` anche in `E:\HR\tools`. |
| M6 | Profili di import payroll configurabili per tenant | PIANIFICATO | Registro profili con mapping azienda/header/righe/categorie/locale, selezione in anteprima e validazione prima del salvataggio; default retrocompatibile `EPARTE`. |

## Nuove funzionalità da discutere

| ID | Punto | Stato | Avanzamento e criterio di chiusura |
|---|---|---|---|
| F1 | Richieste di rettifica timbrature da parte del dipendente | PIANIFICATO | Workflow dipendente/admin con motivazione, differenza valori, approvazione/rifiuto e audit. |
| F2 | Workflow di approvazione straordinari | PIANIFICATO | Stati calcolato/autorizzato/esportabile, approvazione per giorno o periodo e note. |
| F3 | Turni, rotazioni ed eccezioni calendario | PIANIFICATO | Turni temporanei e sostituzioni integrati nei calcoli di presenze e maturazione. |
| F4 | MFA configurabile per tenant | PIANIFICATO | TOTP, codici di recupero e obbligo opzionale per amministratori, integrato con recupero password. |
| F5 | Centro audit amministrativo | PIANIFICATO | Filtri per periodo, operatore, dipendente e azione, limitati al tenant attivo. |

## Timbratura mobile

| ID | Punto | Stato | Avanzamento e criterio di chiusura |
|---|---|---|---|
| MOB1 | PWA per timbrare dal cellulare, attivabile dall'admin | PIANIFICATO | Attivazione tenant/dispositivo, associazione monouso, credenziale revocabile, tenant derivato solo dal dispositivo, stesso servizio Telegram, timestamp server, online-first e niente geolocalizzazione obbligatoria nella prima versione. |
