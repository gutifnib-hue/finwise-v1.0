const express = require('express');
const {
  getSavings,
  createSavings,
  updateSavings,
  deleteSavings,
  addContribution,
  approveSavings,
  toggleActive,
  bulkDeleteSavings,
  bulkUpdateStatus
} = require('../controllers/savingsController');
const { protect } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(protect);

router.get('/', getSavings);
router.post('/', createSavings);
router.put('/:id', updateSavings);
router.delete('/:id', deleteSavings);
router.post('/:id/contribute', addContribution);
router.put('/:id/approve', approveSavings);
router.put('/:id/toggle-active', toggleActive);
router.post('/bulk-delete', bulkDeleteSavings);
router.post('/bulk-status', bulkUpdateStatus);

module.exports = router;