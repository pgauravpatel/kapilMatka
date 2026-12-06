import mongoose from 'mongoose';

const schema = new mongoose.Schema({
  _id: { type: String, default: 'primary' },
  whatsappNumber: { type: String, default: '', trim: true },
  telegramChannelUrl: { type: String, default: '', trim: true },
}, { timestamps: true, versionKey: false });

export default mongoose.models.SocialContactSettings
  || mongoose.model('SocialContactSettings', schema);