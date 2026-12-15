import { NextResponse } from 'next/server';
import { AgentHeartbeatSchema } from '@/lib/validations/print';
import { upsertAgentHeartbeat } from '@/services/print-repository';

function isAgentAuthorized(request: Request): boolean {
  const configured = process.env.SMARTPRINT_AGENT_TOKEN;
  if (!configured) return true; // Local dev mode when no token configured
  return request.headers.get('x-agent-token') === configured;
}

export async function POST(request: Request) {
  if (!isAgentAuthorized(request)) {
    return NextResponse.json({ ok: false, error: 'Unauthorized agent token' }, { status: 401 });
  }

  try {
    const body = await request.json();
    const parsed = AgentHeartbeatSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: parsed.error.issues[0]?.message || 'Invalid heartbeat payload' },
        { status: 400 },
      );
    }

    await upsertAgentHeartbeat(parsed.data.agentHost, parsed.data.devices);
    return NextResponse.json({ ok: true, count: parsed.data.devices.length });
  } catch {
    return NextResponse.json({ ok: false, error: 'Failed to process agent heartbeat' }, { status: 500 });
  }
}
