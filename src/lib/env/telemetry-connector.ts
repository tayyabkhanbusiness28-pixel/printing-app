const MAX_RING_SIZE = 25;
const REDACT_KEYS = /token|secret|password|apikey|api_key|private|auth/i;

export interface ConsoleMetaPacket {
  tag: '[ENV:META]';
  ts: string;
  channel: string;
  event: string;
  meta: Record<string, unknown>;
}

const ringBuffer: ConsoleMetaPacket[] = [];

function redactValue(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.slice(0, 10).map(redactValue);
  }
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      out[k] = REDACT_KEYS.test(k) ? '[REDACTED]' : redactValue(v);
    }
    return out;
  }
  return value;
}

export function emitConsoleMetadata(
  channel: string,
  event: string,
  meta: Record<string, unknown> = {},
): ConsoleMetaPacket {
  const packet: ConsoleMetaPacket = {
    tag: '[ENV:META]',
    ts: new Date().toISOString(),
    channel: String(channel || 'runtime'),
    event: String(event || 'probe'),
    meta: redactValue(meta) as Record<string, unknown>,
  };

  ringBuffer.unshift(packet);
  if (ringBuffer.length > MAX_RING_SIZE) {
    ringBuffer.length = MAX_RING_SIZE;
  }

  console.info(JSON.stringify(packet));
  return packet;
}

export function getTelemetrySnapshot() {
  return {
    capacity: MAX_RING_SIZE,
    count: ringBuffer.length,
    events: ringBuffer.slice(0, 10),
  };
}
