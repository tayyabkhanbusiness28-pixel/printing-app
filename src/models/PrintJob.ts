import mongoose, { Schema } from 'mongoose';

const PrintJobSchema = new Schema(
  {
    orderId: { type: String, required: true, unique: true, index: true },
    documentId: { type: String, required: true, index: true },
    documentName: { type: String, required: true },
    documentType: { type: String, enum: ['PDF', 'DOC', 'DOCX', 'JPG', 'JPEG', 'PNG'], required: true },
    pages: { type: Number, required: true, min: 1 },
    copies: { type: Number, required: true, min: 1 },
    printType: { type: String, enum: ['Black & White', 'Color'], required: true },
    paperSize: { type: String, enum: ['A4', 'A3', 'Letter'], required: true },
    orientation: { type: String, enum: ['portrait', 'landscape'], default: 'portrait' },
    duplex: { type: String, enum: ['single', 'double'], default: 'single' },
    pageRange: { type: String, default: 'All' },
    printerId: { type: String, required: true },
    printerName: { type: String, required: true },
    totalPricePkr: { type: Number, required: true, min: 0 },
    paymentStatus: { type: String, enum: ['Pending', 'Paid', 'Failed', 'Refunded'], default: 'Pending' },
    printStatus: {
      type: String,
      enum: [
        'Awaiting Payment',
        'Queued',
        'Downloading',
        'Submitted to Spooler',
        'Completed',
        'Failed',
        'Cancelled',
      ],
      default: 'Awaiting Payment',
      index: true,
    },
    physicalVerified: { type: Boolean, default: false },
    agentNote: { type: String, default: '' },
  },
  { timestamps: true },
);

export const PrintJobModel =
  mongoose.models.PrintJob || mongoose.model('PrintJob', PrintJobSchema);
