import React from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { 
  LayoutDashboard, 
  DollarSign, 
  TrendingDown, 
  PiggyBank, 
  Target, 
  FolderKanban, 
  Users, 
  Settings,
  LogOut,
  X,
  ChevronLeft,
  ChevronRight
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import usePermission from '../../hooks/usePermission';

const Sidebar = ({ isCollapsed, onToggle, onCloseMobile }) => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  
  // Get permission checks for regular pages
  const { 
    canViewOwnIncome,
    canViewOwnExpenses,
    canViewOwnSavings,
    canViewRecords,
    canViewPlanning  // Add this function
  } = usePermission();

  // Check if user is admin for admin-only pages
  const isAdmin = user?.is_admin;

  const handleLogout = () => {
    logout();
    navigate('/login');
    if (onCloseMobile) onCloseMobile();
  };

  const handleNavClick = () => {
    if (window.innerWidth < 1024 && onCloseMobile) {
      onCloseMobile();
    }
  };

  // Navigation items with permission checks
  const navItems = [
    { 
      path: '/dashboard', 
      label: 'Dashboard', 
      icon: LayoutDashboard, 
      permission: null,
      adminOnly: false
    },
    { 
      path: '/income', 
      label: 'Income', 
      icon: DollarSign, 
      permission: canViewOwnIncome,
      adminOnly: false
    },
    { 
      path: '/expenses', 
      label: 'Expenses', 
      icon: TrendingDown, 
      permission: canViewOwnExpenses,
      adminOnly: false
    },
    { 
      path: '/savings', 
      label: 'Savings', 
      icon: PiggyBank, 
      permission: canViewOwnSavings,
      adminOnly: false
    },
    { 
      path: '/planning', 
      label: 'Planning', 
      icon: Target, 
      permission: canViewPlanning,  // Use the correct permission check
      adminOnly: false
    },
    { 
      path: '/records', 
      label: 'Records', 
      icon: FolderKanban, 
      permission: canViewRecords,
      adminOnly: false
    },
    { 
      path: '/family', 
      label: 'Family', 
      icon: Users, 
      permission: null,
      adminOnly: true
    },
    { 
      path: '/settings', 
      label: 'Settings', 
      icon: Settings, 
      permission: null,
      adminOnly: true
    },
  ];

  // Filter navigation items based on permissions and admin status
  const visibleItems = navItems.filter(item => {
    // Admin sees everything
    if (isAdmin) return true;
    // If admin-only item, hide for non-admin
    if (item.adminOnly) return false;
    // If no permission required, show
    if (!item.permission) return true;
    // Check permission
    return item.permission();
  });

  return (
    <aside className={`fixed left-0 top-0 h-full bg-white dark:bg-[#111111] border-r border-gray-200 dark:border-white/10 transition-all duration-300 z-50 flex flex-col ${isCollapsed ? 'w-20' : 'w-64'}`}>
      {/* Logo and Close Button for Mobile */}
      <div className={`h-16 flex items-center ${isCollapsed ? 'justify-center' : 'justify-between px-6'} border-b border-gray-200 dark:border-white/10`}>
        {!isCollapsed ? (
          <>
            <h1 className="text-2xl font-bold bg-gradient-to-r from-primary-500 to-primary-700 bg-clip-text text-transparent">
              Finwise
            </h1>
            <button 
              onClick={onCloseMobile}
              className="lg:hidden p-1 rounded-lg hover:bg-gray-100 dark:hover:bg-white/10 transition-colors"
              aria-label="Close menu"
            >
              <X size={20} />
            </button>
          </>
        ) : (
          <>
            <span className="text-2xl font-bold text-primary-500">F</span>
            <button 
              onClick={onCloseMobile}
              className="lg:hidden p-1 rounded-lg hover:bg-gray-100 dark:hover:bg-white/10 transition-colors"
              aria-label="Close menu"
            >
              <X size={20} />
            </button>
          </>
        )}
      </div>

      {/* Navigation */}
      <nav className="flex-1 py-6 px-3 space-y-1 overflow-y-auto">
        {visibleItems.map((item) => (
          <NavLink
            key={item.path}
            to={item.path}
            onClick={handleNavClick}
            className={({ isActive }) => `
              flex items-center gap-3 px-3 py-3 rounded-xl transition-all duration-200 group
              ${isActive 
                ? 'bg-primary-50 dark:bg-primary-500/20 text-primary-600 dark:text-primary-400' 
                : 'text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-white/5'
              }
              ${isCollapsed ? 'justify-center' : ''}
            `}
            title={isCollapsed ? item.label : ''}
          >
            <item.icon size={20} className="flex-shrink-0" />
            {!isCollapsed && <span className="text-sm font-medium">{item.label}</span>}
          </NavLink>
        ))}
      </nav>

      {/* User Profile Section - Fixed position at bottom */}
      <div className={`border-t border-gray-200 dark:border-white/10 ${isCollapsed ? 'p-3' : 'p-4'}`}>
        {/* Profile Info */}
        <div className={`flex items-center gap-3 ${isCollapsed ? 'justify-center' : ''} mb-3`}>
          <div className="relative">
            <div className="w-10 h-10 rounded-full bg-gradient-to-r from-primary-500 to-primary-600 flex items-center justify-center text-white font-semibold shadow-lg">
              {user?.full_name?.charAt(0).toUpperCase() || 'U'}
            </div>
            {isAdmin && (
              <div className="absolute -bottom-1 -right-1 w-4 h-4 bg-yellow-500 rounded-full border-2 border-white dark:border-[#111111]"></div>
            )}
          </div>
          {!isCollapsed && (
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium truncate">{user?.full_name}</p>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                {isAdmin ? (
                  <span className="text-yellow-600 dark:text-yellow-400 font-medium">Administrator</span>
                ) : (
                  'Member'
                )}
              </p>
            </div>
          )}
        </div>
        
        {/* Logout Button - Always visible */}
        <button
          onClick={handleLogout}
          className={`w-full flex items-center gap-3 px-3 py-2 rounded-xl text-red-600 hover:bg-red-50 dark:hover:bg-red-500/10 transition-all duration-200 ${isCollapsed ? 'justify-center' : ''}`}
          title={isCollapsed ? 'Logout' : ''}
        >
          <LogOut size={18} className="flex-shrink-0" />
          {!isCollapsed && <span className="text-sm">Logout</span>}
        </button>
      </div>

      {/* Collapse Toggle Button - Only visible on large screens */}
      {/* {window.innerWidth >= 1024 && (
        <button
          onClick={onToggle}
          className="absolute -right-3 top-20 w-6 h-6 bg-white dark:bg-[#111111] border border-gray-200 dark:border-white/10 rounded-full flex items-center justify-center shadow-md hover:shadow-lg transition-all duration-200 z-50 hover:bg-gray-50 dark:hover:bg-white/10"
          aria-label={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          {isCollapsed ? <ChevronRight size={14} /> : <ChevronLeft size={14} />}
        </button>
      )} */}
    </aside>
  );
};

export default Sidebar;