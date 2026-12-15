import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import dns from 'dns/promises';
import jwt from 'jsonwebtoken';
import { OAuth2Client } from 'google-auth-library';
import appleSignin from 'apple-signin-auth';
import User from '../models/User.js';
import PendingRegistration from '../models/PendingRegistration.js';
import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { sendPasswordResetEmail, sendSignupOtpEmail } from '../services/notificationService.js';
import { generateTotpSecret, verifyTotp, otpauthUrl } from '../utils/totp.js';
import { encryptSecret, decryptSecret } from '../utils/secretBox.js';

const SEVEN_DAYS = 7 * 24 * 60 * 60 * 1000;
const OTP_TTL_MS = 10 * 60 * 1000; // 10 minutes
const OTP_RESEND_COOLDOWN_MS = 30 * 1000; // 30 seconds
const OTP_MAX_ATTEMPTS = 5;

const BLOCKED_EMAIL_DOMAINS = new Set([
  'example.com', 'example.org', 'example.net', 'test.com', 'fake.com', 'invalid.com',
  'mailinator.com', 'guerrillamail.com', '10minutemail.com', 'tempmail.com', 'yopmail.com',
  'trashmail.com', 'throwawaymail.com', 'sharklasers.com', 'dispostable.com',
]);

const TWELVE_HOURS = 12 * 60 * 60 * 1000;
// Admin sessions are short-lived (12h); patients keep the configured length.
const sessionMs = (user) => (user?.role === 'admin' ? TWELVE_HOURS : SEVEN_DAYS);
const cookieOptions = (user) => ({
  httpOnly: true,
  secure: env.cookieSecure,
  sameSite: env.cookieSameSite,
  maxAge: sessionMs(user),
  path: '/',
});

const signToken = (user) =>
  jwt.sign({ sub: user._id.toString(), tv: user.tokenVersion || 0 }, env.jwtSecret, {
    algorithm: 'HS256',
    expiresIn: user.role === 'admin' ? '12h' : env.jwtExpiresIn,
  });

const setAuthCookie = (res, user) => {
  const token = signToken(user);
  res.cookie('token', token, cookieOptions(user));
  return token;
};

const sha256 = (v) => crypto.createHash('sha256').update(v).digest('hex');
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', 12);
const cleanName = (n, fallback) => String(n || fallback || 'User').trim().slice(0, 100) || 'User';

const respond = (res, user, status = 200) => {
  const token = setAuthCookie(res, user);
  res.status(status).json({ success: true, token, user: user.toSafe() });
};

/** Checks that the email domain is not disposable and actually has mail (MX) DNS records. */
async function assertDeliverableEmailDomain(email) {
  const domain = String(email).split('@')[1]?.toLowerCase() || '';
  if (!domain || !domain.includes('.') || BLOCKED_EMAIL_DOMAINS.has(domain)) {
    throw new ApiError(400, 'Please enter a real, active personal email address (disposable or test domains are not allowed).');
  }
  try {
    const mx = await Promise.race([
      dns.resolveMx(domain),
      new Promise((_, reject) => setTimeout(() => reject(Object.assign(new Error('timeout'), { code: 'ETIMEOUT' })), 3500)),
    ]);
    if (!Array.isArray(mx) || mx.length === 0) {
      throw new ApiError(400, 'This email domain does not exist or cannot receive emails. Please enter a valid email address.');
    }
  } catch (err) {
    if (err instanceof ApiError) throw err;
    if (['ENOTFOUND', 'ENODATA', 'ENXDOMAIN', 'ESERVFAIL'].includes(err?.code)) {
      throw new ApiError(400, 'This email domain does not exist. Please check your spelling and enter a valid email address.');
    }
    // Transient DNS timeout (e.g. offline/firewall) — fall back to actual SMTP verification
  }
}

/** Find-or-create for a provider that ALREADY proved ownership of a verified email. */
async function loginVerifiedSocial({ provider, providerId, email, name }) {
  let user = await User.findOne({ email });
  if (!user) {
    user = await User.create({
      name: cleanName(name, email.split('@')[0]),
      email,
      authProvider: provider,
      providerId,
      role: 'patient', // social sign-up can only ever create patients
      emailVerified: true,
      accountStatus: 'active',
    });
    return user;
  }
  if (user.accountStatus !== 'active') throw new ApiError(403, 'This account is not active. Please contact support.');
  if (!user.emailVerified) {
    await User.updateOne(
      { _id: user._id },
      { $unset: { passwordHash: 1, resetTokenHash: 1, resetTokenExpires: 1 }, $inc: { tokenVersion: 1 }, $set: { emailVerified: true } }
    );
    user = await User.findById(user._id);
  }
  if (!user.providerId) {
    user.providerId = providerId;
    await user.save();
  }
  return user;
}

