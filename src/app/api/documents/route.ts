import fs from 'node:fs/promises';
import path from 'node:path';
import { NextResponse } from 'next/server';
import { ALLOWED_EXTENSIONS, UploadFileSchema } from '@/lib/validations/print';
import { saveUploadedDocument } from '@/services/print-repository';
import type { AllowedDocExt } from '@/types/smartprint';

async function countFilePages(buffer: Buffer, ext: AllowedDocExt): Promise<number> {
  if (ext === 'JPG' || ext === 'JPEG' || ext === 'PNG') return 1;
  if (ext === 'PDF') {
    const sample = buffer.subarray(0, 512 * 1024).toString('latin1');
    const matches = sample.match(/\/Type\s*\/Page\b/g);
    if (matches && matches.length > 0) return matches.length;
  }
  return Math.max(1, Math.min(40, Math.round(buffer.byteLength / 45000) || 1));
}

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const file = formData.get('file');
    if (!(file instanceof File)) {
      return NextResponse.json({ ok: false, error: 'Missing file in form data' }, { status: 400 });
    }

    const rawExt = (file.name.split('.').pop() || '').toUpperCase();
    const validated = UploadFileSchema.safeParse({
      name: file.name,
      sizeBytes: file.size,
      ext: rawExt,
    });
    if (!validated.success) {
      return NextResponse.json(
        { ok: false, error: validated.error.issues[0]?.message || 'Invalid file upload' },
        { status: 400 },
      );
    }

    const ext = validated.data.ext;
    if (!ALLOWED_EXTENSIONS.includes(ext)) {
      return NextResponse.json({ ok: false, error: 'Unsupported file type' }, { status: 400 });
    }

    const docId = `DOC-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const safeFileName = `${docId}.${ext.toLowerCase()}`;
    const uploadsDir = path.join(process.cwd(), '.data', 'uploads');
    await fs.mkdir(uploadsDir, { recursive: true });
    const absPath = path.join(uploadsDir, safeFileName);

    const bytes = Buffer.from(await file.arrayBuffer());
    await fs.writeFile(absPath, bytes);
    const pages = await countFilePages(bytes, ext);

    await saveUploadedDocument({
      docId,
      fileName: file.name,
      ext,
      mimeType: file.type || 'application/octet-stream',
      sizeBytes: file.size,
      pages,
      storagePath: safeFileName,
      createdAt: new Date().toISOString(),
    });

    return NextResponse.json(
      {
        ok: true,
        docId,
        fileName: file.name,
        ext,
        sizeBytes: file.size,
        pages,
      },
      { status: 201 },
    );
  } catch {
    return NextResponse.json({ ok: false, error: 'Failed to store uploaded document' }, { status: 500 });
  }
}
