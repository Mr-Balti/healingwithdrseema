import mongoose from 'mongoose';

// Short-lived email verification for guest bookings: a guest must prove the
// email address is real (receives the code) before a booking is created.
const guestEmailOtpSchema = new mongoose.Schema(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    otpHash: { type: String, required: true },
    attempts: { type: Number, default: 0 },
    lastSentAt: { type: Date, default: Date.now },
    expiresAt: { type: Date, required: true, index: { expires: 0 } },
  },
  { timestamps: true }
);

export default mongoose.models.GuestEmailOtp || mongoose.model('GuestEmailOtp', guestEmailOtpSchema);
