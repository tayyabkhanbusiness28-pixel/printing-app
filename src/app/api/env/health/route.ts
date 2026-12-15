import fs from 'node:fs/promises';
import path from 'node:path';
import { NextResponse } from 'next/server';
import { emitConsoleMetadata, getTelemetrySnapshot } from '@/lib/env/telemetry-connector';

async function readJsonFile<T>(absPath: string, fallback: T): Promise<T> {
  try {
    const raw = await fs.readFile(absPath, 'utf8');
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export async function GET() {
  const registryPath = path.join(process.cwd(), '.ai-env', 'connectors', 'registry.json');
  const headPath = path.join(process.cwd(), '.ai-env', 'ledger', 'HEAD.json');
  const themePath = path.join(process.cwd(), 'src', 'styles', 'theme.tokens.json');

  const [registry, head, theme] = await Promise.all([
    readJsonFile(registryPath, { connectors: [] as Array<Record<string, unknown>> }),
    readJsonFile(headPath, { maxEntries: 15, archivedCount: 0, entries: [] as Array<unknown> }),
    readJsonFile(themePath, { name: 'SmartPrint Pro Windows Desktop', colors: {} as Record<string, string> }),
  ]);

  const packet = emitConsoleMetadata('api-health', 'self-test-probe', {
    connectorsCount: registry.connectors?.length || 0,
    ledgerEntries: head.entries?.length || 0,
    theme: theme.name,
  });

  return NextResponse.json(
    {
      ok: true,
      status: 'healthy',
      env: 'mini-llm-lazy-load-v1',
      theme: {
        name: theme.name,
        colors: theme.colors,
      },
      connectors: (registry.connectors || []).map((c) => ({
        id: c.id,
        kind: c.kind,
        fallbacks: c.fallbacks,
        status: c.status,
        description: c.description,
      })),
      ledger: {
        maxEntries: head.maxEntries || 15,
        archivedCount: head.archivedCount || 0,
        entries: head.entries || [],
      },
      telemetry: {
        latestPacket: packet,
        snapshot: getTelemetrySnapshot(),
      },
    },
    {
      status: 200,
      headers: {
        'Cache-Control': 'no-store',
      },
    },
  );
}