// ── Signup Email OTP Verification ────────────────────────────────────────────

export const sendSignupOtp = asyncHandler(async (req, res) => {
  const { name, email, phone, password } = req.validated.body;

  if (await User.exists({ email })) {
    throw new ApiError(409, 'An account with this email already exists. Please log in instead.');
  }

  await assertDeliverableEmailDomain(email);

  const existingPending = await PendingRegistration.findOne({ email });
  if (existingPending && existingPending.lastSentAt && Date.now() - existingPending.lastSentAt.getTime() < OTP_RESEND_COOLDOWN_MS) {
    const waitSec = Math.ceil((OTP_RESEND_COOLDOWN_MS - (Date.now() - existingPending.lastSentAt.getTime())) / 1000);
    throw new ApiError(429, `Please wait ${waitSec} seconds before requesting another verification code.`);
  }

  const otp = String(crypto.randomInt(100000, 1000000));
  const passwordHash = await bcrypt.hash(password, 12);
  const otpHash = sha256(otp);
  const now = new Date();
  const expiresAt = new Date(Date.now() + OTP_TTL_MS);

  await PendingRegistration.findOneAndUpdate(
    { email },
    {
      $set: {
        name: cleanName(name),
        email,
        phone: String(phone).trim(),
        passwordHash,
        otpHash,
        attempts: 0,
        lastSentAt: now,
        expiresAt,
      },
      $inc: { resendCount: 1 },
    },
    { upsert: true, new: true }
  );

  const mailResult = await sendSignupOtpEmail(email, name, otp);
  if (!mailResult.ok) {
    await PendingRegistration.deleteOne({ email });
    if (mailResult.fallback) {
      throw new ApiError(503, 'Email verification service is currently unavailable. Please configure SMTP settings in Admin or contact support.');
    }
    throw new ApiError(400, 'Could not deliver verification code to this email address. Please ensure the email exists and is spelled correctly.');
  }

  res.json({
    success: true,
    message: `A 6-digit verification code has been sent to ${email}.`,
    expiresInSeconds: Math.floor(OTP_TTL_MS / 1000),
    resendCooldownSeconds: Math.floor(OTP_RESEND_COOLDOWN_MS / 1000),
  });
});

async function completeVerifiedRegistration(email, otp) {
  if (await User.exists({ email })) {
    await PendingRegistration.deleteOne({ email });
    throw new ApiError(409, 'An account with this email already exists.');
  }

  const pending = await PendingRegistration.findOne({ email });
  if (!pending) {
    throw new ApiError(400, 'No active verification request found for this email. Please request a new code.');
  }
  if (pending.expiresAt <= new Date()) {
    await PendingRegistration.deleteOne({ _id: pending._id });
    throw new ApiError(400, 'Verification code has expired. Please request a new code.');
  }
  if (pending.attempts >= OTP_MAX_ATTEMPTS) {
    await PendingRegistration.deleteOne({ _id: pending._id });
    throw new ApiError(429, 'Too many incorrect code attempts. Please request a new verification code.');
  }

  if (sha256(String(otp).trim()) !== pending.otpHash) {
    await PendingRegistration.updateOne({ _id: pending._id }, { $inc: { attempts: 1 } });
    const left = OTP_MAX_ATTEMPTS - (pending.attempts + 1);
    throw new ApiError(
      400,
      left > 0
        ? `Invalid verification code. ${left} attempt${left === 1 ? '' : 's'} remaining.`
        : 'Invalid verification code. Please request a new code.'
    );
  }

  const user = await User.create({
    name: pending.name,
    email: pending.email,
    phone: pending.phone,
    passwordHash: pending.passwordHash,
    role: 'patient', // public registration is strictly for patients
    emailVerified: true,
    accountStatus: 'active',
  });

  await PendingRegistration.deleteOne({ _id: pending._id });
  return user;
}

export const verifySignupOtp = asyncHandler(async (req, res) => {
  const { email, otp } = req.validated.body;
  const user = await completeVerifiedRegistration(email, otp);
  respond(res, user, 201);
});

