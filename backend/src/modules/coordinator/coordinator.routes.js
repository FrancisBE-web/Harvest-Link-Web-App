import express from 'express';
import * as controller from './coordinator.controller.js';
import * as issuesController from './issues.controller.js';
import { protect, authorize } from '../../middlewares/auth.js';
router.use(protect);
router.use(authorize('COORDINATOR', 'ADMIN'));

const router = express.Router();

router.use(protect);

router.get('/dashboard', controller.getDashboard);
router.get('/batches', controller.getBatches);
router.patch('/batches/:batchId/status', controller.updateBatchStatus);

router.get('/issues', issuesController.getAllIssues);
router.patch('/issues/:issueId/status', issuesController.updateIssueStatus);

export default router;