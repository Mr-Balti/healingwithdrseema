import { z } from 'zod';

export const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid id.');

// Only http(s) links are accepted. z.string().url() alone also accepts "javascript:..." URLs.
export const httpUrl = z
  .string()
  .trim()
  .max(400)
  .refine((u) => /^https?:\/\/[^\s]+$/i.test(u), 'Enter a valid http(s) link.');

export const createAppointmentSchema = z.object({
  availabilityId: objectId,
  sessionType: z.enum(['online', 'clinic']),
  guestInfo: z.object({
    name: z.string().trim().min(2, 'Please enter patient name.').max(100).optional(),
    email: z.string().trim().toLowerCase().email('Please enter a valid email.').max(160).optional(),
    phone: z.string().trim().min(8, 'Please enter a valid phone number.').max(30).regex(/^[0-9+()\-\s]+$/, 'Please enter a valid phone number.').optional(),
    whatsappNumber: z.string().trim().max(30).optional(),
    isWhatsappSame: z.boolean().optional(),
  }).optional(),
  whatsappNotificationRequested: z.boolean().optional(),
  emailOtp: z.string().trim().regex(/^\d{6}$/, 'Enter the 6-digit code sent to your email.').optional(),
  notes: z.string().trim().max(1000).optional(),
});

export const therapistStatusSchema = z.object({
  status: z.enum(['completed', 'no_show', 'cancelled_by_therapist']),
}).strict();

export const sessionDetailsSchema = z.object({
  meetingLink: httpUrl.optional().or(z.literal('')),
  instructions: z.string().trim().max(1000).optional(),
}).strict();

export const checkoutSchema = z.object({
  appointmentId: objectId,
  paymentMethod: z.enum(['jazzcash', 'easypaisa', 'raast', 'gateway', 'stripe', 'mock']).default('gateway'),
  walletDetails: z.object({
    walletType: z.string().trim().max(40).optional(),
    accountNumber: z.string().trim().max(30).optional(),
    accountTitle: z.string().trim().max(100).optional(),
  }).strict().optional(),
}).strict();

export const mockCompleteSchema = z.object({
  paymentId: objectId,
  outcome: z.enum(['success', 'failure']),
}).strict();

export const manualReceiptSchema = z.object({
  appointmentId: objectId,
  method: z.enum(['jazzcash', 'easypaisa', 'raast', 'bank']).default('easypaisa'),
  walletDetails: z.string().max(1000).optional(),
  amount: z.any().optional(),
}).passthrough();

// Admin schemas
export const adminAppointmentUpdateSchema = z.object({
  bookingStatus: z.enum(['pending_payment', 'pending_review', 'confirmed', 'completed', 'no_show', 'cancelled_by_patient', 'cancelled_by_therapist', 'expired']).optional(),
  sessionDetails: z.object({
    meetingLink: httpUrl.optional().or(z.literal('')),
    instructions: z.string().trim().max(1000).optional(),
    clinicAddress: z.string().trim().max(400).optional(),
  }).strict().optional(),
}).strict().refine((v) => v.bookingStatus || v.sessionDetails, 'Nothing to update.');

export const adminRescheduleSchema = z.object({
  availabilityId: objectId,
}).strict();

export const adminManualAppointmentSchema = z.object({
  availabilityId: objectId,
  sessionType: z.enum(['online', 'clinic']),
  patientName: z.string().trim().min(2).max(100),
  patientEmail: z.string().trim().toLowerCase().email().max(160),
  patientPhone: z.string().trim().min(8).max(30),
  notes: z.string().trim().max(1000).optional(),
  meetingLink: httpUrl.optional().or(z.literal('')),
  confirmImmediately: z.boolean().optional().default(true),
  customAmount: z.coerce.number().min(0).max(1000000).optional(),
}).strict();

export const decisionSchema = z.object({
  decision: z.preprocess((v) => (v && typeof v === 'object' ? v.decision : v), z.enum(['approve', 'reject'])),
}).passthrough();

export const userStatusSchema = z.object({ status: z.enum(['active', 'suspended']) }).strict();

export const adminUserUpdateSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  phone: z.string().trim().max(30).optional(),
  accountStatus: z.enum(['active', 'suspended']).optional(),
  emailVerified: z.boolean().optional(),
  role: z.enum(['patient', 'therapist', 'admin']).optional(),
}).strict();

const dateStr = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD date format.');
const timeStr = z.string().regex(/^\d{2}:\d{2}$/, 'Use HH:MM 24-hour time format.');

