import mongoose from 'mongoose';

const entrySchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  key: { type: String, required: true, trim: true },
  result: { type: String, default: 'Loading...', trim: true },
}, { _id: false });

const schema = new mongoose.Schema({
  key: { type: String, required: true, unique: true, default: 'dpboss-live' },
  entries: { type: [entrySchema], default: [] },
  goldenAnkOverride: { type: String, default: null, trim: true },
  sourceUrl: { type: String, required: true },
  fetchedAt: { type: Date, required: true },
}, { timestamps: true, versionKey: false, collection: 'LiveResultSnapshots' });

export default mongoose.models.LiveResultSnapshot || mongoose.model('LiveResultSnapshot', schema);