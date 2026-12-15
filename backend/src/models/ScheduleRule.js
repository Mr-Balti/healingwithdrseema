import mongoose from 'mongoose';

// A recurring weekly clinic schedule set by admin, e.g.
// "Weekend clinic: Sat + Sun, 11:00-20:00" or "Friday: 14:00-17:00".
// Only slots generated from active rules (or added manually) are bookable.
const scheduleRuleSchema = new mongoose.Schema(
  {
    therapistId: { type: mongoose.Schema.Types.ObjectId, ref: 'Therapist', required: true },
    label: { type: String, trim: true, maxlength: 100, default: 'Weekly schedule' },
    daysOfWeek: [{ type: Number, min: 0, max: 6 }], // 0=Sunday … 6=Saturday (Pakistan time)
    startTimeStr: { type: String, required: true, match: /^([01]\d|2[0-3]):[0-5]\d$/ },
    endTimeStr: { type: String, required: true, match: /^([01]\d|2[0-3]):[0-5]\d$/ },
    slotMinutes: { type: Number, min: 15, max: 240, default: 40 },
    breakMinutes: { type: Number, min: 0, max: 240, default: 20 },
    sessionType: { type: String, enum: ['online', 'clinic', 'both'], default: 'both' },
    weeksAhead: { type: Number, min: 1, max: 26, default: 8 },
    active: { type: Boolean, default: true },
    lastGeneratedAt: Date,
  },
  { timestamps: true },
);

scheduleRuleSchema.index({ therapistId: 1, active: 1 });

export default mongoose.model('ScheduleRule', scheduleRuleSchema);
