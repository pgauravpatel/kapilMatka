import mongoose from 'mongoose';

const schema = new mongoose.Schema({
  date: { type: String, required: true, trim: true, match: /^\d{4}-\d{2}-\d{2}$/ },
  title: { type: String, required: true, trim: true, maxlength: 80 },
  notice: { type: String, default: '', trim: true, maxlength: 160 },
  label: { type: String, default: 'OPEN TO CLOSE', trim: true, maxlength: 80 },
  rows: { type: [[String]], default: [] },
  displayOrder: { type: Number, required: true, default: 0, index: true },
}, { timestamps: true, versionKey: false });

export default mongoose.models.FreeGameSection
  || mongoose.model('FreeGameSection', schema);