import mongoose from 'mongoose';

const schema = new mongoose.Schema({
  postId: { type: mongoose.Schema.Types.ObjectId, ref: 'ForumPost', required: true },
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true }
}, { timestamps: { createdAt: true, updatedAt: false }, versionKey: false });

schema.index({ postId: 1, userId: 1 }, { unique: true });
schema.index({ postId: 1 });

export default mongoose.models.PostLike || mongoose.model('PostLike', schema);
