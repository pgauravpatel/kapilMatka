import mongoose from 'mongoose';

const schema = new mongoose.Schema({
  forumType: { type: String, enum: ['guessing', 'experts'], required: true, unique: true },
  ankLimit: { type: Number, min: 0, max: 10, default: 10 },
  jodiLimit: { type: Number, min: 0, max: 10, default: 10 },
  panelLimit: { type: Number, min: 0, max: 10, default: 10 },
}, { timestamps: true, versionKey: false });

export default mongoose.models.ForumComposerSettings || mongoose.model('ForumComposerSettings', schema);
