import mongoose from "mongoose";
const schema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    slug: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      unique: true,
      index: true,
    },
    openTime: String,
    closeTime: String,
    resultDays: { type: Number, enum: [5, 6, 7], default: 7 },
    timezone: { type: String, default: "Asia/Kolkata" },
    isActive: { type: Boolean, default: true, index: true },
    displayOrder: { type: Number, default: 0 },
    isHighlighted: { type: Boolean, default: false },
    highlightDetails: { type: String, default: "", maxlength: 5000 },
    ownerUserId: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  },
  { timestamps: true, versionKey: false },
);
schema.index({ isActive: 1, displayOrder: 1 });
export default mongoose.models.Market || mongoose.model("Market", schema);
