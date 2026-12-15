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
  adminCreateUserSchema,
  adminResetPasswordSchema,
  adminAppointmentDetailsSchema,
  adminSupportUpdateSchema,
  adminBroadcastSchema,
  scheduleRuleSchema,
  scheduleRuleUpdateSchema,
} from '../validators/appointmentValidators.js';
import * as c from '../controllers/adminController.js';

const router = Router();
router.use(protect, requireRole('admin'));

router.get('/stats', c.stats);

// Users
router.get('/users', c.listUsers);
router.post('/users', validate(adminCreateUserSchema), c.createUser);
router.delete('/users/:id', c.deleteUser);
router.post('/users/:id/force-logout', c.forceLogoutUser);
router.post('/users/:id/reset-password', validate(adminResetPasswordSchema), c.resetUserPassword);
router.patch('/users/:id/status', validate(userStatusSchema), c.setUserStatus);
router.patch('/users/:id', validate(adminUserUpdateSchema), c.updateUser);

// Therapists
router.get('/therapists', c.listTherapists);
router.post('/therapists', validate(adminTherapistCreateSchema), c.createTherapist);
router.patch('/therapists/:id', validate(adminTherapistUpdateSchema), c.updateTherapist);
router.patch('/therapists/:id/verification', validate(verificationSchema), c.setVerification);
router.delete('/therapists/:id', c.deleteTherapist);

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
router.patch('/appointments/:id/details', validate(adminAppointmentDetailsSchema), c.updateAppointmentDetails);
router.delete('/appointments/:id', c.deleteAppointment);

// Payments & Refunds
router.get('/payments', c.listPayments);
router.patch('/payments/:id', validate(decisionSchema), c.decidePayment);
router.delete('/payments/:id', c.deletePayment);
router.get('/refunds', c.listRefunds);
router.patch('/refunds/:id', ...uploadImage('receipt', 'refund'), validate(decisionSchema), c.decideRefund);

// Logs & Support
router.get('/audit-logs', c.auditLogs);
router.get('/support', c.supportRequests);
router.patch('/support/:id', validate(adminSupportUpdateSchema), c.updateSupportRequest);
router.delete('/support/:id', c.deleteSupportRequest);
router.post('/broadcast', validate(adminBroadcastSchema), c.broadcast);
router.get('/export/:type', c.exportCsv);
router.get('/schedule-rules', c.listScheduleRules);
router.post('/schedule-rules', validate(scheduleRuleSchema), c.createScheduleRule);
router.patch('/schedule-rules/:id', validate(scheduleRuleUpdateSchema), c.updateScheduleRule);
router.delete('/schedule-rules/:id', c.deleteScheduleRule);
router.post('/schedule-rules/:id/generate', c.generateScheduleRule);

export default router;
