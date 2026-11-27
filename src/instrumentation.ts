/**
 * Inizializza i worker condivisi all'avvio del server Node, in dev e standalone.
 * Il guard sul runtime evita di caricare nel runtime Edge moduli che richiedono Node.
 */

export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;

  // Mail ingest poller (Graph API)
  const { ensureMailPollerStarted } = await import("./lib/mail-ingest");
  ensureMailPollerStarted();

  // WebSocket notification server (porta dedicata, bypassa IIS/ARR
  // che bufferizza SSE). Il client si connette direttamente a questa
  // porta senza passare dal reverse proxy.
  const { startWsNotificationServer } = await import("./lib/ws-notifications");
  startWsNotificationServer();

  // Monthly presenze report worker (hourly check)
  const { ensureMonthlyReportWorkerStarted } = await import("./lib/monthly-report-worker");
  ensureMonthlyReportWorkerStarted();
}
