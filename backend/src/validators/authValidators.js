import { z } from 'zod';

const password = z
  .string()
  .min(8, 'Password must be at least 8 characters.')
  .max(72, 'Password is too long.')
  .regex(/[A-Za-z]/, 'Password must include a letter.')
  .regex(/\d/, 'Password must include a number.');

export const phoneField = z
  .string()
  .trim()
  .min(8, 'Please enter a valid phone number.')
  .max(30, 'Phone number is too long.')
  .regex(/^[0-9+()\-\s]+$/, 'Phone number can only contain digits, +, -, (), and spaces.')
  .refine((val) => {
    const digits = val.replace(/\D/g, '');
    if (digits.length < 10 || digits.length > 15) return false;
    // Reject obvious dummy/repeated numbers like 0000000000 or 1111111111
    if (/^(\d)\1+$/.test(digits)) return false;
    if (digits === '1234567890' || digits === '0123456789') return false;
    // Pakistani mobile numbers starting with 03 must be 11 digits
    if (digits.startsWith('03') && digits.length !== 11) return false;
    // +92 3XX... must be 12 digits
    if (digits.startsWith('923') && digits.length !== 12) return false;
    return true;
  }, 'Please enter a valid active mobile number (e.g. 0300 1234567 or +92 300 1234567).');

export const sendOtpSchema = z.object({
  name: z.string().trim().min(2, 'Please enter your full name.').max(100),
  email: z.string().trim().toLowerCase().email('Please enter a valid email address.').max(160),
  phone: phoneField,
  password,
  accountType: z.string().optional().default('patient'),
});

export const verifyOtpSchema = z.object({
  email: z.string().trim().toLowerCase().email('Please enter a valid email address.').max(160),
  otp: z.string().trim().regex(/^\d{6}$/, 'Please enter the 6-digit verification code.'),
});

export const registerSchema = z.object({
  name: z.string().trim().min(2, 'Please enter your name.').max(100).optional(),
  email: z.string().trim().toLowerCase().email('Please enter a valid email.'),
  phone: phoneField.optional(),
  password: password.optional(),
  otp: z.string().trim().regex(/^\d{6}$/, 'Please enter the 6-digit email verification code.'),
  accountType: z.string().optional().default('patient'),
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email('Please enter a valid email.'),
  totpCode: z.string().trim().regex(/^\d{6}$/).optional(),
  password: z.string().min(1, 'Please enter your password.').max(72),
});

export const forgotSchema = z.object({ email: z.string().trim().toLowerCase().email('Please enter a valid email.') });

export const resetSchema = z.object({ token: z.string().min(10).max(200), password });

export const profileSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  phone: phoneField.optional(),
}).strict();

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1).max(72),
  newPassword: password,
}).strict();

export const totpCodeSchema = z.object({
  code: z.string().trim().regex(/^\d{6}$/, 'Enter the 6-digit code from your authenticator app.'),
}).strict();
