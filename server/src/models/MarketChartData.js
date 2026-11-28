import mongoose from 'mongoose';

const nullableString = {
  type: String,
  default: null,
  trim: true
};

const schema = new mongoose.Schema({
  marketId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Market',
    required: true,
    index: true
  },
  resultDate: {
    type: Date,
    required: true,
    index: true
  },
  openResult: nullableString,
  closeResult: nullableString,
  jodi: nullableString,
  openPanel: nullableString,
  closePanel: nullableString,
  source: {
    type: String,
    default: 'dpboss',
    trim: true
  },
  sourceUpdatedAt: {
    type: Date,
    default: null
  }
}, {
  timestamps: true,
  versionKey: false,
  collection: 'MarketChartData'
});

schema.index({ marketId: 1, resultDate: -1 }, { unique: true });

export default mongoose.models.MarketChartData || mongoose.model('MarketChartData', schema);

//comment
