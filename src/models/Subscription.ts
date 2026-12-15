import mongoose, { Schema } from 'mongoose';

const SubscriptionSchema = new Schema(
  {
    planKey: { type: String, required: true, unique: true },
    planName: { type: String, required: true },
    status: { type: String, enum: ['Active', 'Inactive', 'Not Subscribed', 'Past Due'], default: 'Not Subscribed' },
    paymentMethod: { type: String, default: null },
    nextBillingDate: { type: String, default: null },
    note: { type: String, default: '' },
  },
  { timestamps: true },
);

export const SubscriptionModel =
  mongoose.models.Subscription || mongoose.model('Subscription', SubscriptionSchema);
