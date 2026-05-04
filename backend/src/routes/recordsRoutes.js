const express = require('express');
const {
  upload,
  getRecords,
  getRecordCategories,
  createRecord,
  updateRecord,
  deleteRecord,
  downloadRecord,
  archiveRecord,
  shareRecord,
  bulkDeleteRecords,
  bulkArchiveRecords
} = require('../controllers/recordsController');
const { protect } = require('../middleware/authMiddleware');

const router = express.Router();

// All routes require authentication
router.use(protect);

// Main routes
router.get('/', getRecords);
router.get('/categories', getRecordCategories);
router.post('/', upload.single('file'), createRecord);
router.put('/:id', upload.single('file'), updateRecord);
router.delete('/:id', deleteRecord);

// Action routes
router.get('/:id/download', downloadRecord);
router.put('/:id/archive', archiveRecord);
router.post('/:id/share', shareRecord);

// Bulk operations
router.post('/bulk-delete', bulkDeleteRecords);
router.post('/bulk-archive', bulkArchiveRecords);

module.exports = router;