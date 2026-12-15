'use client';

import { CheckCircle2, FileImage, FileText, Trash2, UploadCloud } from 'lucide-react';
import React, { useRef, useState } from 'react';
import { useWorkspace } from '@/lib/store/workspace-store';
import { ALLOWED_EXTENSIONS, UploadFileSchema } from '@/lib/validations/print';
import type { UploadedDocumentItem } from '@/types/smartprint';

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function FileUpload({
  files,
  selectedId,
  onSelect,
  onFilesChange,
}: {
  files: UploadedDocumentItem[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  onFilesChange: React.Dispatch<React.SetStateAction<UploadedDocumentItem[]>>;
}) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const { pushToast } = useWorkspace();

  async function handleFileList(list: FileList | null) {
    if (!list || list.length === 0) return;

    for (const file of Array.from(list)) {
      const rawExt = (file.name.split('.').pop() || '').toUpperCase();
      const validation = UploadFileSchema.safeParse({
        name: file.name,
        sizeBytes: file.size,
        ext: rawExt,
      });

      if (!validation.success) {
        pushToast({
          variant: 'error',
          title: `Rejected: ${file.name}`,
          description: validation.error.issues[0]?.message || 'Invalid file',
        });
        continue;
      }

      const ext = validation.data.ext;
      const tempId = `doc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const previewUrl = URL.createObjectURL(file);

      const staged: UploadedDocumentItem = {
        id: tempId,
        name: file.name,
        ext,
        sizeBytes: file.size,
        pages: 1,
        progress: 35,
        previewUrl,
        mimeType: file.type || 'application/octet-stream',
      };

      onFilesChange((prev) => [...prev, staged]);
      onSelect(tempId);

      // Upload real file bytes to Next.js Route Handler (/api/documents)
      try {
        const formData = new FormData();
        formData.append('file', file);
        const res = await fetch('/api/documents', { method: 'POST', body: formData });
        const data = await res.json();
        if (!res.ok || !data.ok) {
          throw new Error(data.error || 'Server upload rejected');
        }
        onFilesChange((prev) =>
          prev.map((d) =>
            d.id === tempId
              ? { ...d, serverDocId: data.docId, pages: data.pages || 1, progress: 100 }
              : d,
          ),
        );
      } catch (err) {
        onFilesChange((prev) => prev.filter((d) => d.id !== tempId));
        URL.revokeObjectURL(previewUrl);
        pushToast({
          variant: 'error',
          title: `Upload failed: ${file.name}`,
          description: err instanceof Error ? err.message : 'Unable to upload document',
        });
      }
    }

    if (inputRef.current) inputRef.current.value = '';
  }

  function removeFile(doc: UploadedDocumentItem) {
    if (doc.previewUrl) URL.revokeObjectURL(doc.previewUrl);
    onFilesChange((prev) => {
      const next = prev.filter((f) => f.id !== doc.id);
      if (selectedId === doc.id) {
        onSelect(next[0]?.id || '');
      }
      return next;
    });
  }

  return (
    <div className="space-y-4 rounded-2xl border border-border bg-card p-6 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-bold text-text">Upload Documents</h2>
          <p className="text-xs text-muted">
            Supported: {ALLOWED_EXTENSIONS.join(', ')} (max 25 MB per file)
          </p>
        </div>
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className="rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-secondary"
        >
          Browse Files
        </button>
      </div>

      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          void handleFileList(e.dataTransfer.files);
        }}
        onClick={() => inputRef.current?.click()}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') inputRef.current?.click();
        }}
        className={`flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed p-8 text-center transition-colors ${
          dragging
            ? 'border-primary bg-primary/5'
            : 'border-border bg-canvas/60 hover:border-primary/50 hover:bg-canvas'
        }`}
      >
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
          <UploadCloud className="h-6 w-6" />
        </div>
        <p className="mt-3 text-sm font-semibold text-text">
          Drag &amp; drop files here, or click to browse
        </p>
        <p className="mt-1 text-xs text-muted">
          PDF, DOC, DOCX, JPG, JPEG, PNG • Stored securely on server for Windows Print Agent
        </p>
        <input
          ref={inputRef}
          type="file"
          multiple
          accept=".pdf,.doc,.docx,.jpg,.jpeg,.png"
          onChange={(e) => void handleFileList(e.target.files)}
          className="hidden"
        />
      </div>

      {files.length > 0 && (
        <div className="space-y-2.5">
          {files.map((doc) => {
            const isSelected = doc.id === selectedId;
            const isImg = doc.ext === 'JPG' || doc.ext === 'JPEG' || doc.ext === 'PNG';
            return (
              <div
                key={doc.id}
                onClick={() => onSelect(doc.id)}
                className={`cursor-pointer rounded-xl border p-3.5 transition-colors ${
                  isSelected
                    ? 'border-primary bg-primary/5'
                    : 'border-border bg-canvas/40 hover:border-primary/40'
                }`}
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-border bg-card text-primary">
                      {isImg ? <FileImage className="h-4 w-4" /> : <FileText className="h-4 w-4" />}
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-text">{doc.name}</p>
                      <p className="text-xs text-muted">
                        {doc.ext} • {formatBytes(doc.sizeBytes)} • {doc.pages} page(s)
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <label
                      className="flex items-center gap-1 text-xs text-muted"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <span>Pages:</span>
                      <input
                        type="number"
                        min={1}
                        max={2000}
                        value={doc.pages}
                        onChange={(e) => {
                          const val = Math.max(1, Number(e.target.value) || 1);
                          onFilesChange((prev) =>
                            prev.map((d) => (d.id === doc.id ? { ...d, pages: val } : d)),
                          );
                        }}
                        className="w-14 rounded-lg border border-border bg-card px-2 py-1 text-xs font-semibold text-text"
                      />
                    </label>
                    {doc.progress === 100 && (
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-success" aria-label="Uploaded" />
                    )}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        removeFile(doc);
                      }}
                      aria-label={`Remove ${doc.name}`}
                      className="rounded-lg p-1.5 text-muted hover:bg-danger/10 hover:text-danger"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {doc.progress < 100 && (
                  <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-border">
                    <div
                      className="h-full bg-primary transition-all duration-200"
                      style={{ width: `${doc.progress}%` }}
                    />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
