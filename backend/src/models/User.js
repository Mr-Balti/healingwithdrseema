import mongoose from 'mongoose';

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    phone: { type: String, trim: true, maxlength: 30 },
    passwordHash: { type: String, select: false },
    authProvider: { type: String, enum: ['local', 'google', 'apple', 'facebook'], default: 'local' },
    providerId: { type: String },
    role: { type: String, enum: ['patient', 'therapist', 'admin'], default: 'patient' },
    accountStatus: { type: String, enum: ['active', 'suspended', 'deleted'], default: 'active' },
    emailVerified: { type: Boolean, default: false },
    resetTokenHash: { type: String, select: false },
    resetTokenExpires: { type: Date, select: false },
    // Bump to invalidate every JWT issued before (password reset, forced logout).
    tokenVersion: { type: Number, default: 0, select: true },
    // Admin two-factor authentication (TOTP). Secret is encrypted at rest.
    totpSecret: { type: String, select: false },
    totpEnabled: { type: Boolean, default: false },
  },
  { timestamps: true }
);

userSchema.methods.toSafe = function () {
  return {
    id: this._id,
    name: this.name,
    email: this.email,
    phone: this.phone,
    role: this.role,
    accountStatus: this.accountStatus,
    emailVerified: this.emailVerified,
    totpEnabled: Boolean(this.totpEnabled),
  };
};

export default mongoose.model('User', userSchema);
