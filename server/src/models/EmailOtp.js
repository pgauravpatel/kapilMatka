import mongoose from 'mongoose';

const schema = new mongoose.Schema({
  email: { type: String, required: true, trim: true, lowercase: true },
  purpose: {
    type: String,
    enum: ['REGISTER', 'FORGOT_PASSWORD', 'SENDER_VERIFY'],
    required: true,
  },
  otpHash: { type: String, select: false },
  resetTokenHash: { type: String, select: false },
  expiresAt: { type: Date, required: true },
  lastSentAt: { type: Date, required: true },
  attempts: { type: Number, default: 0 },
  verifiedAt: { type: Date, default: null },
  deliveredAt: { type: Date, default: null },
  username: { type: String, trim: true },
  mobile: { type: String, trim: true },
  passwordHash: { type: String, select: false },
}, { timestamps: true, versionKey: false });

schema.index({ email: 1, purpose: 1 }, { unique: true });
schema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export default mongoose.models.EmailOtp || mongoose.model('EmailOtp', schema);
