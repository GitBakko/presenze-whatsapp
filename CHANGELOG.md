# Changelog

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
