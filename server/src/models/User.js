import mongoose from 'mongoose';

const userSchema = new mongoose.Schema({
  username: { type: String, required: true, trim: true, unique: true, index: true },
  email: { type: String, required: true, trim: true, lowercase: true, unique: true, index: true },
  mobile: { type: String, required: true, trim: true, unique: true, index: true },
  passwordHash: { type: String, required: true, select: false },
  role: {
    type: String,
    enum: ['user', 'expert', 'admin', 'superadmin', 'marketOwner'],
    default: 'user',
    required: true,
  },
  expertsForumPostingEnabled: { type: Boolean, default: false },
  marketId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Market',
    default: null,
    required() {
      return this.role === 'marketOwner';
    },
  },
  status: { type: String, enum: ['active', 'disabled', 'banned'], default: 'active' },
  emailVerified: { type: Boolean, default: true },
  pointsBalance: { type: Number, min: 0, default: 0 },
  avatar: { type: String, default: '', maxlength: 350000 },
}, { timestamps: true, versionKey: false });

userSchema.set('toJSON', {
  transform(_doc, ret) {
    delete ret.passwordHash;
    return ret;
  },
});

export default mongoose.models.User || mongoose.model('User', userSchema);