// ── Register / login ─────────────────────────────────────────────────────────
export const register = asyncHandler(async (req, res) => {
  const { email, otp } = req.validated.body;
  const user = await completeVerifiedRegistration(email, otp);
  respond(res, user, 201);
});

export const login = asyncHandler(async (req, res) => {
  const { email, password, totpCode } = req.validated.body;
  const user = await User.findOne({ email }).select('+passwordHash +totpSecret');
  const ok = await bcrypt.compare(password, user?.passwordHash || DUMMY_HASH);
  if (!user || !user.passwordHash || !ok) throw new ApiError(401, 'Incorrect email or password.');
  if (user.accountStatus !== 'active') throw new ApiError(403, 'This account is not active. Please contact support.');
  if (user.totpEnabled) {
    if (!totpCode) throw new ApiError(401, 'Two-factor authentication code required. Enter the 6-digit code from your authenticator app.');
    if (!verifyTotp(decryptSecret(user.totpSecret), totpCode)) {
      throw new ApiError(401, 'Incorrect two-factor authentication code. Please try again.');
    }
  }
  respond(res, user);
});

// ── Admin two-factor authentication ──────────────────────────────────────────
export const totpStatus = asyncHandler(async (req, res) => {
  res.json({ success: true, totpEnabled: Boolean(req.user.totpEnabled) });
});

export const totpSetup = asyncHandler(async (req, res) => {
  if (req.user.role !== 'admin') throw new ApiError(403, 'Two-factor setup is for admin accounts.');
  const secret = generateTotpSecret();
  const user = await User.findById(req.user._id).select('+totpSecret');
  user.totpSecret = encryptSecret(secret);
  user.totpEnabled = false; // becomes true only after the first code verifies
  await user.save();
  res.json({ success: true, secret, otpauthUrl: otpauthUrl(secret, user.email) });
});

export const totpEnable = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id).select('+totpSecret');
  if (!user.totpSecret) throw new ApiError(400, 'Start two-factor setup first.');
  if (!verifyTotp(decryptSecret(user.totpSecret), req.validated.body.code)) {
    throw new ApiError(400, 'That code does not match. Check your authenticator app and try again.');
  }
  user.totpEnabled = true;
  await user.save();
  res.json({ success: true, totpEnabled: true, message: 'Two-factor authentication is now ON for your admin account.' });
});

export const totpDisable = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id).select('+totpSecret');
  if (!user.totpEnabled) throw new ApiError(400, 'Two-factor authentication is not enabled.');
  if (!verifyTotp(decryptSecret(user.totpSecret), req.validated.body.code)) {
    throw new ApiError(400, 'Enter a valid code to turn two-factor authentication off.');
  }
  user.totpEnabled = false;
  user.totpSecret = undefined;
  await user.save();
  res.json({ success: true, totpEnabled: false });
});

// ── Change password while logged in ──────────────────────────────────────────
export const changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.validated.body;
  const user = await User.findById(req.user._id).select('+passwordHash');
  if (!user.passwordHash) throw new ApiError(400, 'This account signs in with Google/Apple and has no password.');
  if (!(await bcrypt.compare(currentPassword, user.passwordHash))) {
    throw new ApiError(401, 'Current password is incorrect.');
  }
  user.passwordHash = await bcrypt.hash(newPassword, 12);
  user.tokenVersion = (user.tokenVersion || 0) + 1;
  await user.save();
  respond(res, user); // fresh token so this session stays logged in
});

// ── Google ───────────────────────────────────────────────────────────────────
let googleClient = null;
const isJwt = (t) => /^[\w-]+\.[\w-]+\.[\w-]+$/.test(t);

async function verifyGoogleToken(token) {
  if (isJwt(token)) {
    googleClient ||= new OAuth2Client(env.googleClientId);
    const ticket = await googleClient.verifyIdToken({ idToken: token, audience: env.googleClientId });
    const p = ticket.getPayload();
    return { sub: p.sub, email: p.email, emailVerified: p.email_verified === true, name: p.name || p.given_name };
  }
  const signal = AbortSignal.timeout(6000);
  const info = await fetch(`https://oauth2.googleapis.com/tokeninfo?access_token=${encodeURIComponent(token)}`, { signal });
  if (!info.ok) throw new Error('tokeninfo rejected token');
  const t = await info.json();
  if (t.aud !== env.googleClientId && t.azp !== env.googleClientId) throw new Error('token was issued to a different app');
  if (Number(t.expires_in) <= 0) throw new Error('token expired');
  let name;
  try {
    const u = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', { headers: { Authorization: `Bearer ${token}` }, signal });
    if (u.ok) name = (await u.json()).name;
  } catch { /* name is optional */ }
  return { sub: t.sub, email: t.email, emailVerified: t.email_verified === true || t.email_verified === 'true', name };
}

