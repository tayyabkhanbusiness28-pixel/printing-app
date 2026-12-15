import fs from 'node:fs/promises';
import path from 'node:path';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import { calculateServerQuote } from '@/lib/pricing/calculator';
import {
  getInvoiceByIdOrNumber,
  saveInvoice,
  type InvoiceRecord,
} from '@/services/whatsapp-repository';
import type { ColorMode, DuplexMode, PaperSize } from '@/types/smartprint';

const INVOICES_DIR = path.join(process.cwd(), '.data', 'invoices');

export interface GenerateInvoiceInput {
  orderId: string;
  paymentId: string;
  paymentTransactionId: string;
  paymentMethod: string;
  paymentStatus: 'Pending' | 'Paid' | 'Failed' | 'Refunded';
  customerId: string;
  customerName: string;
  customerPhone: string;
  documentName: string;
  totalPages: number;
  copies: number;
  paperSize: PaperSize;
  colorMode: ColorMode;
  duplex: DuplexMode;
  taxRatePercent?: number;
}

function generateInvoiceNumber(): string {
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `INV-${datePart}-${rand}`;
}

export function getInvoicePdfFilename(invoiceNumber: string): string {
  const safe = invoiceNumber.replace(/[^a-zA-Z0-9_-]/g, '');
  return `SmartPrint-Pro-Invoice-${safe}.pdf`;
}

export async function renderInvoicePdfBytes(invoice: InvoiceRecord): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  const page = pdfDoc.addPage([595.28, 841.89]); // A4
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const bold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  const navy = rgb(17 / 255, 27 / 255, 48 / 255); // #111B30
  const blue = rgb(8 / 255, 102 / 255, 245 / 255); // #0866F5
  const text = rgb(16 / 255, 26 / 255, 54 / 255); // #101A36
  const muted = rgb(102 / 255, 116 / 255, 147 / 255); // #667493
  const green = rgb(22 / 255, 163 / 255, 74 / 255); // #16A34A
  const border = rgb(220 / 255, 228 / 255, 245 / 255); // #DCE4F5
  const softBg = rgb(245 / 255, 247 / 255, 255 / 255); // #F5F7FF

  // Header Banner
  page.drawRectangle({ x: 0, y: 730, width: 595.28, height: 112, color: navy });
  page.drawRectangle({ x: 40, y: 766, width: 34, height: 34, color: blue });
  page.drawText('SP', { x: 48, y: 778, size: 13, font: bold, color: rgb(1, 1, 1) });

  page.drawText('SMARTPRINT PRO', { x: 86, y: 786, size: 18, font: bold, color: rgb(1, 1, 1) });
  page.drawText('Print Smart. Work Better.', { x: 86, y: 768, size: 10, font, color: rgb(0.8, 0.87, 1) });

  page.drawText('TAX INVOICE / RECEIPT', { x: 400, y: 788, size: 13, font: bold, color: rgb(1, 1, 1) });
  page.drawText(`Invoice No: ${invoice.invoiceNumber}`, { x: 400, y: 770, size: 9.5, font, color: rgb(0.85, 0.9, 1) });
  page.drawText(`Date: ${new Date(invoice.createdAt).toLocaleDateString('en-PK')}`, {
    x: 400,
    y: 755,
    size: 9.5,
    font,
    color: rgb(0.85, 0.9, 1),
  });

  // Business & Customer Info Card
  page.drawRectangle({ x: 40, y: 615, width: 515, height: 95, color: softBg, borderColor: border, borderWidth: 1 });
  page.drawText('BILLED TO', { x: 56, y: 690, size: 9, font: bold, color: muted });
  page.drawText(invoice.customerName, { x: 56, y: 673, size: 12, font: bold, color: text });
  page.drawText(`WhatsApp: ${invoice.customerPhone || 'Not provided'}`, { x: 56, y: 656, size: 9.5, font, color: muted });
  page.drawText(`Order ID: ${invoice.orderId}`, { x: 56, y: 639, size: 9.5, font, color: text });

  page.drawText('ISSUED BY', { x: 330, y: 690, size: 9, font: bold, color: muted });
  page.drawText('SmartPrint Pro Printing Services', { x: 330, y: 673, size: 11, font: bold, color: text });
  page.drawText('support@smartprintpro.local | +92-300-0000000', { x: 330, y: 656, size: 9.5, font, color: muted });
  page.drawText(`Status: ${invoice.paymentStatus.toUpperCase()}`, {
    x: 330,
    y: 638,
    size: 10,
    font: bold,
    color: invoice.paymentStatus === 'Paid' ? green : blue,
  });

  // Line Item Table Header
  page.drawRectangle({ x: 40, y: 565, width: 515, height: 28, color: blue });
  page.drawText('DOCUMENT & PRINT SPECIFICATION', { x: 54, y: 575, size: 9.5, font: bold, color: rgb(1, 1, 1) });
  page.drawText('QTY', { x: 330, y: 575, size: 9.5, font: bold, color: rgb(1, 1, 1) });
  page.drawText('RATE', { x: 400, y: 575, size: 9.5, font: bold, color: rgb(1, 1, 1) });
  page.drawText('AMOUNT', { x: 478, y: 575, size: 9.5, font: bold, color: rgb(1, 1, 1) });

  // Line Item Row
  page.drawRectangle({ x: 40, y: 470, width: 515, height: 95, color: rgb(1, 1, 1), borderColor: border, borderWidth: 1 });
  page.drawText(invoice.documentName.slice(0, 44), { x: 54, y: 542, size: 11, font: bold, color: text });
  page.drawText(
    `Paper: ${invoice.paperSize} | Mode: ${invoice.printingType} (${invoice.colorMode === 'color' ? 'Color' : 'B&W'})`,
    { x: 54, y: 522, size: 9.5, font, color: muted },
  );
  page.drawText(
    `Sides: ${invoice.duplex === 'double' ? 'Double-sided' : 'Single-sided'} | Pages: ${invoice.totalPages} | Copies: ${invoice.copies}`,
    { x: 54, y: 504, size: 9.5, font, color: muted },
  );
  page.drawText(`Payment Method: ${invoice.paymentMethod} | Tx: ${invoice.paymentTransactionId}`, {
    x: 54,
    y: 486,
    size: 9,
    font,
    color: muted,
  });

  page.drawText(`${invoice.totalPages * invoice.copies} pg`, { x: 330, y: 542, size: 10, font, color: text });
  page.drawText(`${invoice.currency} ${invoice.costPerPage}`, { x: 400, y: 542, size: 10, font, color: text });
  page.drawText(`${invoice.currency} ${invoice.subtotal.toLocaleString()}`, {
    x: 478,
    y: 542,
    size: 10,
    font: bold,
    color: text,
  });

  // Totals Summary Box
  page.drawRectangle({ x: 320, y: 335, width: 235, height: 115, color: softBg, borderColor: border, borderWidth: 1 });
  page.drawText('Subtotal:', { x: 336, y: 425, size: 10, font, color: muted });
  page.drawText(`${invoice.currency} ${invoice.subtotal.toLocaleString()}`, { x: 465, y: 425, size: 10, font: bold, color: text });

  page.drawText('Discount:', { x: 336, y: 403, size: 10, font, color: muted });
  page.drawText(`- ${invoice.currency} ${invoice.discount.toLocaleString()}`, { x: 465, y: 403, size: 10, font, color: green });

  page.drawText('Tax:', { x: 336, y: 381, size: 10, font, color: muted });
  page.drawText(`${invoice.currency} ${invoice.tax.toLocaleString()}`, { x: 465, y: 381, size: 10, font, color: text });

  page.drawLine({ start: { x: 336, y: 370 }, end: { x: 540, y: 370 }, thickness: 1, color: border });
  page.drawText('TOTAL PAID:', { x: 336, y: 349, size: 11, font: bold, color: text });
  page.drawText(`${invoice.currency} ${invoice.totalAmount.toLocaleString()}`, {
    x: 458,
    y: 349,
    size: 12,
    font: bold,
    color: blue,
  });

  // Footer
  page.drawText('Generated securely by SmartPrint Pro Server Billing Engine.', {
    x: 40,
    y: 65,
    size: 9,
    font,
    color: muted,
  });

  return pdfDoc.save();
}

