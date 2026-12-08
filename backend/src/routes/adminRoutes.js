import { Router } from 'express';
import { protect } from '../middleware/authMiddleware.js';
import { requireRole } from '../middleware/roleMiddleware.js';
import { validate } from '../middleware/validateRequest.js';
import { uploadImage } from '../middleware/uploadMiddleware.js';
import { verificationSchema } from '../validators/therapistValidators.js';
import {
  adminAppointmentUpdateSchema,
  adminRescheduleSchema,
  adminManualAppointmentSchema,
  decisionSchema,
  userStatusSchema,
  adminUserUpdateSchema,
  adminGenerateAvailabilitySchema,
  adminBulkAvailabilitySchema,
  adminUpdateSlotSchema,
  adminTherapistUpdateSchema,
  adminTherapistCreateSchema,
} from '../validators/appointmentValidators.js';
import * as c from '../controllers/adminController.js';

const router = Router();
router.use(protect, requireRole('admin'));

router.get('/stats', c.stats);

// Users
router.get('/users', c.listUsers);
router.patch('/users/:id/status', validate(userStatusSchema), c.setUserStatus);
router.patch('/users/:id', validate(adminUserUpdateSchema), c.updateUser);

// Therapists
router.get('/therapists', c.listTherapists);
router.post('/therapists', validate(adminTherapistCreateSchema), c.createTherapist);
router.patch('/therapists/:id', validate(adminTherapistUpdateSchema), c.updateTherapist);
router.patch('/therapists/:id/verification', validate(verificationSchema), c.setVerification);

// Schedule & Slots
router.get('/availability', c.listAvailability);
router.post('/availability/generate', validate(adminGenerateAvailabilitySchema), c.generateAvailability);
router.patch('/availability/bulk', validate(adminBulkAvailabilitySchema), c.bulkUpdateAvailability);
router.patch('/availability/:id', validate(adminUpdateSlotSchema), c.updateAvailabilitySlot);
router.delete('/availability/:id', c.deleteAvailabilitySlot);

// Appointments
router.get('/appointments', c.listAppointments);
router.post('/appointments', validate(adminManualAppointmentSchema), c.createManualAppointment);
router.patch('/appointments/:id', validate(adminAppointmentUpdateSchema), c.updateAppointmentStatus);
router.post('/appointments/:id/reschedule', validate(adminRescheduleSchema), c.rescheduleAppointment);

// Payments & Refunds
router.get('/payments', c.listPayments);
router.patch('/payments/:id', validate(decisionSchema), c.decidePayment);
router.get('/refunds', c.listRefunds);
router.patch('/refunds/:id', ...uploadImage('receipt', 'refund'), validate(decisionSchema), c.decideRefund);

// Logs & Support
router.get('/audit-logs', c.auditLogs);
router.get('/support', c.supportRequests);

export default router;
