import mongoose, { Schema } from 'mongoose';

const UserSchema = new Schema(
  {
    customerId: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: ['customer', 'admin'], default: 'customer', index: true },
    phoneNumber: { type: String, default: '', trim: true },
    whatsappConsent: { type: Boolean, default: false, index: true },
    consentDate: { type: Date, default: null },
    consentSource: { type: String, default: null },
    revokedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

export const UserModel = mongoose.models.User || mongoose.model('User', UserSchema);
