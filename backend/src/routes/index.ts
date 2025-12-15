import { Router } from 'express';
import { getShifts } from '../controllers/shiftController';
import { getStaffingRequirements, setStaffingRequirements } from '../controllers/staffingController';
import { createOrUpdateWish, getWishes, updateWish, bulkCreateWishes } from '../controllers/wishController';
import { assignSchedule, updateSchedule, bulkAssignSchedules } from '../controllers/planningController';
import { getSchedule } from '../controllers/scheduleController';
import { generateTokenEndpoint } from '../controllers/tokenController';
import { authMiddleware, adminMiddleware } from '../middleware/auth';

const router = Router();

// Public endpoint - generate tokens (no auth required)
// This must come BEFORE the global auth middleware
router.post('/auth/generate-token', generateTokenEndpoint);

// Apply auth middleware to all other routes
router.use(authMiddleware);

// Shift endpoints
router.get('/shifts', getShifts);

// Staffing Requirements endpoints
router.get('/shift-requirements/:date', getStaffingRequirements);
router.post('/shift-requirements/:date', setStaffingRequirements);

// Wishbook endpoints
router.put('/wishes', createOrUpdateWish);
router.get('/wishes', getWishes);
router.patch('/wishes/:wishId', updateWish);
router.post('/wishes/bulk', bulkCreateWishes);

// Planning endpoints
router.post('/planning/assign', adminMiddleware, assignSchedule);
router.patch('/planning/assign/:date', adminMiddleware, updateSchedule);
router.post('/planning/bulk-assign', adminMiddleware, bulkAssignSchedules);

// Schedule endpoints
router.get('/schedule/:date', getSchedule);

export default router;
