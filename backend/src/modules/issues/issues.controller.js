import * as service from './issues.service.js';

export async function createIssue(req, res) {
  try {
    const issue = await service.createIssue(req.params.orderId, req.user.id, req.body);
    res.status(201).json({ success: true, data: issue });
  } catch (e) {
    if (e.message === 'ORDER_NOT_FOUND')
      return res.status(404).json({ success: false, message: 'Order not found' });
    if (e.message === 'DESCRIPTION_REQUIRED')
      return res.status(400).json({ success: false, message: 'Description is required' });
    if (e.message === 'IMAGE_REQUIRED')
      return res.status(400).json({ success: false, message: 'Image is required' });
    res.status(400).json({ success: false, message: e.message });
  }
}

export async function getAllIssues(req, res) {
  try {
    const { issues, pagination } = await service.getAllIssues(req.query);
    res.json({ success: true, data: issues, pagination });
  } catch (e) {
    res.status(500).json({ success: false, message: e.message });
  }
}

export async function updateIssueStatus(req, res) {
  try {
    const issue = await service.updateIssueStatus(req.params.issueId, req.user.id, req.body);
    res.json({ success: true, data: issue });
  } catch (e) {
    if (e.message === 'ISSUE_NOT_FOUND')
      return res.status(404).json({ success: false, message: 'Issue not found' });
    if (e.message === 'INVALID_STATUS')
      return res.status(400).json({ success: false, message: 'Invalid status. Use OPEN, UNDER_REVIEW, RESOLVED, REJECTED' });
    // Prisma P2025 = record deleted between check and update
    if (e.code === 'P2025')
      return res.status(404).json({ success: false, message: 'Issue not found' });
    res.status(500).json({ success: false, message: e.message });
  }
}