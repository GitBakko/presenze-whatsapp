# Changelog

## 1.4.1 — 2026-12-17

### KPI ferie e permessi

- Corretta la visualizzazione dei saldi: giorni di ferie e ore di permesso vengono sommati in un unico monte ore e poi rappresentati come giorni e ore.
- La conversione usa le ore lavorative giornaliere derivate dallo schedule del dipendente.
- Esempio: 1,67 giorni e 28,16 ore diventano 5 giorni e 1,52 ore con giornata da 8 ore.

## 1.4.0 — 2026-12-17

### Saldi ferie e predittore

- KPI combinati giorni/ore per residuo al netto dei futuri, richieste future e maturazione residua, condivisi tra scheda ferie, vista per dipendente e dettaglio dipendente.
- Corretto il calcolo che poteva classificare come futura una differenza di consumo su ferie già concluse.
- Il filtro Richieste si apre su “In attesa” senza modificare l’ordine delle schede.
- Predittore disattivabile per tenant, con blocco di ricalcoli automatici, manuali e rischedulazioni; richieste esistenti invariate.

### Rettifiche timbrature

- I dipendenti possono proporre la rettifica di un giorno con motivazione e anteprima delle differenze.
- Approvazione o rifiuto admin con note; nessuna modifica diretta da parte del dipendente.
- Snapshot con rilevamento delle richieste obsolete, applicazione atomica e ricalcolo anomalie.
- Audit delle modifiche collegato alla richiesta tramite `correctionRequestId`.

### Centro audit

- Vista amministrativa unificata per timbrature, ferie, orario effettivo e import payroll.
- Filtri per periodo, operatore, dipendente, azione e modulo, con paginazione aggregata e isolamento tenant.

### Profili import paghe per tenant

- Registro amministrativo per configurare azienda, intestazione, righe, categorie, colonne e locale numerico dei tabulati PDF.
- Selezione del profilo in anteprima e conferma, con ID e nome profilo conservati nello storico import.
- Validazione delle configurazioni prima del salvataggio e profilo predefinito per tenant.
- Formato standard `EPARTE` retrocompatibile e disponibile solo nel tenant ePartner; gli altri tenant richiedono un profilo dedicato.
- Migration additiva `PayrollImportProfile` e metadati profilo sugli import, senza modifiche ai dati esistenti.

## 1.3.3 — 2026-12-16

### Import tabulato paghe

- Inclusi `@napi-rs/canvas` e il binario nativo Windows nel bundle standalone, eliminando l'errore `DOMMatrix is not defined` in produzione.
- Verificato il PDF di novembre 2026 sul bundle isolato, senza dipendenze dalla cartella di sviluppo: 8 dipendenti rilevati.

## 1.3.2 — 2026-12-16

### Import tabulato paghe

- Configurato `pdf.worker.mjs` tramite URL `file://` e incluso nel bundle standalone.
- Ripristinata l'anteprima PDF in sviluppo; il runtime di produzione richiede anche la dipendenza nativa inclusa nella 1.3.3.
- Il selettore file può essere riutilizzato sullo stesso documento senza ricaricare la pagina.

## 1.3.1 — 2026-12-16

### Import tabulato paghe

- Aggiornato `pdf-parse` alla versione 2.4.5 e alla nuova API `PDFParse`.
- Supportati PDF con struttura XRef non compatibile con la precedente libreria, incluso `TAB. FERIE AL 30.11.2026 E PARTNER.pdf`.
- Chiusura del parser garantita anche in caso di errore.

## 1.3.0 — 2026-12-05

### Report presenze

- Storico consegne per destinatario con ultimo tentativo, ultima consegna, errore e retry mirato.
- Aggiornamento immediato dello storico anche dopo “Invia ora”.
- Oggetto email e nomi file XLSX includono il tenant.

### Utenti e accessi

- Inviti multipli con password temporanea e cambio obbligatorio al primo accesso.
- Ultimo login registrato e mostrato nella gestione utenti.
- Ruoli, associazioni e modifiche aggiornano la membership del tenant attivo, con contesto HTTP corretto.

