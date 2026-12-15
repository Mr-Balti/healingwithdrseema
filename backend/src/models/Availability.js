import mongoose from 'mongoose';

const availabilitySchema = new mongoose.Schema(
  {
    therapistId: { type: mongoose.Schema.Types.ObjectId, ref: 'Therapist', required: true },
    startTime: { type: Date, required: true },
    endTime: { type: Date, required: true },
    sessionType: { type: String, enum: ['online', 'clinic', 'both'], default: 'both' },
    availabilityStatus: { type: String, enum: ['available', 'reserved', 'booked', 'blocked'], default: 'available' },
    // Set when the slot was generated from an admin weekly schedule rule.
    sourceRuleId: { type: mongoose.Schema.Types.ObjectId, ref: 'ScheduleRule' },
  },
  { timestamps: true }
);

availabilitySchema.index({ therapistId: 1, startTime: 1 }, { unique: true });
availabilitySchema.index({ therapistId: 1, availabilityStatus: 1, startTime: 1 });

export default mongoose.model('Availability', availabilitySchema);
