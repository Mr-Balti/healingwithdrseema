import dns from 'dns/promises';
import { ApiError } from './ApiError.js';

const BLOCKED_EMAIL_DOMAINS = new Set([
  'example.com', 'example.org', 'example.net', 'test.com', 'fake.com', 'invalid.com',
  'mailinator.com', 'guerrillamail.com', '10minutemail.com', 'tempmail.com', 'yopmail.com',
  'trashmail.com', 'throwawaymail.com', 'sharklasers.com', 'dispostable.com',
]);

/** Checks that the email domain is not disposable and actually has mail (MX) DNS records. */
export async function assertDeliverableEmailDomain(email) {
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
    // Transient DNS timeout — fall back to actual SMTP/OTP verification.
  }
}