export const adminGenerateAvailabilitySchema = z.object({
  therapistId: objectId.optional(),
  mode: z.enum(['range', 'dates']).default('range'),
  startDate: dateStr.optional(),
  endDate: dateStr.optional(),
  daysOfWeek: z.array(z.coerce.number().int().min(0).max(6)).min(1).max(7).optional(),
  specificDates: z.array(dateStr).max(60).optional(),
  scheduleType: z.enum(['interval', 'custom']).default('interval'),
  startTimeStr: timeStr.optional().default('10:00'),
  endTimeStr: timeStr.optional().default('20:00'),
  slotMinutes: z.coerce.number().int().min(15).max(240).default(40),
  breakMinutes: z.coerce.number().int().min(0).max(120).default(20),
  customTimes: z.array(timeStr).max(30).optional(),
  sessionType: z.enum(['online', 'clinic', 'both']).default('both'),
  availabilityStatus: z.enum(['available', 'blocked']).default('available'),
});

export const adminBulkAvailabilitySchema = z.object({
  therapistId: objectId.optional(),
  slotIds: z.array(objectId).max(200).optional(),
  date: dateStr.optional(),
  action: z.enum(['block', 'unblock', 'set_mode', 'delete']),
  sessionType: z.enum(['online', 'clinic', 'both']).optional(),
}).refine((v) => (v.slotIds && v.slotIds.length > 0) || v.date, 'Select slots or a date.');

export const adminUpdateSlotSchema = z.object({
  availabilityStatus: z.enum(['available', 'blocked']).optional(),
  sessionType: z.enum(['online', 'clinic', 'both']).optional(),
}).strict();

export const adminTherapistUpdateSchema = z.object({
  professionalName: z.string().trim().min(2).max(120).optional(),
  bio: z.string().trim().max(2500).optional(),
  experienceYears: z.coerce.number().min(0).max(70).optional(),
  specializations: z.array(z.string().trim().min(1).max(80)).max(25).optional(),
  languages: z.array(z.string().trim().min(1).max(40)).max(15).optional(),
  onlineFee: z.coerce.number().min(0).max(1000000).optional(),
  clinicFee: z.coerce.number().min(0).max(1000000).optional(),
  clinicAddress: z.string().trim().max(300).optional(),
  profileImage: z.string().trim().max(300).refine((u) => /^https?:\/\/[^\s]+$/i.test(u) || /^\/images\/[\w./-]+$/.test(u), 'Enter a valid image link.').optional().or(z.literal('')),
  verificationStatus: z.enum(['pending', 'approved', 'rejected', 'suspended']).optional(),
  qualifications: z.array(z.object({
    title: z.string().trim().min(2).max(150),
    institution: z.string().trim().max(150).optional(),
    year: z.coerce.number().int().min(1950).max(2100).optional(),
  })).max(20).optional(),
}).strict();

export const adminTherapistCreateSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().toLowerCase().email().max(160),
  phone: z.string().trim().max(30).optional(),
  password: z.string().min(8).max(72),
  professionalName: z.string().trim().min(2).max(120),
  bio: z.string().trim().max(2500).optional().default(''),
  experienceYears: z.coerce.number().min(0).max(70).optional().default(0),
  specializations: z.array(z.string().trim().min(1).max(80)).max(25).optional().default([]),
  languages: z.array(z.string().trim().min(1).max(40)).max(15).optional().default(['English', 'Urdu']),
  onlineFee: z.coerce.number().min(0).max(1000000).default(10000),
  clinicFee: z.coerce.number().min(0).max(1000000).default(10000),
  clinicAddress: z.string().trim().max(300).optional().default(''),
}).strict();

