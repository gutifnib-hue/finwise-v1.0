const express = require('express');
const {
  getExpenses,
  getExpenseById,
  createExpense,
  updateExpense,
  deleteExpense,
  approveExpense,
  toggleActive,
  bulkDeleteExpenses,
  bulkUpdateStatus
} = require('../controllers/expenseController');
const { protect } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(protect);

router.get('/', getExpenses);
router.get('/:id', getExpenseById);
router.post('/', createExpense);
router.put('/:id', updateExpense);
router.delete('/:id', deleteExpense);
router.put('/:id/approve', approveExpense);
router.put('/:id/toggle-active', toggleActive);
router.post('/bulk-delete', bulkDeleteExpenses);
router.post('/bulk-status', bulkUpdateStatus);

module.exports = router;