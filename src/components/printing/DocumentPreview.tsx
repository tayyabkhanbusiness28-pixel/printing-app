'use client';

import { Eye, FileText } from 'lucide-react';
import type { PrintSettingsState, UploadedDocumentItem } from '@/types/smartprint';

export function DocumentPreview({
  document,
  settings,
}: {
  document: UploadedDocumentItem | null;
  settings: PrintSettingsState;
}) {
  const isGrayscale = settings.colorMode === 'bw';
  const isLandscape = settings.orientation === 'landscape';

  return (
    <div className="rounded-2xl border border-border bg-card p-6 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Eye className="h-4 w-4 text-primary" />
          <h2 className="text-lg font-bold text-text">Document Preview</h2>
        </div>
        <div className="flex flex-wrap gap-1.5 text-[11px] font-semibold">
          <span className="rounded-full border border-border bg-canvas px-2.5 py-0.5 text-text">
            {settings.paperSize}
          </span>
          <span className="rounded-full border border-border bg-canvas px-2.5 py-0.5 text-text capitalize">
            {settings.orientation}
          </span>
          <span className="rounded-full border border-border bg-canvas px-2.5 py-0.5 text-primary">
            {settings.colorMode === 'color' ? 'Full Color' : 'Black & White'}
          </span>
        </div>
      </div>

      <div className="mt-4 flex min-h-[260px] items-center justify-center rounded-xl border border-border bg-canvas/70 p-4">
        {!document ? (
          <div className="text-center">
            <FileText className="mx-auto h-10 w-10 text-muted/60" />
            <p className="mt-2 text-sm font-semibold text-text">No document selected</p>
            <p className="mt-1 text-xs text-muted">
              Upload a PDF, DOCX, JPG, JPEG, or PNG file to preview print layout.
            </p>
          </div>
        ) : (
          <div
            className={`overflow-hidden rounded-lg border border-border bg-white shadow-md transition-all ${
              isLandscape ? 'aspect-[4/3] w-full max-w-[420px]' : 'aspect-[3/4] w-full max-w-[270px]'
            } ${isGrayscale ? 'grayscale' : ''}`}
          >
            {(document.ext === 'JPG' || document.ext === 'JPEG' || document.ext === 'PNG') &&
            document.previewUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={document.previewUrl}
                alt={document.name}
                className="h-full w-full object-contain bg-white p-2"
              />
            ) : document.ext === 'PDF' && document.previewUrl ? (
              <iframe
                src={document.previewUrl}
                title={document.name}
                className="h-full w-full border-0"
              />
            ) : (
              <div className="flex h-full flex-col items-center justify-center p-6 text-center">
                <FileText className="h-12 w-12 text-primary" />
                <p className="mt-3 max-w-full truncate text-sm font-bold text-text">
                  {document.name}
                </p>
                <p className="mt-1 text-xs text-muted">
                  {document.ext} Document • {document.pages} page(s)
                </p>
                <p className="mt-3 rounded-lg bg-canvas px-3 py-1.5 text-[11px] text-muted">
                  DOCX rendering executes securely on the server in Phase 3.
                </p>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