export const googleLogin = asyncHandler(async (req, res) => {
  const credential = req.body?.credential;
  if (typeof credential !== 'string' || credential.length < 20 || credential.length > 4096) {
    throw new ApiError(400, 'Google credential token is required.');
  }
  if (!env.googleClientId) throw new ApiError(503, 'Google sign-in is not configured on the server.');

  let g;
  try {
    g = await verifyGoogleToken(credential);
  } catch {
    throw new ApiError(401, 'Invalid or expired Google token. Please try signing in again.');
  }
  if (!g.email || !g.emailVerified) throw new ApiError(401, 'Your Google email address is not verified.');

  const user = await loginVerifiedSocial({
    provider: 'google',
    providerId: g.sub,
    email: g.email.trim().toLowerCase(),
    name: g.name,
  });
  respond(res, user);
});

// ── Apple ────────────────────────────────────────────────────────────────────
export const appleAuth = asyncHandler(async (req, res) => {
  const { id_token: idToken, name } = req.body || {};
  if (typeof idToken !== 'string' || idToken.length < 20 || idToken.length > 8192) {
    throw new ApiError(400, 'Apple ID token is required.');
  }
  if (!env.appleClientId) throw new ApiError(503, 'Apple sign-in is not configured on the server.');

  let apple;
  try {
    apple = await appleSignin.verifyIdToken(idToken, { audience: env.appleClientId });
  } catch {
    throw new ApiError(401, 'Invalid or expired Apple token.');
  }
  const verified = apple.email_verified === true || apple.email_verified === 'true';
  if (!apple.email || !verified) throw new ApiError(401, 'Your Apple email address is not verified.');

  const user = await loginVerifiedSocial({
    provider: 'apple',
    providerId: apple.sub,
    email: apple.email.trim().toLowerCase(),
    name,
  });
  respond(res, user);
});

export const socialLogin = (_req, res) => {
  res.status(410).json({ success: false, message: 'This sign-in method is no longer available.' });
};

// ── Session ──────────────────────────────────────────────────────────────────
export const logout = (_req, res) => {
  res.clearCookie('token', { ...cookieOptions(), maxAge: undefined });
  res.json({ success: true });
};

export const me = asyncHandler(async (req, res) => {
  res.json({ success: true, user: req.user.toSafe() });
});

export const updateProfile = asyncHandler(async (req, res) => {
  Object.assign(req.user, req.validated.body);
  await req.user.save();
  res.json({ success: true, user: req.user.toSafe() });
});

// ── Password reset ───────────────────────────────────────────────────────────
export const forgotPassword = asyncHandler(async (req, res) => {
  const { email } = req.validated.body;
  const user = await User.findOne({ email });
  if (user && user.accountStatus === 'active') {
    const token = crypto.randomBytes(32).toString('hex');
    user.resetTokenHash = sha256(token);
    user.resetTokenExpires = new Date(Date.now() + 30 * 60 * 1000);
    await user.save();
    const sending = sendPasswordResetEmail(user.email, `${env.clientUrl.replace(/\/$/, '')}/reset-password?token=${token}`)
      .catch((e) => console.error('[auth] reset email failed:', e.message));
    if (process.env.VERCEL) await sending;
  }
  res.json({ success: true, message: 'If that email is registered, a reset link has been sent.' });
});

export const resetPassword = asyncHandler(async (req, res) => {
  const { token, password } = req.validated.body;
  const user = await User.findOne({
    resetTokenHash: sha256(token),
    resetTokenExpires: { $gt: new Date() },
  }).select('+passwordHash +resetTokenHash +resetTokenExpires');
  if (!user) throw new ApiError(400, 'This reset link is invalid or has expired.');
  user.passwordHash = await bcrypt.hash(password, 12);
  user.resetTokenHash = undefined;
  user.resetTokenExpires = undefined;
  user.tokenVersion = (user.tokenVersion || 0) + 1;
  await user.save();
  res.json({ success: true, message: 'Password updated. You can log in now.' });
});
