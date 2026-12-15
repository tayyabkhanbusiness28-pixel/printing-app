import fs from 'node:fs/promises';
import { exists, resolveRoot } from '../engine/fs-utils.mjs';

export async function probe(ctx = {}) {
  const baseUrl = ctx.baseUrl || 'http://127.0.0.1:3000';
  const warnings = [];
  let mode = 'live-http';
  let httpPayload = null;

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 1200);
    const res = await fetch(`${baseUrl}/api/env/health`, { signal: controller.signal });
    clearTimeout(timer);
    if (res.ok) {
      httpPayload = await res.json();
    } else {
      warnings.push(`Health endpoint returned HTTP ${res.status}`);
    }
  } catch {
    mode = 'offline-contract';
  }

  // Verify console telemetry module & API route contract exist (.ts or .js)
  const telemetryTs = resolveRoot('src', 'lib', 'env', 'telemetry-connector.ts');
  const telemetryJs = resolveRoot('src', 'lib', 'env', 'telemetry-connector.js');
  const telemetryPath = (await exists(telemetryTs)) ? telemetryTs : telemetryJs;
  const healthRoutePath = (await exists(resolveRoot('src', 'app', 'api', 'env', 'health', 'route.ts')))
    ? resolveRoot('src', 'app', 'api', 'env', 'health', 'route.ts')
    : resolveRoot('src', 'app', 'api', 'env', 'health', 'route.js');
  const hasTelemetry = await exists(telemetryPath);
  const hasHealthRoute = await exists(healthRoutePath);

  if (!hasTelemetry) warnings.push('Missing src/lib/env/telemetry-connector.js');
  if (!hasHealthRoute) warnings.push('Missing src/app/api/env/health/route.js');

  let exportsEmitMeta = false;
  if (hasTelemetry) {
    const src = await fs.readFile(telemetryPath, 'utf8');
    exportsEmitMeta = src.includes('emitConsoleMetadata') && src.includes('[ENV:META]');
    if (!exportsEmitMeta) warnings.push('telemetry-connector.js missing emitConsoleMetadata / [ENV:META] tag');
  }

  // Emit structured console metadata tag for terminal/log collectors
  const metaPacket = {
    tag: '[ENV:META]',
    connector: 'console-probe',
    mode,
    contractOk: hasTelemetry && hasHealthRoute && exportsEmitMeta,
    liveStatus: httpPayload?.status || 'server-offline',
  };
  if (ctx.emitConsole) {
    console.info(JSON.stringify(metaPacket));
  }

  const ok = hasTelemetry && hasHealthRoute && exportsEmitMeta && (mode === 'live-http' ? Boolean(httpPayload?.ok) : !ctx.strictLive);

  return {
    ok,
    fallbackRequired: !ok && Boolean(ctx.strictLive),
    channel: 'console',
    connector: 'console-probe',
    metrics: metaPacket,
    warnings,
    data: httpPayload,
  };
}
