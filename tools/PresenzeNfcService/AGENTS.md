# PresenzeNfcService

Servizio Windows C# per lettori NFC PC/SC. La classificazione delle timbrature e le altre regole di business restano sul backend Next.js.

## Vincoli

- Target: .NET Framework 4.8, Release x86, senza dipendenze NuGet.
- Non introdurre un nuovo runtime o pacchetti senza necessità esplicita.
- Il client legge l'UID e chiama `POST /api/kiosk/punch` con Bearer API key.
- Badge supportati: Mifare Classic 1K o equivalenti con UID stabile. CIE, CNS recenti, carte bancarie e smartphone possono esporre UID casuali.
- Il client è stateless e non conserva timbrature offline; cambiare questo comportamento richiede una progettazione esplicita.
- Non leggere o copiare `config.ini`: usare `config.template.ini`.

## Build

Da una macchina con Visual Studio 2022 o Build Tools:

```cmd
msbuild PresenzeNfcService.sln /p:Configuration=Release /p:Platform=x86
```

Dopo modifiche eseguire una build Release e i controlli possibili senza hardware. La validazione completa richiede il lettore e la checklist in `TESTING.md`: probe, UID sconosciuto, associazione, ENTRY, debounce, pause, audio, riconnessione e persistenza del servizio.

Installazione, rimozione, avvio del servizio Windows, modifiche al registro e configurazione del PC kiosk richiedono autorizzazione esplicita e accesso amministrativo. Non eseguirli dal normale flusso di sviluppo.
