import { NextResponse } from 'next/server';
import { AgentJobUpdateSchema } from '@/lib/validations/print';
import { listQueuedAgentJobs, updateAgentJobStatus } from '@/services/print-repository';

function isAgentAuthorized(request: Request): boolean {
  const configured = process.env.SMARTPRINT_AGENT_TOKEN;
  if (!configured) return true;
  return request.headers.get('x-agent-token') === configured;
}

export async function GET(request: Request) {
  if (!isAgentAuthorized(request)) {
    return NextResponse.json({ ok: false, error: 'Unauthorized agent token' }, { status: 401 });
  }

  const jobs = await listQueuedAgentJobs();
  return NextResponse.json({ ok: true, jobs }, { headers: { 'Cache-Control': 'no-store' } });
}

export async function PATCH(request: Request) {
  if (!isAgentAuthorized(request)) {
    return NextResponse.json({ ok: false, error: 'Unauthorized agent token' }, { status: 401 });
  }

  try {
    const body = await request.json();
    const parsed = AgentJobUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: parsed.error.issues[0]?.message || 'Invalid agent update' },
        { status: 400 },
      );
    }

    const updated = await updateAgentJobStatus(parsed.data);
    if (!updated) {
      return NextResponse.json(
        { ok: false, error: 'Authorized paid print job not found' },
        { status: 404 },
      );
    }

    return NextResponse.json({ ok: true, job: updated });
  } catch {
    return NextResponse.json({ ok: false, error: 'Failed to update job status' }, { status: 500 });
  }
}
