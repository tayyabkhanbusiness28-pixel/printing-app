import { detectWindowsPrinters, submitToWindowsSpooler } from './printer/windows-spooler.ts';
import { BackendClient } from './services/backend-client.ts';

const SERVER_URL = process.env.SMARTPRINT_SERVER_URL || 'http://127.0.0.1:3000';
const AGENT_TOKEN = process.env.SMARTPRINT_AGENT_TOKEN || '';
const POLL_MS = Number(process.env.POLL_INTERVAL_MS || 10000);

const client = new BackendClient(SERVER_URL, AGENT_TOKEN);
let running = true;

async function tick(): Promise<void> {
  const printers = await detectWindowsPrinters();
  await client.sendHeartbeat(printers);

  const jobs = await client.fetchQueuedJobs();
  for (const job of jobs) {
    if (!job.documentId) continue;

    try {
      await client.reportJobStatus({
        orderId: job.orderId,
        printStatus: 'Downloading',
        physicalVerified: false,
      });

      const localPath = await client.downloadDocument(job.documentId, job.documentName);
      const targetPrinter =
        printers.find((p) => p.id === job.printerName || p.name === job.printerName)?.name ||
        printers.find((p) => p.status === 'Ready')?.name ||
        job.printerName;

      const spool = await submitToWindowsSpooler(localPath, targetPrinter);
      if (!spool.submitted) {
        await client.reportJobStatus({
          orderId: job.orderId,
          printStatus: 'Failed',
          physicalVerified: false,
          note: spool.note,
        });
        continue;
      }

      await client.reportJobStatus({
        orderId: job.orderId,
        printStatus: spool.physicalVerified ? 'Completed' : 'Submitted to Spooler',
        physicalVerified: spool.physicalVerified,
        note: spool.note,
      });
    } catch (err) {
      await client.reportJobStatus({
        orderId: job.orderId,
        printStatus: 'Failed',
        physicalVerified: false,
        note: err instanceof Error ? err.message : 'Agent error',
      });
    }
  }
}

async function main(): Promise<void> {
  console.info(`[SmartPrint Agent] Polling ${SERVER_URL} every ${POLL_MS}ms`);
  while (running) {
    try {
      await tick();
    } catch (err) {
      console.warn('[SmartPrint Agent] Tick error:', err instanceof Error ? err.message : err);
    }
    await new Promise((r) => setTimeout(r, POLL_MS));
  }
}

process.on('SIGINT', () => {
  running = false;
});
process.on('SIGTERM', () => {
  running = false;
});

void main();
