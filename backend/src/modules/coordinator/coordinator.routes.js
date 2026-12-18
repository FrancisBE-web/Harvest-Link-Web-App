import express from 'express';
import * as coordinatorController from './coordinator.controller.js';
import * as issuesController from '../issues/issues.controller.js';
import { protect, authorize } from '../../middlewares/auth.js';

const router = express.Router();

// All coordinator routes need login + COORDINATOR role only
// There is NO ADMIN in UserRole enum
router.use(protect);
router.use(authorize('COORDINATOR'));

// GET /api/coordinator/dashboard
router.get('/dashboard', coordinatorController.getDashboard);

// GET /api/coordinator/batches
router.get('/batches', coordinatorController.getBatches);

// PATCH /api/coordinator/batches/:batchId/status
router.patch('/batches/:batchId/status', coordinatorController.updateBatchStatus);

// GET /api/coordinator/issues
router.get('/issues', issuesController.getAllIssues);

// PATCH /api/coordinator/issues/:issueId - CORRECT, no /status suffix
router.patch('/issues/:issueId', issuesController.updateIssueStatus);

export default router;