import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import type { DetectedPrinter } from '../printer/windows-spooler.ts';

export interface AuthorizedPrintJob {
  orderId: string;
  documentId?: string;
  documentName: string;
  printerName: string;
}

export class BackendClient {
  private readonly baseUrl: string;
  private readonly token: string;

  constructor(baseUrl: string, token: string) {
    this.baseUrl = baseUrl.replace(/\/$/, '');
    this.token = token;
  }

  private headers(extra: Record<string, string> = {}): Record<string, string> {
    return {
      ...(this.token ? { 'x-agent-token': this.token } : {}),
      ...extra,
    };
  }

  async sendHeartbeat(devices: DetectedPrinter[]): Promise<void> {
    await fetch(`${this.baseUrl}/api/agent/heartbeat`, {
      method: 'POST',
      headers: this.headers({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({
        agentHost: os.hostname(),
        devices,
      }),
    });
  }

  async fetchQueuedJobs(): Promise<AuthorizedPrintJob[]> {
    const res = await fetch(`${this.baseUrl}/api/agent/jobs`, {
      headers: this.headers(),
    });
    if (!res.ok) return [];
    const data = (await res.json()) as { jobs?: AuthorizedPrintJob[] };
    return Array.isArray(data.jobs) ? data.jobs : [];
  }

  async downloadDocument(docId: string, fileName: string): Promise<string> {
    const res = await fetch(`${this.baseUrl}/api/agent/documents/${encodeURIComponent(docId)}`, {
      headers: this.headers(),
    });
    if (!res.ok) {
      throw new Error(`Failed to download document ${docId} (HTTP ${res.status})`);
    }
    const spoolDir = path.join(os.tmpdir(), 'smartprint-agent-spool');
    await fs.mkdir(spoolDir, { recursive: true });
    const safeName = path.basename(fileName).replace(/[^a-zA-Z0-9._-]/g, '_');
    const targetPath = path.join(spoolDir, `${docId}-${safeName}`);
    const buf = Buffer.from(await res.arrayBuffer());
    await fs.writeFile(targetPath, buf);
    return targetPath;
  }

  async reportJobStatus(params: {
    orderId: string;
    printStatus: 'Downloading' | 'Submitted to Spooler' | 'Completed' | 'Failed';
    physicalVerified: boolean;
    note?: string;
  }): Promise<void> {
    await fetch(`${this.baseUrl}/api/agent/jobs`, {
      method: 'PATCH',
      headers: this.headers({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(params),
    });
  }
}
