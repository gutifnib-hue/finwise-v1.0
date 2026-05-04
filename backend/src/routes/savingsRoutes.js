const express = require('express');
const {
  getSavings,
  getAvailableSavings,
  allocateSavings,
  addContribution,
  createSavings,
  updateSavings,
  deleteSavings,
  approveSavings,
  toggleActive,
  bulkDeleteSavings,
  bulkUpdateStatus
} = require('../controllers/savingsController');
const { protect } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(protect);

// Main routes
router.get('/', getSavings);
router.get('/available', getAvailableSavings);
router.post('/', createSavings);
router.put('/:id', updateSavings);
router.delete('/:id', deleteSavings);

// Action routes
router.post('/allocate', allocateSavings);
router.post('/:id/contribute', addContribution);
router.put('/:id/approve', approveSavings);
router.put('/:id/toggle-active', toggleActive);

// Bulk operations
router.post('/bulk-delete', bulkDeleteSavings);
router.post('/bulk-status', bulkUpdateStatus);

module.exports = router;