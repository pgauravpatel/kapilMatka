import mongoose from 'mongoose';

const schema = new mongoose.Schema({
  _id: { type: String, default: 'primary' },
  provider: { type: String, enum: ['gmail'], default: 'gmail', required: true },
  senderName: { type: String, required: true, trim: true },
  senderEmail: { type: String, required: true, trim: true, lowercase: true },
  smtpUsername: { type: String, default: '', trim: true, lowercase: true },
  smtpPasswordEncrypted: { type: String, select: false },
  smtpHost: { type: String, default: 'smtp.gmail.com', required: true },
  smtpPort: { type: Number, default: 465, required: true },
  enabled: { type: Boolean, default: false },
  smtpVerifiedAt: { type: Date, default: null },
  connectionVerifiedProvider: { type: String, enum: ['nodemailer', 'resend'], default: null },
  senderVerifiedAt: { type: Date, default: null },
}, { timestamps: true, versionKey: false });

export default mongoose.models.EmailConfiguration
  || mongoose.model('EmailConfiguration', schema);
