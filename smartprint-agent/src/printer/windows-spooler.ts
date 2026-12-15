import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

export interface DetectedPrinter {
  id: string;
  name: string;
  connectionType: 'USB' | 'Network';
  status: 'Ready' | 'Offline' | 'Error';
  supportsColor: boolean;
  supportsDuplex: boolean;
  paperSizes: Array<'A4' | 'A3' | 'Letter'>;
}

function mapPrinterStatus(rawStatus: unknown): 'Ready' | 'Offline' | 'Error' {
  const s = String(rawStatus ?? '').toLowerCase();
  if (s.includes('offline') || s === '7') return 'Offline';
  if (s.includes('error') || s.includes('paper') || s.includes('jam')) return 'Error';
  return 'Ready';
}

function slugifyId(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'windows-printer';
}

/**
 * Queries the Windows Print Spooler via PowerShell Get-Printer (Windows 10/11).
 */
export async function detectWindowsPrinters(): Promise<DetectedPrinter[]> {
  if (process.platform !== 'win32') return [];

  try {
    const { stdout } = await execFileAsync(
      'powershell.exe',
      [
        '-NoProfile',
        '-NonInteractive',
        '-Command',
        'Get-Printer | Select-Object Name,PortName,PrinterStatus | ConvertTo-Json -Compress',
      ],
      { timeout: 8000 },
    );

    const trimmed = stdout.trim();
    if (!trimmed) return [];
    const parsed = JSON.parse(trimmed) as Array<Record<string, unknown>> | Record<string, unknown>;
    const list = Array.isArray(parsed) ? parsed : [parsed];

    return list
      .filter((p) => Boolean(p.Name))
      .map((p) => {
        const name = String(p.Name);
        const port = String(p.PortName ?? '').toUpperCase();
        const isUsb = port.startsWith('USB') || port.startsWith('DOT4');
        return {
          id: slugifyId(name),
          name,
          connectionType: isUsb ? 'USB' : 'Network',
          status: mapPrinterStatus(p.PrinterStatus),
          supportsColor: true,
          supportsDuplex: true,
          paperSizes: ['A4', 'A3', 'Letter'],
        };
      });
  } catch {
    return [];
  }
}

export interface SpoolSubmissionResult {
  submitted: boolean;
  physicalVerified: boolean;
  note: string;
}

/**
 * Submits a file to the Windows Print Spooler and verifies whether hardware/spooler
 * status confirms completion without offline/error state.
 */
export async function submitToWindowsSpooler(
  absFilePath: string,
  printerName: string,
): Promise<SpoolSubmissionResult> {
  if (process.platform !== 'win32') {
    return {
      submitted: false,
      physicalVerified: false,
      note: 'Windows Print Spooler is only available on Windows 10/11 hosts.',
    };
  }

  try {
    await execFileAsync(
      'powershell.exe',
      [
        '-NoProfile',
        '-NonInteractive',
        '-Command',
        'param($p,$f) Start-Process -FilePath $f -Verb PrintTo -ArgumentList $p -PassThru | Out-Null',
        '-args',
        printerName,
        absFilePath,
      ],
      { timeout: 15000 },
    );

    // Inspect spooler queue & printer status: only report physical completion if
    // the printer is Ready and no errored jobs remain in the queue.
    const { stdout } = await execFileAsync(
      'powershell.exe',
      [
        '-NoProfile',
        '-NonInteractive',
        '-Command',
        'param($p) $pr = Get-Printer -Name $p -ErrorAction SilentlyContinue; $jobs = @(Get-PrintJob -PrinterName $p -ErrorAction SilentlyContinue); @{ status = $pr.PrinterStatus; queued = $jobs.Count } | ConvertTo-Json -Compress',
        '-args',
        printerName,
      ],
      { timeout: 8000 },
    );

    const state = JSON.parse(stdout.trim() || '{}') as { status?: string; queued?: number };
    const mapped = mapPrinterStatus(state.status);
    if (mapped !== 'Ready') {
      return {
        submitted: true,
        physicalVerified: false,
        note: `Submitted to spooler, but printer status is ${mapped}.`,
      };
    }

    const cleared = (state.queued ?? 1) === 0;
    return {
      submitted: true,
      physicalVerified: cleared,
      note: cleared
        ? 'Spooler queue cleared while printer remained Ready.'
        : 'Job submitted to Windows Print Spooler; awaiting physical feed completion.',
    };
  } catch (err) {
    return {
      submitted: false,
      physicalVerified: false,
      note: err instanceof Error ? err.message : 'Windows Print Spooler invocation failed',
    };
  }
}
