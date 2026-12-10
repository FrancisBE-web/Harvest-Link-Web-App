import express from 'express';
import * as controller from './orders.controller.js';
import * as issuesController from '../coordinator/issues.controller.js';
import { protect } from '../../middlewares/auth.js';

const router = express.Router();

router.use(protect);

router.get('/me', controller.getMyOrders);
router.get('/:orderId', controller.getOrderById);
router.post('/:orderId/confirm-receipt', ordersController.confirmReceipt);

// Buyer reports issue on an order
router.post('/:orderId/issues', issuesController.createIssue);

export default router;