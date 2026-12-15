import { Router } from 'express';
import { validate } from '../middleware/validateRequest.js';
import { protect } from '../middleware/authMiddleware.js';
import { authLimiter, loginAccountLimiter } from '../middleware/rateLimiters.js';
import {
  sendOtpSchema, verifyOtpSchema, registerSchema,
  loginSchema, forgotSchema, resetSchema, profileSchema, changePasswordSchema, totpCodeSchema,
} from '../validators/authValidators.js';
import {
  sendSignupOtp, verifySignupOtp, register, login, logout, me, updateProfile,
  forgotPassword, resetPassword, socialLogin, googleLogin, appleAuth,
  changePassword, totpStatus, totpSetup, totpEnable, totpDisable,
} from '../controllers/authController.js';

const router = Router();

router.post('/send-otp', authLimiter, validate(sendOtpSchema), sendSignupOtp);
router.post('/verify-otp', authLimiter, validate(verifyOtpSchema), verifySignupOtp);
router.post('/register', authLimiter, validate(registerSchema), register);
router.post('/login', authLimiter, validate(loginSchema), loginAccountLimiter, login);
router.post('/google', authLimiter, googleLogin);
router.post('/apple', authLimiter, appleAuth);
router.post('/social-login', authLimiter, socialLogin); // permanently disabled (returns 410)
router.post('/logout', logout);
router.get('/me', protect, me);
router.patch('/profile', protect, validate(profileSchema), updateProfile);
router.post('/change-password', protect, authLimiter, validate(changePasswordSchema), changePassword);
router.get('/2fa/status', protect, totpStatus);
router.post('/2fa/setup', protect, authLimiter, totpSetup);
router.post('/2fa/enable', protect, authLimiter, validate(totpCodeSchema), totpEnable);
router.post('/2fa/disable', protect, authLimiter, validate(totpCodeSchema), totpDisable);
router.post('/forgot-password', authLimiter, validate(forgotSchema), forgotPassword);
router.post('/reset-password', authLimiter, validate(resetSchema), resetPassword);

export default router;
