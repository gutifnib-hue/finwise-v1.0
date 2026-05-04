const express = require('express');
const {
  getRoles,
  getRoleById,
  createRole,
  updateRole,
  deleteRole,
  assignRoleToUser
} = require('../controllers/roleController');
const { protect, adminOnly } = require('../middleware/authMiddleware');

const router = express.Router();

// All routes require authentication
router.use(protect);

// GET roles - Available to users with addFamilyMembers permission (checked in controller)
router.get('/', getRoles);

// All other role management routes require admin
router.get('/:id', adminOnly, getRoleById);
router.post('/', adminOnly, createRole);
router.put('/:id', adminOnly, updateRole);
router.delete('/:id', adminOnly, deleteRole);
router.post('/assign', adminOnly, assignRoleToUser);

module.exports = router;