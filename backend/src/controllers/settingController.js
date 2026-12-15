import Setting from '../models/Setting.js';
import Therapist from '../models/Therapist.js';
import AuditLog from '../models/AuditLog.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { resetMailTransport, sendTestEmail } from '../services/notificationService.js';
import { ApiError } from '../utils/ApiError.js';
import { env } from '../config/env.js';
import { encryptSecret } from '../utils/secretBox.js';

const PUBLIC_FIELDS = [
  'easypaisaNumber', 'easypaisaTitle',
  'jazzcashNumber', 'jazzcashTitle',
  'raastIban', 'raastTitle', 'raastBankName',
  'adminWhatsapp',
  'clinicName', 'consultantName', 'consultantTitle',
  'clinicAddress', 'clinicMapUrl', 'supportEmail', 'supportPhone',
  'heroTitle', 'heroSubtitle',
  'currency', 'onlineFee', 'clinicFee', 'sessionDurationMinutes',
  'onlineEnabled', 'clinicEnabled', 'onlineLabel', 'clinicLabel',
  'onlineDescription', 'clinicDescription',
  'reservationHoldMinutes', 'minAdvanceBookingMinutes',
  'cancel24hDeductionPercent', 'cancel12to24hDeductionPercent', 'cancelUnder12hDeductionPercent',
  'services', 'faqs',
  'announcementEnabled', 'announcementText', 'heroBadgeText', 'heroPrimaryButtonText', 'heroSecondaryButtonText', 'navBookButtonText', 'trackButtonText', 'footerCtaText', 'footerAboutText', 'footerCopyrightText', 'aboutTitle', 'aboutBody', 'servicesTitle', 'servicesSubtitle', 'contactTitle', 'bookingTitle', 'primaryColor', 'accentColor',
  'facebookUrl', 'instagramUrl', 'youtubeUrl', 'linkedinUrl', 'tiktokUrl', 'xUrl', 'googleBusinessUrl', 'openingHoursText', 'mapEmbedUrl', 'logoUrl', 'heroImageUrl', 'profileImageUrl', 'backgroundImageUrl',
  'updatedAt',
].join(' ');

let cache = null;
let cacheAt = 0;
const TTL = 30_000;

export function clearSettingsCache() {
  cache = null;
  cacheAt = 0;
}

const loadPublic = async () => {
  if (cache && Date.now() - cacheAt < TTL) return cache;
  let doc = await Setting.findOne().select(PUBLIC_FIELDS).lean();
  if (!doc) {
    const created = await Setting.create({});
    doc = await Setting.findById(created._id).select(PUBLIC_FIELDS).lean();
  }
  cache = doc;
  cacheAt = Date.now();
  return doc;
};

// Public: homepage, booking, checkout, footer, FAQ read these non-secret clinic settings.
export const getSettings = asyncHandler(async (_req, res) => {
  res.set('Cache-Control', 'public, max-age=15');
  res.json({ success: true, settings: await loadPublic() });
});

// Admin-only: includes masked SMTP status (never returns raw smtpPass).
export const getAdminSettings = asyncHandler(async (_req, res) => {
  let doc = await Setting.findOne().select('+smtpPass +brevoApiKey').lean();
  if (!doc) doc = (await Setting.create({})).toObject();

  const hasDbPass = Boolean(doc.smtpPass);
  const hasEnvSmtp = Boolean(env.smtpHost && env.smtpUser && env.smtpPass);
  const { smtpPass: _omit, brevoApiKey: _omit2, ...safe } = doc;

  res.json({
    success: true,
    settings: {
      ...safe,
      hasSmtpPass: hasDbPass,
      hasBrevoApiKey: Boolean(doc.brevoApiKey),
      envSmtpConfigured: hasEnvSmtp,
      envSmtpUser: env.smtpUser ? env.smtpUser : '',
      envSmtpHost: env.smtpHost ? env.smtpHost : '',
    },
  });
});

