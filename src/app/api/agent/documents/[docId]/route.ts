import fs from 'node:fs/promises';
import path from 'node:path';
import { NextResponse } from 'next/server';
import { getStoredDocument } from '@/services/print-repository';

function isAgentAuthorized(request: Request): boolean {
  const configured = process.env.SMARTPRINT_AGENT_TOKEN;
  if (!configured) return true;
  return request.headers.get('x-agent-token') === configured;
}

export async function GET(
  request: Request,
  context: { params: Promise<{ docId: string }> },
) {
  if (!isAgentAuthorized(request)) {
    return NextResponse.json({ ok: false, error: 'Unauthorized agent token' }, { status: 401 });
  }

  const { docId } = await context.params;
  const doc = await getStoredDocument(docId);
  if (!doc) {
    return NextResponse.json({ ok: false, error: 'Document not found' }, { status: 404 });
  }

  const safeName = path.basename(doc.storagePath);
  const absPath = path.join(process.cwd(), '.data', 'uploads', safeName);
  try {
    const fileBytes = await fs.readFile(absPath);
    return new NextResponse(fileBytes, {
      status: 200,
      headers: {
        'Content-Type': doc.mimeType || 'application/octet-stream',
        'Content-Disposition': `attachment; filename="${doc.fileName.replace(/"/g, '')}"`,
        'Cache-Control': 'no-store',
      },
    });
  } catch {
    return NextResponse.json({ ok: false, error: 'Stored file missing on disk' }, { status: 404 });
  }
}
