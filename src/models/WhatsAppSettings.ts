import mongoose, { Schema } from 'mongoose';

const WhatsAppSettingsSchema = new Schema(
  {
    settingsKey: { type: String, required: true, unique: true, default: 'default' },
    enabled: { type: Boolean, default: true },
    connectionStatus: {
      type: String,
      enum: ['Connected', 'Disconnected', 'Connecting', 'Waiting for QR', 'Reconnecting', 'Connection Error'],
      default: 'Disconnected',
    },
    phoneNumber: { type: String, default: '' },
    autoSendEnabled: { type: Boolean, default: true },
    manualSendEnabled: { type: Boolean, default: true },
    requireVerifiedPayment: { type: Boolean, default: true },
    requireCustomerConsent: { type: Boolean, default: true },
    maxRetries: { type: Number, default: 3, min: 0, max: 10 },
    retryDelayMs: { type: Number, default: 3000, min: 500, max: 60000 },
    defaultMessage: { type: String, default: '' },
    lastConnectedAt: { type: Date, default: null },
    lastMessageAt: { type: Date, default: null },
  },
  { timestamps: true },
);

export const WhatsAppSettingsModel =
  mongoose.models.WhatsAppSettings || mongoose.model('WhatsAppSettings', WhatsAppSettingsSchema);
