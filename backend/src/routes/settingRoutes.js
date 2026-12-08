import { Router } from 'express';
import { getSettings, getAdminSettings, updateSettings, testEmailDelivery } from '../controllers/settingController.js';
import { protect } from '../middleware/authMiddleware.js';
import { requireRole } from '../middleware/roleMiddleware.js';
import { validate } from '../middleware/validateRequest.js';
import { settingsSchema } from '../validators/appointmentValidators.js';

const router = Router();
router.get('/', getSettings); // public: homepage, booking, checkout read non-secret clinic settings
router.get('/admin', protect, requireRole('admin'), getAdminSettings);
router.put('/', protect, requireRole('admin'), validate(settingsSchema), updateSettings);
router.post('/test-email', protect, requireRole('admin'), testEmailDelivery);
export default router;