### Revisione e amministrazione

- Celle di revisione attivabili con un clic/tap e anteprima live delle modifiche.
- Selezione e risoluzione multipla delle anomalie con motivo e conferma.
- Titoli e icone uniformi in tutte le sottopagine amministrative.

### Provisioning e deploy

- Provisioning iniziale SQL Server guidato con doppia conferma per la produzione.
- Indice filtrato `User.employeeId` e ricerca `sqlcmd` anche in `E:\HR\tools`.
- Migration `lastLoginAt`, additiva e senza impatto sulle credenziali esistenti.

## 1.2.1 — 2026-12-04

### Report presenze mensile

- Gli esiti di consegna vengono registrati per tenant e destinatario.
- Il mese non viene più marcato come inviato con consegne fallite, parziali o senza destinatari.
- I retry automatici coinvolgono soltanto i destinatari che non hanno ancora ricevuto il report, evitando duplicati.
- L'invio manuale “Invia ora” resta indipendente dai marcatori automatici.
- Oggetto email e nomi dei file XLSX includono il tenant per evitare ambiguità tra report.

## 1.2.0 — 2026-12-04

### Accesso e recupero password

- Gli amministratori possono impostare una password temporanea per gli utenti senza conoscere quella attuale.
- Recupero self-service dalla pagina di login con invio email di una password temporanea.
- Cambio obbligatorio al primo accesso, senza richiedere la vecchia password.
- La password temporanea viene invalidata dopo la sostituzione; risposte di recupero generiche e rate limiting contro enumerazione e abusi.
- Migration additiva `mustChangePassword`, senza modifiche alle credenziali degli account esistenti.

## 1.1.1 — 2026-12-02

### Correzioni

- Il salvataggio di logo, favicon e sfondo tenant genera URL versionati, evitando contenuti obsoleti nella cache.
- La pagina di login mostra immediatamente il nuovo logo tenant senza errori dell'ottimizzatore immagini.
- Le pagine principali mostrano accanto al titolo la stessa icona della navigazione laterale.
- Il selettore tenant mantiene i nomi su una riga, senza compressioni o interruzioni parola per parola.
- L'URL di login con `?tenant=<slug>` attiva direttamente il tenant autorizzato, senza mostrare il selettore intermedio.

## 1.1.0 — 2026-12-02

### Tenant e branding

- Creazione e modifica dei tenant riservata agli amministratori root.
- Logo, logo scuro, favicon, colore primario e sfondo della pagina di login personalizzabili.
- Nome applicazione dinamico `<nome tenant> HR` in sidebar, login e metadati.
- Asset runtime disponibili immediatamente, senza riavvio del servizio.
- Selettori tenant con favicon, navigazione tastiera e fallback ePartner.

### Isolamento e integrazioni

- Eliminato il fallback mutabile al tenant selezionato da un amministratore.
- Telegram, NFC, external API e chiavi personali derivano il tenant dalle proprie credenziali.
- Il cambio tenant ricarica completamente la pagina, riallineando dati, brand e cache client.
- La scelta al login mostra solo i tenant autorizzati e non viene richiesta con una sola membership.

### Cassa integrazione

- Annullamento dei periodi con soft delete, controllo ottimistico della versione e audit `DELETE`.
- I periodi annullati non influenzano più i calcoli e restano consultabili nello storico.

### Rilasci

- Versione applicativa visibile nella sidebar accanto a Changelog.
- Ogni nuovo BUILD_ID invalida le sessioni precedenti e richiede un nuovo login.
- Le sessioni invalidate ricevono anche un'invalidazione della cache browser.

## 1.0.0 — 2026-12-01

- Migrazione da SQLite a SQL Server remoto.
- Introduzione del supporto multi-tenant e della cassa integrazione proporzionale.
- Rinnovo dell'interfaccia Executive Ledger e dei controlli di accessibilità.
