import mongoose from 'mongoose';

const serviceItemSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 120 },
    text: { type: String, required: true, trim: true, maxlength: 500 },
    icon: { type: String, trim: true, maxlength: 40, default: 'Brain' },
  },
  { _id: false }
);

const faqItemSchema = new mongoose.Schema(
  {
    question: { type: String, required: true, trim: true, maxlength: 300 },
    answer: { type: String, required: true, trim: true, maxlength: 1500 },
  },
  { _id: false }
);

const settingSchema = new mongoose.Schema({
  // Payment accounts
  easypaisaNumber: { type: String, default: '0340-8013664' },
  easypaisaTitle: { type: String, default: 'Muhammad Rizwan' },
  jazzcashNumber: { type: String, default: '0340-8013664' },
  jazzcashTitle: { type: String, default: 'Muhammad Rizwan' },
  raastIban: { type: String, default: 'PK36MEZN0001234567890123' },
  raastTitle: { type: String, default: 'Muhammad Rizwan' },
  raastBankName: { type: String, default: 'Meezan Bank (Islamabad)' },
  adminWhatsapp: { type: String, default: '923408013664' },

  // Clinic & Branding
  clinicName: { type: String, default: 'Healing With Seema' },
  consultantName: { type: String, default: 'Dr. Seema Ahmed' },
  consultantTitle: { type: String, default: 'Consultant Clinical Psychologist | Ph.D. (UK)' },
  clinicAddress: {
    type: String,
    default: 'Dr. Seema Ahmed Psychological Consultancy Clinic, Suite 402, Executive Healthcare Plaza, F-8 Markaz, Islamabad',
  },
  clinicMapUrl: { type: String, default: 'https://maps.google.com/?q=F-8+Markaz+Islamabad' },
  supportEmail: { type: String, default: 'support@healingwithseema.com' },
  supportPhone: { type: String, default: '+92 340 8013664' },

  // Hero copy
  heroTitle: { type: String, default: 'Restore Emotional Balance & Inner Calm.' },
  heroSubtitle: {
    type: String,
    default:
      'Exclusive, evidence-based psychological consultancy tailored for discerning clientele. Schedule strictly confidential private sessions online via secure video call or visit our private clinic in F-8 Markaz, Islamabad.',
  },

  // Pricing, Modes & Duration (Single Source of Truth)
  currency: { type: String, default: 'PKR' },
  onlineFee: { type: Number, min: 0, default: 10000 },
  clinicFee: { type: Number, min: 0, default: 10000 },
  sessionDurationMinutes: { type: Number, min: 15, max: 240, default: 40 },
  onlineEnabled: { type: Boolean, default: true },
  clinicEnabled: { type: Boolean, default: true },
  onlineLabel: { type: String, default: 'Online Video Call' },
  clinicLabel: { type: String, default: 'In-Clinic Visit' },
  onlineDescription: {
    type: String,
    default: 'Private encrypted Google Meet consultation from anywhere in Pakistan or abroad.',
  },
  clinicDescription: {
    type: String,
    default: 'Exclusive in-person visit at our peaceful clinic in F-8 Markaz, Islamabad.',
  },

  // Booking & Cancellation Policy Rules
  reservationHoldMinutes: { type: Number, min: 5, max: 60, default: 10 },
  minAdvanceBookingMinutes: { type: Number, min: 0, max: 1440, default: 30 },
  cancel24hDeductionPercent: { type: Number, min: 0, max: 100, default: 10 },
  cancel12to24hDeductionPercent: { type: Number, min: 0, max: 100, default: 30 },
  cancelUnder12hDeductionPercent: { type: Number, min: 0, max: 100, default: 50 },

  // Editable Website Content (optional overrides; frontend uses defaults when empty)
  services: { type: [serviceItemSchema], default: [] },
  faqs: { type: [faqItemSchema], default: [] },

  // Admin-only Email / SMTP Overrides (never exposed on public GET /api/settings)
  smtpHost: { type: String, default: '' },
  smtpPort: { type: Number, default: 587 },
  smtpUser: { type: String, default: '' },
  smtpPass: { type: String, default: '', select: false },
  smtpFrom: { type: String, default: '' },
  notifyAdminEmail: { type: String, default: '' },
  sendAdminBookingCopy: { type: Boolean, default: false },
}, { timestamps: true });

export default mongoose.model('Setting', settingSchema);
