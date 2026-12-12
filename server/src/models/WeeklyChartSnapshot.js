import mongoose from 'mongoose';

const chartSchema = new mongoose.Schema({
  type: { type: String, required: true, enum: ['weekly-patti', 'weekly-line', 'weekly-jodi'] },
  title: { type: String, required: true, trim: true },
  lines: { type: [String], required: true },
}, { _id: false });

const schema = new mongoose.Schema({
  _id: { type: String, default: 'latest' },
  weekStart: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
  charts: { type: [chartSchema], required: true },
  sourceUrl: { type: String, required: true },
  fetchedAt: { type: Date, required: true },
}, { timestamps: true, versionKey: false });

export default mongoose.models.WeeklyChartSnapshot
  || mongoose.model('WeeklyChartSnapshot', schema);