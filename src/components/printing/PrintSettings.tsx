'use client';

import { SlidersHorizontal } from 'lucide-react';
import type {
  ColorMode,
  DuplexMode,
  Orientation,
  PaperSize,
  PrintSettingsState,
  PrinterDevice,
} from '@/types/smartprint';

export function PrintSettings({
  settings,
  onChange,
  printers,
}: {
  settings: PrintSettingsState;
  onChange: (next: PrintSettingsState) => void;
  printers: PrinterDevice[];
}) {
  function patch<K extends keyof PrintSettingsState>(key: K, value: PrintSettingsState[K]) {
    onChange({ ...settings, [key]: value });
  }

  return (
    <div className="space-y-5 rounded-2xl border border-border bg-card p-6 shadow-xs">
      <div className="flex items-center gap-2">
        <SlidersHorizontal className="h-4 w-4 text-primary" />
        <h2 className="text-lg font-bold text-text">Print Settings</h2>
      </div>

      {/* Color Mode */}
      <div className="space-y-1.5">
        <label className="text-xs font-semibold text-muted uppercase">Color Mode</label>
        <div className="grid grid-cols-2 gap-2">
          {([
            { id: 'bw', label: 'Black & White' },
            { id: 'color', label: 'Color' },
          ] as Array<{ id: ColorMode; label: string }>).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => patch('colorMode', opt.id)}
              className={`rounded-xl border px-3 py-2 text-xs font-semibold transition-colors ${
                settings.colorMode === opt.id
                  ? 'border-primary bg-primary text-white'
                  : 'border-border bg-canvas text-text hover:border-primary/40'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Paper Size & Orientation */}
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <label htmlFor="paper-size" className="text-xs font-semibold text-muted uppercase">
            Paper Size
          </label>
          <select
            id="paper-size"
            value={settings.paperSize}
            onChange={(e) => patch('paperSize', e.target.value as PaperSize)}
            className="w-full rounded-xl border border-border bg-canvas px-3 py-2 text-sm font-medium text-text focus:border-primary focus:outline-none"
          >
            <option value="A4">A4 (210 x 297 mm)</option>
            <option value="A3">A3 (297 x 420 mm)</option>
            <option value="Letter">Letter (8.5 x 11 in)</option>
          </select>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="orientation" className="text-xs font-semibold text-muted uppercase">
            Orientation
          </label>
          <select
            id="orientation"
            value={settings.orientation}
            onChange={(e) => patch('orientation', e.target.value as Orientation)}
            className="w-full rounded-xl border border-border bg-canvas px-3 py-2 text-sm font-medium text-text focus:border-primary focus:outline-none"
          >
            <option value="portrait">Portrait</option>
            <option value="landscape">Landscape</option>
          </select>
        </div>
      </div>

      {/* Duplex & Copies */}
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-muted uppercase">Sides</label>
          <div className="grid grid-cols-2 gap-2">
            {([
              { id: 'single', label: 'Single-sided' },
              { id: 'double', label: 'Double-sided' },
            ] as Array<{ id: DuplexMode; label: string }>).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => patch('duplex', opt.id)}
                className={`rounded-xl border px-2.5 py-2 text-xs font-semibold transition-colors ${
                  settings.duplex === opt.id
                    ? 'border-primary bg-primary text-white'
                    : 'border-border bg-canvas text-text hover:border-primary/40'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="copies" className="text-xs font-semibold text-muted uppercase">
            Copies
          </label>
          <input
            id="copies"
            type="number"
            min={1}
            max={500}
            value={settings.copies}
            onChange={(e) => patch('copies', Math.max(1, Math.min(500, Number(e.target.value) || 1)))}
            className="w-full rounded-xl border border-border bg-canvas px-3 py-2 text-sm font-semibold text-text focus:border-primary focus:outline-none"
          />
        </div>
      </div>

      {/* Page Range & Printer Selection */}
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <label htmlFor="page-range" className="text-xs font-semibold text-muted uppercase">
            Page Range
          </label>
          <input
            id="page-range"
            type="text"
            value={settings.pageRange}
            onChange={(e) => patch('pageRange', e.target.value)}
            placeholder="All or 1-3, 5"
            className="w-full rounded-xl border border-border bg-canvas px-3 py-2 text-sm text-text focus:border-primary focus:outline-none"
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="printer-select" className="text-xs font-semibold text-muted uppercase">
            Printer Selection
          </label>
          <select
            id="printer-select"
            value={settings.printerId}
            onChange={(e) => patch('printerId', e.target.value)}
            className="w-full rounded-xl border border-border bg-canvas px-3 py-2 text-sm text-text focus:border-primary focus:outline-none"
          >
            {printers.length > 0 ? (
              printers.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.connectionType} — {p.status})
                </option>
              ))
            ) : (
              <option value="usb-spooler-pending">
                USB Printer Queue (Awaiting Phase 5 Agent)
              </option>
            )}
          </select>
        </div>
      </div>
    </div>
  );
}
