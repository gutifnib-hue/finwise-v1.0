const jwt = require('jsonwebtoken');
const supabase = require('../utils/supabaseClient');

const protect = async (req, res, next) => {
  try {
    let token;

    if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
      token = req.headers.authorization.split(' ')[1];
    }

    if (!token) {
      console.log('No token provided');
      return res.status(401).json({ error: 'Not authorized, no token' });
    }

    try {
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      req.user = decoded;
      console.log('User authenticated:', { id: req.user.id, is_admin: req.user.is_admin });
      next();
    } catch (error) {
      console.log('Invalid token:', error.message);
      return res.status(401).json({ error: 'Not authorized, invalid token' });
    }
  } catch (error) {
    console.error('Auth middleware error:', error);
    res.status(500).json({ error: 'Server error' });
  }
};

const adminOnly = (req, res, next) => {
  if (!req.user.is_admin) {
    console.log('Admin only access denied for user:', req.user.id);
    return res.status(403).json({ error: 'Access denied. Admin only.' });
  }
  next();
};

// Require specific permission (works for both admin and members with permission)
const requirePermission = (permissionName) => {
  return async (req, res, next) => {
    try {
      console.log(`Checking permission: ${permissionName} for user:`, req.user.id);
      
      // Admin has all permissions
      if (req.user.is_admin) {
        console.log('User is admin, granting access');
        return next();
      }
      
      const userId = req.user.id;
      const { data: user, error: userError } = await supabase
        .from('users')
        .select('role_id')
        .eq('id', userId)
        .single();
      
      if (userError || !user?.role_id) {
        console.log('No role assigned to user');
        return res.status(403).json({ error: 'Permission denied. No role assigned.' });
      }
      
      console.log('User role_id:', user.role_id);
      
      const { data: permissions, error: permError } = await supabase
        .from('role_permissions')
        .select('permissions(name)')
        .eq('role_id', user.role_id);
      
      if (permError) {
        console.error('Permission fetch error:', permError);
        throw permError;
      }
      
      const hasPermission = permissions?.some(p => p.permissions?.name === permissionName);
      console.log(`Has permission ${permissionName}:`, hasPermission);
      
      if (!hasPermission) {
        return res.status(403).json({ error: `Permission denied. Requires ${permissionName} permission.` });
      }
      
      next();
    } catch (error) {
      console.error('Permission check error:', error);
      res.status(500).json({ error: 'Server error' });
    }
  };
};

module.exports = { protect, adminOnly, requirePermission };