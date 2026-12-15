import mongoose from 'mongoose';

const schema = new mongoose.Schema({
  postId: { type: mongoose.Schema.Types.ObjectId, ref: 'ForumPost', required: true },
  visitorId: { type: String, required: true },
}, { timestamps: { createdAt: true, updatedAt: false }, versionKey: false });

schema.index({ postId: 1, visitorId: 1 }, { unique: true });
schema.index({ postId: 1 });

export default mongoose.models.GuestPostLike || mongoose.model('GuestPostLike', schema);