import { Router } from 'express';
import { protect, optionalProtect } from '../middleware/authMiddleware.js';
import { requireRole } from '../middleware/roleMiddleware.js';
import { validate } from '../middleware/validateRequest.js';
import { bookingLimiter, trackLimiter } from '../middleware/rateLimiters.js';
import { createAppointmentSchema, therapistStatusSchema, sessionDetailsSchema, adminRescheduleSchema, guestEmailOtpSchema } from '../validators/appointmentValidators.js';
import * as c from '../controllers/appointmentController.js';

const router = Router();

router.post('/guest-email-otp', bookingLimiter, validate(guestEmailOtpSchema), c.sendGuestEmailOtp);
router.post('/', bookingLimiter, optionalProtect, validate(createAppointmentSchema), c.createAppointment);
router.get('/mine', protect, requireRole('patient'), c.myAppointments);
router.get('/therapist', protect, requireRole('therapist'), c.therapistAppointments);

// Public status lookup — rate-limited, returns no personal data. Keep above /:id.
router.get('/track/:identifier', trackLimiter, c.trackAppointment);

router.get('/:id', optionalProtect, c.getAppointment);
router.patch('/:id/status', protect, requireRole('therapist'), validate(therapistStatusSchema), c.therapistUpdateStatus);
router.post('/:id/cancel', optionalProtect, c.cancelByPatient);
router.post('/:id/reschedule', optionalProtect, validate(adminRescheduleSchema), c.rescheduleByPatient);
router.put('/:id/session', protect, requireRole('therapist'), validate(sessionDetailsSchema), c.setSessionDetails);

export default router;
