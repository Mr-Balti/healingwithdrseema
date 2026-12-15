import 'dotenv/config';

export const isProd = process.env.NODE_ENV === 'production';

export const env = {
  // ── Core ────────────────────────────────────────────────────────────────────
  nodeEnv:          process.env.NODE_ENV || 'development',
  port:             Number(process.env.PORT) || 5000,
  clientUrl:        process.env.CLIENT_URL || 'http://localhost:5173',
  mongoUri:         process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/healingwithseema',
  jwtSecret:        process.env.JWT_SECRET,
  jwtExpiresIn:     process.env.JWT_EXPIRES_IN || '7d',
  encryptionKey:    process.env.ENCRYPTION_KEY || '',
  // In production cookies are always Secure (required for SameSite=None over HTTPS).
  cookieSecure:     process.env.COOKIE_SECURE === 'true' || process.env.NODE_ENV === 'production',
  // 'none' is needed only when frontend and API are on different sites. Use 'lax' when same-site.
  cookieSameSite:   process.env.COOKIE_SAME_SITE || (process.env.NODE_ENV === 'production' ? 'none' : 'lax'),
  googleClientId:   process.env.GOOGLE_CLIENT_ID || '',
  appleClientId:    process.env.APPLE_CLIENT_ID || '',
  cronSecret:       process.env.CRON_SECRET || '',
  uploadsDir:       process.env.UPLOADS_DIR || '',
  holdMinutes:      Number(process.env.RESERVATION_HOLD_MINUTES) || 15,
  cancelWindowHours:Number(process.env.CANCEL_WINDOW_HOURS) || 24,
  currency:         process.env.DEFAULT_CURRENCY || 'PKR',

  // ── Payment gateway ─────────────────────────────────────────────────────────
  paymentProvider:  process.env.PAYMENT_PROVIDER || 'mock',

  // JazzCash
  jazzcashMerchantId:    process.env.JAZZCASH_MERCHANT_ID || '',
  jazzcashPassword:      process.env.JAZZCASH_PASSWORD || '',
  jazzcashIntegritySalt: process.env.JAZZCASH_INTEGRITY_SALT || '',

  // Easypaisa
  easypaisaStoreId:  process.env.EASYPAISA_STORE_ID || '',
  easypaisaHashKey:  process.env.EASYPAISA_HASH_KEY || '',

  // Stripe
  stripeSecretKey:   process.env.STRIPE_SECRET_KEY || '',

  // ── SMTP / Email ─────────────────────────────────────────────────────────────
  smtpHost: process.env.SMTP_HOST || '',
  smtpPort: Number(process.env.SMTP_PORT) || 587,
  smtpUser: process.env.SMTP_USER || '',
  smtpPass: process.env.SMTP_PASS || '',
  smtpFrom: process.env.SMTP_FROM || 'Healing With Seema <no-reply@healingwithseema.com>',
};

// ── Startup guards ────────────────────────────────────────────────────────────

const WEAK_SECRETS = ['change_me', 'change_me_use_a_long_random_hex_string', 'dev-only-insecure-secret'];
if (!env.jwtSecret || WEAK_SECRETS.includes(env.jwtSecret) || env.jwtSecret.length < 16) {
  if (isProd) throw new Error('JWT_SECRET must be set to a strong random value (32+ chars) in production.');
  env.jwtSecret = 'dev-only-insecure-secret';
  console.warn('[env] ⚠️  JWT_SECRET not set — using an insecure development secret.');
} else if (isProd && env.jwtSecret.length < 32) {
  console.warn('[env] ⚠️  JWT_SECRET is shorter than 32 characters. Generate a longer one.');
}

if (isProd && !process.env.CLIENT_URL) {
  throw new Error('CLIENT_URL must be set in production (it is the CORS allow-list).');
}

if (!env.smtpHost || !env.smtpUser || !env.smtpPass) {
  console.warn('[env] ⚠️  SMTP credentials not fully set — emails will fall back to console logging.');
}

// Payment-provider guards
if (isProd && env.paymentProvider === 'mock') {
  console.warn('[env] ⚠️  PAYMENT_PROVIDER=mock in production — this must be changed before going live.');
}
if (env.paymentProvider === 'jazzcash') {
  if (!env.jazzcashMerchantId || !env.jazzcashPassword || !env.jazzcashIntegritySalt) {
    console.warn('[env] ⚠️  JazzCash provider selected but JAZZCASH_* credentials are incomplete.');
  }
}
if (env.paymentProvider === 'easypaisa') {
  if (!env.easypaisaStoreId || !env.easypaisaHashKey) {
    console.warn('[env] ⚠️  Easypaisa provider selected but EASYPAISA_* credentials are incomplete.');
  }
}
if (env.paymentProvider === 'stripe') {
  if (!env.stripeSecretKey) {
    console.warn('[env] ⚠️  Stripe provider selected but STRIPE_SECRET_KEY is not set.');
  }
}