// Admin only (validated by settingsSchema)
export const updateSettings = asyncHandler(async (req, res) => {
  const payload = { ...req.validated.body };
  // Never overwrite saved SMTP password with empty string unless explicitly clearing? Leave unchanged if blank.
  if (payload.smtpPass === '') delete payload.smtpPass;
  else if (payload.smtpPass) payload.smtpPass = encryptSecret(payload.smtpPass); // never store plain
  if (payload.brevoApiKey === '') delete payload.brevoApiKey;
  else if (payload.brevoApiKey) payload.brevoApiKey = encryptSecret(payload.brevoApiKey);

  let settings = await Setting.findOne().select('+smtpPass +brevoApiKey');
  if (!settings) settings = new Setting(payload);
  else settings.set(payload);
  await settings.save();

  clearSettingsCache();
  resetMailTransport();

  // Sync primary consultant's pricing / clinic address / name if admin updated them in Settings
  const therapistSync = {};
  if (payload.onlineFee !== undefined) therapistSync.onlineFee = payload.onlineFee;
  if (payload.clinicFee !== undefined) therapistSync.clinicFee = payload.clinicFee;
  if (payload.clinicAddress !== undefined) therapistSync.clinicAddress = payload.clinicAddress;
  if (payload.consultantName !== undefined) therapistSync.professionalName = payload.consultantName;
  if (Object.keys(therapistSync).length > 0) {
    const primary = await Therapist.findOne({ verificationStatus: 'approved' }).sort({ createdAt: 1 });
    if (primary) {
      Object.assign(primary, therapistSync);
      await primary.save();
    }
  }

  AuditLog.create({
    actorId: req.user._id,
    actorRole: req.user.role,
    action: 'settings.update',
    targetType: 'Setting',
    targetId: String(settings._id),
    metadata: { fields: Object.keys(req.validated.body) },
    ipAddress: req.ip,
  }).catch(() => {});

  const out = settings.toObject();
  const hasSmtpPass = Boolean(out.smtpPass);
  const hasBrevoApiKey = Boolean(out.brevoApiKey);
  delete out.smtpPass;
  delete out.brevoApiKey;

  res.json({
    success: true,
    message: 'Settings updated successfully!',
    settings: { ...out, hasSmtpPass, hasBrevoApiKey },
  });
});

export const testEmailDelivery = asyncHandler(async (req, res) => {
  const to = String(req.body?.to || req.user?.email || '').trim().toLowerCase();
  if (!to || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) {
    throw new ApiError(400, 'Please enter a valid recipient email address for the test.');
  }
  const result = await sendTestEmail(to);
  if (!result.ok) {
    const raw = String(result.error || '');
    let friendly;
    if (result.fallback || /not configured/i.test(raw)) {
      friendly = 'SMTP details are missing. Fill in SMTP Host, Username and App Password above, press Save, then test again.';
    } else if (/invalid login|username and password not accepted|EAUTH|535|BadCredentials/i.test(raw)) {
      friendly = 'Gmail rejected the login. This usually means the App Password is wrong or the normal Gmail password was used. Create a fresh 16-character App Password (Google Account → Security → App passwords), paste it above, Save, and test again.';
    } else if (/ETIMEDOUT|ECONNECTION|ECONNREFUSED|ENOTFOUND|EAI_AGAIN|timeout/i.test(raw)) {
      friendly = 'The server could not connect to the mail server. Check SMTP Host is smtp.gmail.com and Port is 587. If both are correct, the hosting provider may be blocking outgoing email ports.';
    } else if (/brevo|api.key|unauthorized|sender|not.*verif/i.test(raw)) {
      friendly = `Brevo rejected the email: ${raw}. Check the Brevo API key is correct and the sender email (SMTP Username / From) is verified in Brevo → Senders.`;
    } else if (/self.signed|certificate|TLS|SSL/i.test(raw)) {
      friendly = 'Secure connection to the mail server failed. Use Port 587 with smtp.gmail.com.';
    } else {
      friendly = `Email test failed: ${raw || 'unknown mail server error'}`;
    }
    throw new ApiError(502, friendly);
  }
  res.json({
    success: true,
    message: `Test email sent successfully to ${to}!`,
    messageId: result.messageId,
  });
});