export const settingsSchema = z.object({
  easypaisaNumber: z.string().trim().max(30).optional(),
  easypaisaTitle: z.string().trim().max(100).optional(),
  jazzcashNumber: z.string().trim().max(30).optional(),
  jazzcashTitle: z.string().trim().max(100).optional(),
  raastIban: z.string().trim().max(50).optional(),
  raastTitle: z.string().trim().max(100).optional(),
  raastBankName: z.string().trim().max(120).optional(),
  adminWhatsapp: z.string().trim().max(20).regex(/^[0-9+]*$/, 'WhatsApp number may contain digits only.').optional(),

  clinicName: z.string().trim().max(120).optional(),
  consultantName: z.string().trim().max(120).optional(),
  consultantTitle: z.string().trim().max(180).optional(),
  clinicAddress: z.string().trim().max(300).optional(),
  clinicMapUrl: z.string().trim().max(400).optional(),
  supportEmail: z.string().trim().max(160).optional(),
  supportPhone: z.string().trim().max(40).optional(),

  heroTitle: z.string().trim().max(200).optional(),
  heroSubtitle: z.string().trim().max(600).optional(),

  currency: z.string().trim().min(2).max(10).optional(),
  onlineFee: z.coerce.number().min(0).max(1000000).optional(),
  clinicFee: z.coerce.number().min(0).max(1000000).optional(),
  sessionDurationMinutes: z.coerce.number().int().min(15).max(240).optional(),
  onlineEnabled: z.boolean().optional(),
  clinicEnabled: z.boolean().optional(),
  onlineLabel: z.string().trim().max(80).optional(),
  clinicLabel: z.string().trim().max(80).optional(),
  onlineDescription: z.string().trim().max(300).optional(),
  clinicDescription: z.string().trim().max(300).optional(),

  reservationHoldMinutes: z.coerce.number().int().min(5).max(60).optional(),
  minAdvanceBookingMinutes: z.coerce.number().int().min(0).max(1440).optional(),
  cancel24hDeductionPercent: z.coerce.number().min(0).max(100).optional(),
  cancel12to24hDeductionPercent: z.coerce.number().min(0).max(100).optional(),
  cancelUnder12hDeductionPercent: z.coerce.number().min(0).max(100).optional(),

  services: z.array(z.object({
    title: z.string().trim().min(1).max(120),
    text: z.string().trim().min(1).max(500),
    icon: z.string().trim().max(40).optional().default('Brain'),
  })).max(24).optional(),

  faqs: z.array(z.object({
    question: z.string().trim().min(1).max(300),
    answer: z.string().trim().min(1).max(1500),
  })).max(30).optional(),

  announcementEnabled: z.boolean().optional(),
  announcementText: z.string().trim().max(2000).optional(),
  heroBadgeText: z.string().trim().max(200).optional(),
  heroPrimaryButtonText: z.string().trim().max(200).optional(),
  heroSecondaryButtonText: z.string().trim().max(200).optional(),
  navBookButtonText: z.string().trim().max(200).optional(),
  trackButtonText: z.string().trim().max(200).optional(),
  footerCtaText: z.string().trim().max(200).optional(),
  footerAboutText: z.string().trim().max(2000).optional(),
  footerCopyrightText: z.string().trim().max(200).optional(),
  aboutTitle: z.string().trim().max(200).optional(),
  aboutBody: z.string().trim().max(2000).optional(),
  servicesTitle: z.string().trim().max(200).optional(),
  servicesSubtitle: z.string().trim().max(2000).optional(),
  contactTitle: z.string().trim().max(200).optional(),
  bookingTitle: z.string().trim().max(200).optional(),
  primaryColor: z.string().trim().regex(/^#[0-9a-fA-F]{6}$/, 'Use a hex colour like #0f7a85.').optional(),
  accentColor: z.string().trim().regex(/^#[0-9a-fA-F]{6}$/, 'Use a hex colour like #0f7a85.').optional(),
  facebookUrl: z.string().trim().max(500).refine((v) => v === '' || /^https?:\/\//i.test(v), 'Enter a full link starting with https://').optional(),
  instagramUrl: z.string().trim().max(500).refine((v) => v === '' || /^https?:\/\//i.test(v), 'Enter a full link starting with https://').optional(),
  youtubeUrl: z.string().trim().max(500).refine((v) => v === '' || /^https?:\/\//i.test(v), 'Enter a full link starting with https://').optional(),
  linkedinUrl: z.string().trim().max(500).refine((v) => v === '' || /^https?:\/\//i.test(v), 'Enter a full link starting with https://').optional(),
  tiktokUrl: z.string().trim().max(500).refine((v) => v === '' || /^https?:\/\//i.test(v), 'Enter a full link starting with https://').optional(),
  xUrl: z.string().trim().max(500).refine((v) => v === '' || /^https?:\/\//i.test(v), 'Enter a full link starting with https://').optional(),
  googleBusinessUrl: z.string().trim().max(500).refine((v) => v === '' || /^https?:\/\//i.test(v), 'Enter a full link starting with https://').optional(),
  openingHoursText: z.string().trim().max(120).optional(),
  logoUrl: z.string().trim().max(3000000).refine((v) => v === '' || /^https?:\/\//i.test(v) || /^data:image\/(png|jpe?g|webp);base64,/i.test(v), 'Upload an image or enter a full https:// link.').optional(),
  heroImageUrl: z.string().trim().max(3000000).refine((v) => v === '' || /^https?:\/\//i.test(v) || /^data:image\/(png|jpe?g|webp);base64,/i.test(v), 'Upload an image or enter a full https:// link.').optional(),
  profileImageUrl: z.string().trim().max(3000000).refine((v) => v === '' || /^https?:\/\//i.test(v) || /^data:image\/(png|jpe?g|webp);base64,/i.test(v), 'Upload an image or enter a full https:// link.').optional(),
  backgroundImageUrl: z.string().trim().max(3000000).refine((v) => v === '' || /^https?:\/\//i.test(v) || /^data:image\/(png|jpe?g|webp);base64,/i.test(v), 'Upload an image or enter a full https:// link.').optional(),
  mapEmbedUrl: z.string().trim().max(500).refine((v) => v === '' || /^https?:\/\//i.test(v), 'Enter a full link starting with https://').optional(),

  smtpHost: z.string().trim().max(150).optional(),
  smtpPort: z.coerce.number().int().min(1).max(65535).optional(),
  smtpUser: z.string().trim().max(160).optional(),
  smtpPass: z.string().max(200).optional(),
  smtpFrom: z.string().trim().max(200).optional(),
  brevoApiKey: z.string().trim().max(200)
    .refine((v) => v === '' || v.startsWith('xkeysib-'),
      'This does not look like a Brevo API key. It must start with "xkeysib-" (Brevo → Settings → SMTP & API → API Keys). Do not paste the SMTP key (xsmtpsib-).')
    .optional(),
  notifyAdminEmail: z.string().trim().max(160).optional(),
  sendAdminBookingCopy: z.boolean().optional(),
}).strict();

// ── Full admin control schemas ─────────────────────────────────────────────
export const adminCreateUserSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().toLowerCase().email().max(160),
  phone: z.string().trim().max(30).optional().default(''),
  password: z.string().min(8).max(72),
  role: z.enum(['patient', 'admin']).default('patient'),
}).strict();

export const adminResetPasswordSchema = z.object({
  password: z.string().min(8).max(72),
}).strict();

export const adminAppointmentDetailsSchema = z.object({
  patientName: z.string().trim().min(2).max(100).optional(),
  patientEmail: z.string().trim().toLowerCase().email().max(160).optional(),
  patientPhone: z.string().trim().min(8).max(30).optional(),
  amount: z.coerce.number().min(0).max(1000000).optional(),
  notes: z.string().trim().max(1000).optional(),
  sessionType: z.enum(['online', 'clinic']).optional(),
}).strict().refine((v) => Object.keys(v).length > 0, 'Nothing to update.');

export const adminSupportUpdateSchema = z.object({
  status: z.enum(['open', 'in_progress', 'resolved']).optional(),
  reply: z.string().trim().min(2).max(3000).optional(),
  sendEmail: z.boolean().optional().default(true),
}).strict().refine((v) => v.status || v.reply, 'Nothing to update.');

export const adminBroadcastSchema = z.object({
  audience: z.enum(['patient', 'therapist', 'all']).default('patient'),
  subject: z.string().trim().min(3).max(150),
  message: z.string().trim().min(5).max(2000),
  sendEmail: z.boolean().optional().default(false),
}).strict();

const hhmm = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Use 24-hour time like 11:00 or 20:00.');
export const scheduleRuleSchema = z.object({
  therapistId: objectId,
  label: z.string().trim().min(2).max(100).default('Weekly schedule'),
  daysOfWeek: z.array(z.coerce.number().int().min(0).max(6)).min(1, 'Select at least one day.'),
  startTimeStr: hhmm,
  endTimeStr: hhmm,
  slotMinutes: z.coerce.number().int().min(15).max(240).default(40),
  breakMinutes: z.coerce.number().int().min(0).max(240).default(20),
  sessionType: z.enum(['online', 'clinic', 'both']).default('both'),
  weeksAhead: z.coerce.number().int().min(1).max(26).default(8),
  active: z.boolean().default(true),
}).strict().refine((v) => v.endTimeStr > v.startTimeStr, {
  message: 'End time must be after start time.', path: ['endTimeStr'],
});

export const scheduleRuleUpdateSchema = z.object({
  label: z.string().trim().min(2).max(100).optional(),
  daysOfWeek: z.array(z.coerce.number().int().min(0).max(6)).min(1).optional(),
  startTimeStr: hhmm.optional(),
  endTimeStr: hhmm.optional(),
  slotMinutes: z.coerce.number().int().min(15).max(240).optional(),
  breakMinutes: z.coerce.number().int().min(0).max(240).optional(),
  sessionType: z.enum(['online', 'clinic', 'both']).optional(),
  weeksAhead: z.coerce.number().int().min(1).max(26).optional(),
  active: z.boolean().optional(),
}).strict();

export const guestEmailOtpSchema = z.object({
  email: z.string().trim().toLowerCase().email('Please enter a valid email address.').max(160),
  name: z.string().trim().max(100).optional(),
}).strict();