export async function generateAndStoreInvoice(input: GenerateInvoiceInput): Promise<InvoiceRecord> {
  const existing = await getInvoiceByIdOrNumber(input.orderId);
  if (existing) return existing;

  const quote = calculateServerQuote({
    totalPages: input.totalPages,
    copies: input.copies,
    colorMode: input.colorMode,
    paperSize: input.paperSize,
    duplex: input.duplex,
  });

  const taxRate = input.taxRatePercent ?? 0;
  const tax = Math.round(((quote.totalPkr * taxRate) / 100));
  const totalAmount = quote.totalPkr + tax;

  const invoiceNumber = generateInvoiceNumber();
  const pdfFileName = getInvoicePdfFilename(invoiceNumber);

  const invoice: InvoiceRecord = {
    id: invoiceNumber,
    invoiceNumber,
    customerId: input.customerId,
    customerName: input.customerName,
    customerPhone: input.customerPhone,
    orderId: input.orderId,
    paymentId: input.paymentId,
    documentName: input.documentName,
    totalPages: input.totalPages,
    copies: input.copies,
    paperSize: input.paperSize,
    printingType: quote.printingTypeLabel,
    colorMode: input.colorMode,
    duplex: input.duplex,
    costPerPage: quote.costPerPagePkr,
    subtotal: quote.subtotalPkr,
    discount: quote.duplexDiscountPkr,
    tax,
    totalAmount,
    currency: 'PKR',
    paymentMethod: input.paymentMethod,
    paymentTransactionId: input.paymentTransactionId,
    paymentStatus: input.paymentStatus,
    pdfStorageKey: pdfFileName,
    whatsappStatus: 'Not Sent',
    createdAt: new Date().toISOString(),
  };

  const pdfBytes = await renderInvoicePdfBytes(invoice);
  await fs.mkdir(INVOICES_DIR, { recursive: true });
  await fs.writeFile(path.join(INVOICES_DIR, pdfFileName), pdfBytes);

  return saveInvoice(invoice);
}

export async function readInvoicePdfBuffer(pdfStorageKey: string): Promise<Buffer> {
  const safeKey = path.basename(pdfStorageKey);
  return fs.readFile(path.join(INVOICES_DIR, safeKey));
}
