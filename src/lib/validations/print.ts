import { z } from 'zod';

export const ALLOWED_EXTENSIONS = ['PDF', 'DOC', 'DOCX', 'JPG', 'JPEG', 'PNG'] as const;
export const MAX_FILE_SIZE_BYTES = 25 * 1024 * 1024; // 25 MB

export const UploadFileSchema = z.object({
  name: z.string().min(1, 'File name is required').max(180),
  sizeBytes: z
    .number()
    .int()
    .positive('File cannot be empty')
    .max(MAX_FILE_SIZE_BYTES, 'File exceeds 25 MB limit'),
  ext: z.enum(ALLOWED_EXTENSIONS, {
    message: 'Supported formats: PDF, DOC, DOCX, JPG, JPEG, PNG',
  }),
});

export const PrintSettingsSchema = z.object({
  colorMode: z.enum(['bw', 'color']),
  paperSize: z.enum(['A4', 'A3', 'Letter']),
  orientation: z.enum(['portrait', 'landscape']),
  duplex: z.enum(['single', 'double']),
  copies: z.number().int().min(1, 'Minimum 1 copy').max(500, 'Maximum 500 copies'),
  pageRange: z
    .string()
    .trim()
    .min(1, 'Specify "All" or a page range like 1-5')
    .max(60)
    .regex(/^(all|\d+(-\d+)?(,\s*\d+(-\d+)?)*)$/i, 'Use "All" or ranges like 1-3, 5'),
  printerId: z.string().min(1, 'Select a printer'),
});

export const PricingQuoteRequestSchema = PrintSettingsSchema.extend({
  totalPages: z.number().int().min(1, 'At least 1 page required').max(5000),
});

export const CreatePrintJobSchema = PrintSettingsSchema.extend({
  documentId: z.string().min(1),
  documentName: z.string().min(1).max(180),
  documentType: z.enum(ALLOWED_EXTENSIONS),
  pages: z.number().int().min(1).max(5000),
});

export const VerifyPaymentSchema = z.object({
  orderId: z.string().min(3),
  provider: z.string().min(2).max(80),
  gatewayToken: z.string().min(4).max(160),
});

export const AgentHeartbeatSchema = z.object({
  agentHost: z.string().min(1).max(100),
  devices: z.array(
    z.object({
      id: z.string().min(1),
      name: z.string().min(1),
      connectionType: z.enum(['USB', 'Network']),
      status: z.enum(['Ready', 'Offline', 'Error']),
      supportsColor: z.boolean().default(true),
      supportsDuplex: z.boolean().default(true),
      paperSizes: z.array(z.enum(['A4', 'A3', 'Letter'])).default(['A4', 'Letter']),
    }),
  ),
});

export const AgentJobUpdateSchema = z.object({
  orderId: z.string().min(3),
  printStatus: z.enum(['Downloading', 'Submitted to Spooler', 'Completed', 'Failed']),
  physicalVerified: z.boolean().default(false),
  note: z.string().max(300).optional(),
});

export const UserSettingsFormSchema = z.object({
  fullName: z.string().trim().min(2, 'Name must be at least 2 characters').max(80),
  email: z.string().trim().email('Enter a valid email address'),
  defaultColorMode: z.enum(['bw', 'color']),
  defaultPaperSize: z.enum(['A4', 'A3', 'Letter']),
  defaultDuplex: z.enum(['single', 'double']),
  notifyOnSpoolerError: z.boolean(),
});

export function parsePageRangeCount(pageRange: string, totalDocPages: number): number {
  const clean = pageRange.trim().toLowerCase();
  if (!clean || clean === 'all') return totalDocPages;

  const selected = new Set<number>();
  for (const part of clean.split(',')) {
    const token = part.trim();
    if (!token) continue;
    if (token.includes('-')) {
      const [aRaw, bRaw] = token.split('-');
      const a = Math.max(1, Number(aRaw));
      const b = Math.min(totalDocPages, Number(bRaw));
      if (!Number.isNaN(a) && !Number.isNaN(b) && a <= b) {
        for (let p = a; p <= b; p += 1) selected.add(p);
      }
    } else {
      const p = Number(token);
      if (!Number.isNaN(p) && p >= 1 && p <= totalDocPages) {
        selected.add(p);
      }
    }
  }
  return selected.size > 0 ? selected.size : totalDocPages;
}
