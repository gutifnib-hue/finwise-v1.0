const express = require('express');
const {
  getIncomes,
  getIncomeById,
  createIncome,
  updateIncome,
  deleteIncome,
  approveIncome,
  toggleRecurring,
  toggleActive,
  bulkDeleteIncomes,
  bulkUpdateStatus
} = require('../controllers/incomeController');
const { protect } = require('../middleware/authMiddleware');

const router = express.Router();

// All routes require authentication
router.use(protect);

// Main routes
router.get('/', getIncomes);
router.get('/:id', getIncomeById);
router.post('/', createIncome);
router.put('/:id', updateIncome);
router.delete('/:id', deleteIncome);

// Action routes
router.put('/:id/approve', approveIncome);
router.put('/:id/toggle-recurring', toggleRecurring);
router.put('/:id/toggle-active', toggleActive);

// Bulk operations
router.post('/bulk-delete', bulkDeleteIncomes);
router.post('/bulk-status', bulkUpdateStatus);

module.exports = router;