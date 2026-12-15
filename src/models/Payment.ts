import mongoose, { Schema } from 'mongoose';

const PaymentSchema = new Schema(
  {
    transactionId: { type: String, required: true, unique: true, index: true },
    orderId: { type: String, required: true, index: true },
    planOrDoc: { type: String, required: true },
    amountPkr: { type: Number, required: true, min: 0 },
    provider: { type: String, required: true },
    status: { type: String, enum: ['Pending', 'Paid', 'Failed', 'Refunded'], default: 'Pending' },
    signatureVerified: { type: Boolean, default: false },
    reference: { type: String, required: true },
  },
  { timestamps: true },
);

export const PaymentModel =
  mongoose.models.Payment || mongoose.model('Payment', PaymentSchema);
