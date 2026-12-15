import mongoose, { Schema } from 'mongoose';

const PrinterSchema = new Schema(
  {
    printerId: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true },
    connectionType: { type: String, enum: ['USB', 'Network'], default: 'USB' },
    status: { type: String, enum: ['Ready', 'Offline', 'Error'], default: 'Offline' },
    supportsColor: { type: Boolean, default: true },
    supportsDuplex: { type: Boolean, default: true },
    paperSizes: { type: [String], default: ['A4', 'A3', 'Letter'] },
    agentHost: { type: String, default: 'Windows-Host' },
    lastHeartbeatAt: { type: Date, default: Date.now },
  },
  { timestamps: true },
);

export const PrinterModel =
  mongoose.models.Printer || mongoose.model('Printer', PrinterSchema);
