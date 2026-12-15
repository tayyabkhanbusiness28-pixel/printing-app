import mongoose, { Schema } from 'mongoose';

const InvoiceSchema = new Schema(
  {
    invoiceNumber: { type: String, required: true, unique: true, index: true },
    customerId: { type: String, required: true, index: true },
    customerName: { type: String, required: true },
    customerPhone: { type: String, default: '' },
    orderId: { type: String, required: true, index: true },
    paymentId: { type: String, required: true, index: true },
    documentName: { type: String, required: true },
    totalPages: { type: Number, required: true, min: 1 },
    copies: { type: Number, required: true, min: 1 },
    paperSize: { type: String, enum: ['A4', 'A3', 'Letter'], required: true },
    printingType: { type: String, required: true },
    colorMode: { type: String, enum: ['bw', 'color'], required: true },
    duplex: { type: String, enum: ['single', 'double'], required: true },
    costPerPage: { type: Number, required: true, min: 0 },
    subtotal: { type: Number, required: true, min: 0 },
    discount: { type: Number, default: 0, min: 0 },
    tax: { type: Number, default: 0, min: 0 },
    totalAmount: { type: Number, required: true, min: 0 },
    currency: { type: String, default: 'PKR' },
    paymentMethod: { type: String, required: true },
    paymentTransactionId: { type: String, required: true },
    paymentStatus: { type: String, enum: ['Pending', 'Paid', 'Failed', 'Refunded'], default: 'Paid' },
    pdfStorageKey: { type: String, required: true },
    whatsappStatus: {
      type: String,
      enum: ['Not Sent', 'Pending', 'Queued', 'Sending', 'Submitted', 'Delivered', 'Read', 'Failed', 'Skipped'],
      default: 'Not Sent',
    },
  },
  { timestamps: true },
);

export const InvoiceModel =
  mongoose.models.Invoice || mongoose.model('Invoice', InvoiceSchema);
