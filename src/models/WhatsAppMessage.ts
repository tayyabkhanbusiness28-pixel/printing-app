import mongoose, { Schema } from 'mongoose';

const WhatsAppMessageSchema = new Schema(
  {
    messageId: { type: String, required: true, unique: true, index: true },
    customerId: { type: String, required: true, index: true },
    customerName: { type: String, required: true },
    invoiceId: { type: String, required: true, index: true },
    invoiceNumber: { type: String, required: true, index: true },
    paymentId: { type: String, default: '' },
    orderId: { type: String, default: '' },
    phoneNumber: { type: String, required: true, index: true },
    messageText: { type: String, required: true },
    attachmentPath: { type: String, default: '' },
    attachmentName: { type: String, default: '' },
    messageType: { type: String, enum: ['auto-invoice', 'manual-invoice', 'text', 'test'], default: 'auto-invoice' },
    status: {
      type: String,
      enum: ['Pending', 'Queued', 'Sending', 'Submitted', 'Delivered', 'Read', 'Failed'],
      default: 'Pending',
      index: true,
    },
    providerMessageId: { type: String, default: '' },
    errorMessage: { type: String, default: '' },
    attempts: { type: Number, default: 0 },
    idempotencyKey: { type: String, required: true, index: true },
    sentAt: { type: Date, default: null },
  },
  { timestamps: true },
);

export const WhatsAppMessageModel =
  mongoose.models.WhatsAppMessage || mongoose.model('WhatsAppMessage', WhatsAppMessageSchema);
