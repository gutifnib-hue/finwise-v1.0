import React from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { Navigate } from 'react-router-dom';
import toast from 'react-hot-toast';

const PermissionGuard = ({ 
  children, 
  permission, 
  requireAll = false,
  permissions = [],
  redirectTo = '/dashboard',
  showToast = true 
}) => {
  const { hasPermission, user } = useAuth();

  // Admin has all permissions
  if (user?.is_admin) {
    return <>{children}</>;
  }

  // Check single permission
  if (permission) {
    const hasAccess = hasPermission(permission);
    if (!hasAccess && showToast) {
      toast.error('You do not have permission to access this feature');
    }
    return hasAccess ? <>{children}</> : <Navigate to={redirectTo} replace />;
  }

  // Check multiple permissions
  if (permissions.length > 0) {
    let hasAccess;
    if (requireAll) {
      hasAccess = permissions.every(p => hasPermission(p));
    } else {
      hasAccess = permissions.some(p => hasPermission(p));
    }
    
    if (!hasAccess && showToast) {
      toast.error('You do not have permission to access this feature');
    }
    return hasAccess ? <>{children}</> : <Navigate to={redirectTo} replace />;
  }

  return <>{children}</>;
};

// Component for conditionally showing UI elements based on permissions
export const Can = ({ children, permission, permissions = [], requireAll = false }) => {
  const { hasPermission, user } = useAuth();
  
  if (user?.is_admin) return <>{children}</>;
  
  if (permission) {
    return hasPermission(permission) ? <>{children}</> : null;
  }
  
  if (permissions.length > 0) {
    let hasAccess;
    if (requireAll) {
      hasAccess = permissions.every(p => hasPermission(p));
    } else {
      hasAccess = permissions.some(p => hasPermission(p));
    }
    return hasAccess ? <>{children}</> : null;
  }
  
  return null;
};

// Component for conditional rendering based on role
export const IfAdmin = ({ children }) => {
  const { user } = useAuth();
  return user?.is_admin ? <>{children}</> : null;
};

export const IfMember = ({ children }) => {
  const { user } = useAuth();
  return !user?.is_admin ? <>{children}</> : null;
};

export default PermissionGuard;