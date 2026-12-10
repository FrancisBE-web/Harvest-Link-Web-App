import * as service from './orders.service.js';

export async function getMyOrders(req, res) {
  try {
    const orders = await service.getMyOrders(req.user.id, req.query);
    res.json({ success: true, data: orders });
  } catch (e) {
    res.status(500).json({ success: false, message: e.message });
  }
}

export async function getOrderById(req, res) {
  try {
    const order = await service.getOrderById(req.params.orderId, req.user.id);
    res.json({ success: true, data: order });
  } catch (e) {
    if (e.message === 'ORDER_NOT_FOUND')
      return res.status(404).json({ success: false, message: 'Order not found' });
    res.status(500).json({ success: false, message: e.message });
  }
}

export async function confirmDelivery(req, res) {
  try {
    const order = await service.confirmDelivery(req.params.orderId, req.user.id);
    res.json({ success: true, data: order });
  } catch (e) {
    if (e.message === 'ORDER_NOT_FOUND')
      return res.status(404).json({ success: false, message: 'Order not found' });
    if (e.message === 'ALREADY_DELIVERED')
      return res.status(400).json({ success: false, message: 'Already delivered' });
    if (e.message === 'CANNOT_CONFIRM_YET')
      return res.status(400).json({ success: false, message: 'Cannot confirm yet' });
    res.status(500).json({ success: false, message: e.message });
  }
}