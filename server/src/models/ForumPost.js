import mongoose from 'mongoose';

const schema = new mongoose.Schema({
  forumType: { type: String, enum: ['guessing', 'experts'], required: true, index: true },
  postType: { type: String, enum: ['user', 'system_result'], required: true, default: 'user' },
  authorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  authorType: { type: String, enum: ['user', 'system'], required: true, default: 'user' },
  content: { type: String, required: true, trim: true },
  marketReferences: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Market' }],
  marketResultId: { type: mongoose.Schema.Types.ObjectId, ref: 'MarketResult', index: true },
  composerMarketId: { type: mongoose.Schema.Types.ObjectId, ref: 'Market' },
  composerPosition: { type: String, enum: ['open', 'close'] },
  composerDate: { type: String, match: /^\d{4}-\d{2}-\d{2}$/ },
  editCount: { type: Number, min: 0, default: 0 },
}, { timestamps: true, versionKey: false });

schema.index({ forumType: 1, createdAt: -1 });
schema.index({ authorId: 1, createdAt: -1 });
schema.index(
  { authorId: 1, composerMarketId: 1, composerDate: 1, composerPosition: 1 },
  { unique: true, partialFilterExpression: { composerDate: { $type: 'string' } } },
);
export default mongoose.models.ForumPost||mongoose.model('ForumPost',schema);
