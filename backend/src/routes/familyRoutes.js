const express = require('express');
const {
  getFamilyMembers,
  addFamilyMember,
  updateFamilyMember,
  deleteFamilyMember,
  resetMemberPassword,
  toggleMemberStatus
} = require('../controllers/familyController');
const { protect, adminOnly, requirePermission } = require('../middleware/authMiddleware');

const router = express.Router();

// All routes require authentication
router.use(protect);

// GET - View family members (temporarily allow authenticated users for testing)
router.get('/members', getFamilyMembers);

// POST - Add family member (requires addFamilyMembers permission)
router.post('/members', requirePermission('addFamilyMembers'), addFamilyMember);

// PUT - Update family member (requires editFamilyMembers permission)
router.put('/members/:id', requirePermission('editFamilyMembers'), updateFamilyMember);

// DELETE - Delete family member (requires deleteFamilyMembers permission)
router.delete('/members/:id', requirePermission('deleteFamilyMembers'), deleteFamilyMember);

// POST - Reset member password (requires editFamilyMembers permission)
router.post('/members/:id/reset-password', requirePermission('editFamilyMembers'), resetMemberPassword);

// PUT - Toggle member status (requires editFamilyMembers permission)
router.put('/members/:id/status', requirePermission('editFamilyMembers'), toggleMemberStatus);

module.exports = router;