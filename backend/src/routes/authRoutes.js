const express = require('express');
const { 
  register, 
  login, 
  getPermissions,
  updateProfile,
  updatePassword
} = require('../controllers/authController');
const { protect } = require('../middleware/authMiddleware');

const router = express.Router();

router.post('/register', register);
router.post('/login', login);
router.get('/permissions', protect, getPermissions);
router.put('/profile', protect, updateProfile);
router.put('/password', protect, updatePassword);

module.exports = router;