import express from 'express';
import * as ordersController from './orders.controller.js';
import * as issuesController from '../coordinator/issues.controller.js';
import { protect } from '../../middlewares/auth.js';

const router = express.Router();

// All order routes need login

router.use(protect);

// GET /api/orders/me - Buyer views my reservations

router.get('/me', ordersController.getMyOrders);

// GET /api/orders/:orderId - Buyer views one order

router.get('/:orderId', ordersController.getOrderById);

// POST /api/orders/:orderId/confirm-receipt - Buyer confirms receipt

router.post('/:orderId/confirm-receipt', ordersController.confirmReceipt);

// POST /api/orders/:orderId/issues - Buyer reports issue on an order

router.post('/:orderId/issues', issuesController.createIssue);

export default router;