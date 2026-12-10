import * as service from './coordinator.service.js';

export async function getDashboard(req, res) {
  try {
    const data = await service.getDashboard();
    res.json({ success: true, data });
  } catch (e) {
    res.status(500).json({ success: false, message: e.message });
  }
}

export async function getBatches(req, res) {
  try {
    const { batches, pagination } = await service.getBatches(req.query);
    res.json({ success: true, data: batches, pagination });
  } catch (e) {
    res.status(500).json({ success: false, message: e.message });
  }
}

export async function updateBatchStatus(req, res) {
  try {
    const data = await service.updateBatchStatus(req.params.batchId, req.user.id, req.body);
    res.json({ success: true, data });
  } catch (e) {
    if (e.message === 'BATCH_NOT_FOUND')
      return res.status(404).json({ success: false, message: 'Batch not found' });
    if (e.message === 'INVALID_STATUS')
      return res.status(400).json({ success: false, message: 'Invalid status. Use OPEN, POOLED, IN_TRANSIT, DELIVERED, RELEASED' });
    if (e.code === 'P2025')
      return res.status(404).json({ success: false, message: 'Batch not found' });
    res.status(500).json({ success: false, message: e.message });
  }
}