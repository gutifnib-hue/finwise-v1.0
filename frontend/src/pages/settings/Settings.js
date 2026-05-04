import React, { useState, useEffect } from 'react';
import { 
  Settings, 
  Moon, 
  Sun, 
  Download, 
  Shield, 
  Tag, 
  User, 
  Bell, 
  Database,
  Plus,
  Trash2,
  Edit2,
  X,
  Check,
  Save,
  RefreshCw,
  Eye,
  EyeOff,
  Home,
  Calendar,
  Mail,
  Lock,
  AlertCircle,
  Key,
  UserCheck,
  Activity,
  Zap,
  Globe,
  Smartphone,
  Award,
  ChevronRight,
  LogOut
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import axios from 'axios';
import toast from 'react-hot-toast';
import RoleManagement from './RoleManagement';

const API_URL = 'http://localhost:5000/api';

const SettingsPage = () => {
  const { user, token, logout } = useAuth();
  const [isDark, setIsDark] = useState(() => {
    const saved = localStorage.getItem('theme');
    return saved === 'dark';
  });
  const [activeTab, setActiveTab] = useState('general');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  
  // Profile state
  const [profileForm, setProfileForm] = useState({
    full_name: user?.full_name || '',
    email: user?.email || ''
  });
  
  // Password state with strength validation
  const [passwordForm, setPasswordForm] = useState({
    current_password: '',
    new_password: '',
    confirm_password: ''
  });
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [passwordStrength, setPasswordStrength] = useState({ score: 0, message: '', color: '', strength: 0 });
  
  // Categories state
  const [incomeCategories, setIncomeCategories] = useState([]);
  const [expenseCategories, setExpenseCategories] = useState([]);
  const [showCategoryModal, setShowCategoryModal] = useState(false);
  const [editingCategory, setEditingCategory] = useState(null);
  const [categoryForm, setCategoryForm] = useState({ name: '', type: 'income' });
  
  // Notification preferences
  const [notificationPrefs, setNotificationPrefs] = useState({
    email_notifications: true,
    push_notifications: true,
    transaction_alerts: true,
    approval_alerts: true,
    reminder_alerts: true,
    marketing_emails: false
  });
  const [notificationLoading, setNotificationLoading] = useState(false);

  // Admin check - Settings page is admin only
  const isAdmin = user?.is_admin;

  // Password strength checker
  const checkPasswordStrength = (password) => {
    let score = 0;
    let message = '';
    let color = '';
    
    if (password.length >= 8) score++;
    if (password.length >= 12) score++;
    if (/[A-Z]/.test(password)) score++;
    if (/[0-9]/.test(password)) score++;
    if (/[^A-Za-z0-9]/.test(password)) score++;
    
    if (score === 0 && password.length > 0) {
      message = 'Very Weak';
      color = 'text-red-500';
    } else if (score <= 2) {
      message = 'Weak';
      color = 'text-orange-500';
    } else if (score <= 3) {
      message = 'Fair';
      color = 'text-yellow-500';
    } else if (score <= 4) {
      message = 'Good';
      color = 'text-blue-500';
    } else {
      message = 'Strong';
      color = 'text-green-500';
    }
    
    return { score, message, color, strength: (score / 5) * 100 };
  };

  const handlePasswordChange = (e) => {
    const newPassword = e.target.value;
    setPasswordForm({ ...passwordForm, new_password: newPassword });
    setPasswordStrength(checkPasswordStrength(newPassword));
  };

  // Fetch categories
  useEffect(() => {
    if (isAdmin) {
      fetchCategories();
      fetchNotificationPreferences();
    }
  }, [isAdmin]);

  const fetchCategories = async () => {
    try {
      const response = await axios.get(`${API_URL}/categories`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setIncomeCategories(response.data.income || []);
      setExpenseCategories(response.data.expense || []);
    } catch (error) {
      console.error('Error fetching categories:', error);
    }
  };

  const fetchNotificationPreferences = async () => {
    try {
      const response = await axios.get(`${API_URL}/notifications/preferences`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (response.data.preferences) {
        setNotificationPrefs(response.data.preferences);
      }
    } catch (error) {
      console.error('Error fetching notification preferences:', error);
    }
  };

  const toggleTheme = () => {
    setIsDark(!isDark);
    localStorage.setItem('theme', !isDark ? 'dark' : 'light');
    window.location.reload();
  };

  const handleExportData = async () => {
    setLoading(true);
    try {
      toast.success('Export feature coming soon');
    } catch (error) {
      toast.error('Failed to export data');
    } finally {
      setLoading(false);
    }
  };

  // Category CRUD
  const handleAddCategory = (type) => {
    setEditingCategory(null);
    setCategoryForm({ name: '', type });
    setShowCategoryModal(true);
  };

  const handleEditCategory = (category) => {
    setEditingCategory(category);
    setCategoryForm({ name: category.name, type: category.type });
    setShowCategoryModal(true);
  };

  const handleDeleteCategory = async (categoryId) => {
    if (!window.confirm('Are you sure you want to delete this category?')) return;
    try {
      await axios.delete(`${API_URL}/categories/${categoryId}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      toast.success('Category deleted successfully');
      fetchCategories();
    } catch (error) {
      toast.error(error.response?.data?.error || 'Failed to delete category');
    }
  };

  const handleSaveCategory = async () => {
    if (!categoryForm.name.trim()) {
      toast.error('Category name is required');
      return;
    }
    setSaving(true);
    try {
      if (editingCategory) {
        await axios.put(`${API_URL}/categories/${editingCategory.id}`, {
          name: categoryForm.name
        }, {
          headers: { Authorization: `Bearer ${token}` }
        });
        toast.success('Category updated successfully');
      } else {
        await axios.post(`${API_URL}/categories`, categoryForm, {
          headers: { Authorization: `Bearer ${token}` }
        });
        toast.success('Category added successfully');
      }
      setShowCategoryModal(false);
      fetchCategories();
    } catch (error) {
      toast.error(error.response?.data?.error || 'Failed to save category');
    } finally {
      setSaving(false);
    }
  };

  // Profile update
  const handleUpdateProfile = async () => {
    if (!profileForm.full_name.trim()) {
      toast.error('Full name is required');
      return;
    }
    setLoading(true);
    try {
      await axios.put(`${API_URL}/auth/profile`, {
        full_name: profileForm.full_name
      }, {
        headers: { Authorization: `Bearer ${token}` }
      });
      toast.success('Profile updated successfully');
      const updatedUser = { ...user, full_name: profileForm.full_name };
      localStorage.setItem('user', JSON.stringify(updatedUser));
    } catch (error) {
      toast.error(error.response?.data?.error || 'Failed to update profile');
    } finally {
      setLoading(false);
    }
  };

  const handleUpdatePassword = async () => {
    if (!passwordForm.current_password) {
      toast.error('Current password is required');
      return;
    }
    if (passwordForm.new_password.length < 8) {
      toast.error('New password must be at least 8 characters');
      return;
    }
    if (passwordForm.new_password !== passwordForm.confirm_password) {
      toast.error('New passwords do not match');
      return;
    }
    if (passwordStrength.score < 3) {
      toast.error('Please choose a stronger password');
      return;
    }
    setLoading(true);
    try {
      await axios.put(`${API_URL}/auth/password`, {
        current_password: passwordForm.current_password,
        new_password: passwordForm.new_password
      }, {
        headers: { Authorization: `Bearer ${token}` }
      });
      toast.success('Password updated successfully');
      setPasswordForm({
        current_password: '',
        new_password: '',
        confirm_password: ''
      });
      setPasswordStrength({ score: 0, message: '', color: '', strength: 0 });
    } catch (error) {
      toast.error(error.response?.data?.error || 'Failed to update password');
    } finally {
      setLoading(false);
    }
  };

  // Notification preferences update
  const handleUpdateNotificationPrefs = async (key, value) => {
    setNotificationPrefs({ ...notificationPrefs, [key]: value });
    setNotificationLoading(true);
    try {
      await axios.put(`${API_URL}/notifications/preferences`, {
        preferences: { ...notificationPrefs, [key]: value }
      }, {
        headers: { Authorization: `Bearer ${token}` }
      });
      toast.success('Notification preferences updated');
    } catch (error) {
      toast.error('Failed to update preferences');
    } finally {
      setNotificationLoading(false);
    }
  };

  const tabs = [
    { id: 'general', label: 'General', icon: Settings },
    { id: 'profile', label: 'Profile', icon: User },
    { id: 'security', label: 'Security', icon: Shield },
    { id: 'roles', label: 'Roles', icon: Shield },
    { id: 'categories', label: 'Categories', icon: Tag },
    { id: 'notifications', label: 'Notifications', icon: Bell },
  ];

  // Admin only access
  if (!isAdmin) {
    return (
      <div className="min-h-[400px] flex items-center justify-center">
        <div className="text-center">
          <Shield size={48} className="mx-auto text-red-500 mb-4" />
          <h2 className="text-xl font-semibold mb-2">Access Denied</h2>
          <p className="text-gray-500">Only administrators can access the Settings page.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Header with Gradient */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-primary-500 to-primary-700 p-6 text-white shadow-lg">
        <div className="relative z-10">
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Settings size={24} />
            Settings
          </h1>
          <p className="text-white/80 text-sm mt-1">
            Manage your account preferences and system configuration
          </p>
        </div>
        <div className="absolute top-0 right-0 w-32 h-32 bg-white/10 rounded-full -mr-16 -mt-16"></div>
        <div className="absolute bottom-0 left-0 w-24 h-24 bg-white/10 rounded-full -ml-12 -mb-12"></div>
      </div>

      {/* Modern Tabs - Responsive */}
      <div className="bg-white dark:bg-white/5 rounded-2xl shadow-sm border border-gray-200 dark:border-white/10 overflow-hidden">
        <div className="border-b border-gray-200 dark:border-white/10 px-4 overflow-x-auto">
          <div className="flex gap-1 min-w-max py-1">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`px-4 py-3 text-sm font-medium transition-all rounded-t-xl flex items-center gap-2 whitespace-nowrap ${
                  activeTab === tab.id
                    ? 'bg-white dark:bg-[#1a1a1a] text-primary-500 border-b-2 border-primary-500 -mb-px'
                    : 'text-gray-500 hover:text-gray-700 dark:hover:text-gray-300'
                }`}
              >
                <tab.icon size={16} className={activeTab === tab.id ? 'text-primary-500' : ''} />
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Tab Content */}
        <div className="p-5 md:p-6">
          {/* General Settings */}
          {activeTab === 'general' && (
            <div className="space-y-5">
              {/* Appearance Card */}
              <div className="bg-gradient-to-r from-gray-50 to-white dark:from-white/5 dark:to-transparent rounded-xl p-5 border border-gray-100 dark:border-white/10">
                <div className="flex items-center gap-3 mb-4">
                  <div className="w-10 h-10 rounded-xl bg-gradient-to-r from-primary-500 to-primary-600 flex items-center justify-center shadow-md">
                    {isDark ? <Moon size={18} className="text-white" /> : <Sun size={18} className="text-white" />}
                  </div>
                  <div>
                    <h3 className="font-semibold text-gray-900 dark:text-white">Appearance</h3>
                    <p className="text-xs text-gray-500">Customize how Finwise looks</p>
                  </div>
                </div>
                <div className="flex items-center justify-between pt-3 border-t border-gray-200 dark:border-white/10">
                  <div className="flex items-center gap-3">
                    {isDark ? <Moon size={18} className="text-gray-500" /> : <Sun size={18} className="text-gray-500" />}
                    <span className="text-gray-700 dark:text-gray-300">Dark Mode</span>
                  </div>
                  <button
                    onClick={toggleTheme}
                    className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${isDark ? 'bg-primary-500' : 'bg-gray-300'}`}
                  >
                    <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${isDark ? 'translate-x-6' : 'translate-x-1'}`} />
                  </button>
                </div>
              </div>

              {/* Data Management Card */}
              <div className="bg-gradient-to-r from-gray-50 to-white dark:from-white/5 dark:to-transparent rounded-xl p-5 border border-gray-100 dark:border-white/10">
                <div className="flex items-center gap-3 mb-4">
                  <div className="w-10 h-10 rounded-xl bg-gradient-to-r from-blue-500 to-blue-600 flex items-center justify-center shadow-md">
                    <Database size={18} className="text-white" />
                  </div>
                  <div>
                    <h3 className="font-semibold text-gray-900 dark:text-white">Data Management</h3>
                    <p className="text-xs text-gray-500">Export your financial data</p>
                  </div>
                </div>
                <div className="flex items-center justify-between pt-3 border-t border-gray-200 dark:border-white/10">
                  <div>
                    <p className="font-medium text-gray-700 dark:text-gray-300">Export All Data</p>
                    <p className="text-xs text-gray-500">Download all financial data as CSV</p>
                  </div>
                  <button
                    onClick={handleExportData}
                    disabled={loading}
                    className="px-4 py-2 rounded-xl bg-gradient-to-r from-blue-500 to-blue-600 hover:from-blue-600 hover:to-blue-700 text-white transition-all flex items-center gap-2 shadow-md hover:shadow-lg text-sm"
                  >
                    {loading ? <RefreshCw size={14} className="animate-spin" /> : <Download size={14} />}
                    Export
                  </button>
                </div>
              </div>

              {/* Account Info Card */}
              <div className="bg-gradient-to-r from-gray-50 to-white dark:from-white/5 dark:to-transparent rounded-xl p-5 border border-gray-100 dark:border-white/10">
                <div className="flex items-center gap-3 mb-4">
                  <div className="w-10 h-10 rounded-xl bg-gradient-to-r from-purple-500 to-purple-600 flex items-center justify-center shadow-md">
                    <Home size={18} className="text-white" />
                  </div>
                  <div>
                    <h3 className="font-semibold text-gray-900 dark:text-white">Account Information</h3>
                    <p className="text-xs text-gray-500">Your household details</p>
                  </div>
                </div>
                <div className="space-y-3 pt-3 border-t border-gray-200 dark:border-white/10">
                  <div className="flex justify-between items-center py-2">
                    <span className="text-gray-500 text-sm">Household</span>
                    <span className="font-medium text-gray-900 dark:text-white">{user?.household_name || 'N/A'}</span>
                  </div>
                  <div className="flex justify-between items-center py-2 border-t border-gray-100 dark:border-white/5">
                    <span className="text-gray-500 text-sm">Member Since</span>
                    <span className="font-medium text-gray-900 dark:text-white">
                      {user?.created_at ? new Date(user.created_at).toLocaleDateString() : 'N/A'}
                    </span>
                  </div>
                  <div className="flex justify-between items-center py-2 border-t border-gray-100 dark:border-white/5">
                    <span className="text-gray-500 text-sm">Role</span>
                    <span className={`font-medium px-2 py-0.5 rounded-full text-xs ${user?.is_admin ? 'bg-yellow-100 text-yellow-700 dark:bg-yellow-500/20 dark:text-yellow-400' : 'bg-gray-100 text-gray-700 dark:bg-gray-500/20 dark:text-gray-400'}`}>
                      {user?.is_admin ? 'Administrator' : 'Member'}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Profile Settings */}
          {activeTab === 'profile' && (
            <div className="bg-gradient-to-r from-gray-50 to-white dark:from-white/5 dark:to-transparent rounded-xl p-5 border border-gray-100 dark:border-white/10">
              <div className="flex items-center gap-3 mb-5">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-r from-blue-500 to-blue-600 flex items-center justify-center shadow-md">
                  <User size={18} className="text-white" />
                </div>
                <div>
                  <h3 className="font-semibold text-gray-900 dark:text-white">Personal Information</h3>
                  <p className="text-xs text-gray-500">Update your profile details</p>
                </div>
              </div>
              <div className="space-y-4 pt-3 border-t border-gray-200 dark:border-white/10">
                <div>
                  <label className="block text-sm font-medium mb-2 text-gray-700 dark:text-gray-300">Full Name</label>
                  <input
                    type="text"
                    value={profileForm.full_name}
                    onChange={(e) => setProfileForm({ ...profileForm, full_name: e.target.value })}
                    className="w-full px-4 py-2.5 rounded-xl border border-gray-200 dark:border-white/10 bg-white dark:bg-white/5 focus:ring-2 focus:ring-primary-500 transition-all"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-2 text-gray-700 dark:text-gray-300">Email</label>
                  <input
                    type="email"
                    value={profileForm.email}
                    disabled
                    className="w-full px-4 py-2.5 rounded-xl border border-gray-200 dark:border-white/10 bg-gray-50 dark:bg-white/10 text-gray-500 cursor-not-allowed"
                  />
                  <p className="text-xs text-gray-500 mt-1">Email cannot be changed</p>
                </div>
                <button
                  onClick={handleUpdateProfile}
                  disabled={loading}
                  className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-blue-500 to-blue-600 hover:from-blue-600 hover:to-blue-700 text-white transition-all flex items-center gap-2 shadow-md hover:shadow-lg text-sm"
                >
                  <Save size={14} />
                  Save Changes
                </button>
              </div>
            </div>
          )}

          {/* Security Settings */}
          {activeTab === 'security' && (
            <div className="bg-gradient-to-r from-gray-50 to-white dark:from-white/5 dark:to-transparent rounded-xl p-5 border border-gray-100 dark:border-white/10">
              <div className="flex items-center gap-3 mb-5">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-r from-purple-500 to-purple-600 flex items-center justify-center shadow-md">
                  <Key size={18} className="text-white" />
                </div>
                <div>
                  <h3 className="font-semibold text-gray-900 dark:text-white">Change Password</h3>
                  <p className="text-xs text-gray-500">Update your password</p>
                </div>
              </div>
              <div className="space-y-4 pt-3 border-t border-gray-200 dark:border-white/10">
                <div>
                  <label className="block text-sm font-medium mb-2 text-gray-700 dark:text-gray-300">Current Password</label>
                  <div className="relative">
                    <input
                      type={showCurrentPassword ? 'text' : 'password'}
                      value={passwordForm.current_password}
                      onChange={(e) => setPasswordForm({ ...passwordForm, current_password: e.target.value })}
                      className="w-full px-4 py-2.5 pr-10 rounded-xl border border-gray-200 dark:border-white/10 bg-white dark:bg-white/5 focus:ring-2 focus:ring-primary-500 transition-all"
                      placeholder="Enter current password"
                    />
                    <button
                      type="button"
                      onClick={() => setShowCurrentPassword(!showCurrentPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-700"
                    >
                      {showCurrentPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium mb-2 text-gray-700 dark:text-gray-300">New Password</label>
                  <div className="relative">
                    <input
                      type={showNewPassword ? 'text' : 'password'}
                      value={passwordForm.new_password}
                      onChange={handlePasswordChange}
                      className="w-full px-4 py-2.5 pr-10 rounded-xl border border-gray-200 dark:border-white/10 bg-white dark:bg-white/5 focus:ring-2 focus:ring-primary-500 transition-all"
                      placeholder="Enter new password"
                    />
                    <button
                      type="button"
                      onClick={() => setShowNewPassword(!showNewPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-700"
                    >
                      {showNewPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                  {passwordForm.new_password && (
                    <div className="mt-3">
                      <div className="flex items-center gap-2 mb-2">
                        <div className="flex-1 h-1.5 bg-gray-200 rounded-full overflow-hidden">
                          <div 
                            className="h-full rounded-full transition-all duration-300"
                            style={{ 
                              width: `${passwordStrength.strength}%`,
                              backgroundColor: 
                                passwordStrength.strength <= 20 ? '#ef4444' :
                                passwordStrength.strength <= 40 ? '#f97316' :
                                passwordStrength.strength <= 60 ? '#eab308' :
                                passwordStrength.strength <= 80 ? '#3b82f6' : '#10b981'
                            }}
                          />
                        </div>
                        <span className={`text-xs font-medium ${passwordStrength.color}`}>
                          {passwordStrength.message}
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-2 text-xs text-gray-500">
                        <div className="flex items-center gap-1">
                          <div className={`w-1.5 h-1.5 rounded-full ${passwordForm.new_password.length >= 8 ? 'bg-green-500' : 'bg-gray-300'}`} />
                          At least 8 characters
                        </div>
                        <div className="flex items-center gap-1">
                          <div className={`w-1.5 h-1.5 rounded-full ${/[A-Z]/.test(passwordForm.new_password) ? 'bg-green-500' : 'bg-gray-300'}`} />
                          Uppercase letter
                        </div>
                        <div className="flex items-center gap-1">
                          <div className={`w-1.5 h-1.5 rounded-full ${/[0-9]/.test(passwordForm.new_password) ? 'bg-green-500' : 'bg-gray-300'}`} />
                          Number
                        </div>
                        <div className="flex items-center gap-1">
                          <div className={`w-1.5 h-1.5 rounded-full ${/[^A-Za-z0-9]/.test(passwordForm.new_password) ? 'bg-green-500' : 'bg-gray-300'}`} />
                          Special character
                        </div>
                      </div>
                    </div>
                  )}
                </div>
                <div>
                  <label className="block text-sm font-medium mb-2 text-gray-700 dark:text-gray-300">Confirm New Password</label>
                  <div className="relative">
                    <input
                      type={showConfirmPassword ? 'text' : 'password'}
                      value={passwordForm.confirm_password}
                      onChange={(e) => setPasswordForm({ ...passwordForm, confirm_password: e.target.value })}
                      className="w-full px-4 py-2.5 pr-10 rounded-xl border border-gray-200 dark:border-white/10 bg-white dark:bg-white/5 focus:ring-2 focus:ring-primary-500 transition-all"
                      placeholder="Confirm new password"
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-700"
                    >
                      {showConfirmPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                  {passwordForm.confirm_password && (
                    <p className={`text-xs mt-1 ${passwordForm.new_password === passwordForm.confirm_password ? 'text-green-500' : 'text-red-500'}`}>
                      {passwordForm.new_password === passwordForm.confirm_password ? '✓ Passwords match' : '✗ Passwords do not match'}
                    </p>
                  )}
                </div>
                <button
                  onClick={handleUpdatePassword}
                  disabled={loading}
                  className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-purple-500 to-purple-600 hover:from-purple-600 hover:to-purple-700 text-white transition-all flex items-center gap-2 shadow-md hover:shadow-lg text-sm"
                >
                  <Lock size={14} />
                  Update Password
                </button>
              </div>
            </div>
          )}

          {/* Roles Tab */}
          {activeTab === 'roles' && <RoleManagement />}

          {/* Categories Tab */}
          {activeTab === 'categories' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              {/* Income Categories */}
              <div className="bg-gradient-to-r from-gray-50 to-white dark:from-white/5 dark:to-transparent rounded-xl border border-gray-100 dark:border-white/10 overflow-hidden">
                <div className="bg-gradient-to-r from-green-500 to-green-600 px-4 py-3 flex justify-between items-center">
                  <div className="flex items-center gap-2">
                    <Tag size={16} className="text-white" />
                    <h3 className="font-semibold text-white text-sm">Income Categories</h3>
                  </div>
                  <button
                    onClick={() => handleAddCategory('income')}
                    className="px-2.5 py-1 rounded-lg bg-white/20 hover:bg-white/30 text-white text-xs flex items-center gap-1 transition-colors"
                  >
                    <Plus size={12} />
                    Add
                  </button>
                </div>
                <div className="p-3 space-y-2 max-h-80 overflow-y-auto">
                  {incomeCategories.length === 0 ? (
                    <p className="text-gray-500 text-center py-6 text-sm">No income categories</p>
                  ) : (
                    incomeCategories.map((cat) => (
                      <div key={cat.id} className="flex items-center justify-between p-2.5 bg-white dark:bg-white/5 rounded-lg border border-gray-100 dark:border-white/10 hover:shadow-md transition-all">
                        <div className="flex items-center gap-2">
                          <div className="w-2 h-2 rounded-full bg-green-500"></div>
                          <span className="text-sm text-gray-700 dark:text-gray-300">{cat.name}</span>
                        </div>
                        <div className="flex gap-1">
                          <button onClick={() => handleEditCategory(cat)} className="p-1 rounded-lg text-gray-500 hover:text-primary-500 hover:bg-primary-50 transition-colors">
                            <Edit2 size={12} />
                          </button>
                          <button onClick={() => handleDeleteCategory(cat.id)} className="p-1 rounded-lg text-gray-500 hover:text-red-500 hover:bg-red-50 transition-colors">
                            <Trash2 size={12} />
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* Expense Categories */}
              <div className="bg-gradient-to-r from-gray-50 to-white dark:from-white/5 dark:to-transparent rounded-xl border border-gray-100 dark:border-white/10 overflow-hidden">
                <div className="bg-gradient-to-r from-orange-500 to-red-500 px-4 py-3 flex justify-between items-center">
                  <div className="flex items-center gap-2">
                    <Tag size={16} className="text-white" />
                    <h3 className="font-semibold text-white text-sm">Expense Categories</h3>
                  </div>
                  <button
                    onClick={() => handleAddCategory('expense')}
                    className="px-2.5 py-1 rounded-lg bg-white/20 hover:bg-white/30 text-white text-xs flex items-center gap-1 transition-colors"
                  >
                    <Plus size={12} />
                    Add
                  </button>
                </div>
                <div className="p-3 space-y-2 max-h-80 overflow-y-auto">
                  {expenseCategories.length === 0 ? (
                    <p className="text-gray-500 text-center py-6 text-sm">No expense categories</p>
                  ) : (
                    expenseCategories.map((cat) => (
                      <div key={cat.id} className="flex items-center justify-between p-2.5 bg-white dark:bg-white/5 rounded-lg border border-gray-100 dark:border-white/10 hover:shadow-md transition-all">
                        <div className="flex items-center gap-2">
                          <div className="w-2 h-2 rounded-full bg-red-500"></div>
                          <span className="text-sm text-gray-700 dark:text-gray-300">{cat.name}</span>
                        </div>
                        <div className="flex gap-1">
                          <button onClick={() => handleEditCategory(cat)} className="p-1 rounded-lg text-gray-500 hover:text-primary-500 hover:bg-primary-50 transition-colors">
                            <Edit2 size={12} />
                          </button>
                          <button onClick={() => handleDeleteCategory(cat.id)} className="p-1 rounded-lg text-gray-500 hover:text-red-500 hover:bg-red-50 transition-colors">
                            <Trash2 size={12} />
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Notifications Tab */}
          {activeTab === 'notifications' && (
            <div className="bg-gradient-to-r from-gray-50 to-white dark:from-white/5 dark:to-transparent rounded-xl p-5 border border-gray-100 dark:border-white/10">
              <div className="flex items-center gap-3 mb-5">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-r from-pink-500 to-pink-600 flex items-center justify-center shadow-md">
                  <Bell size={18} className="text-white" />
                </div>
                <div>
                  <h3 className="font-semibold text-gray-900 dark:text-white">Notification Preferences</h3>
                  <p className="text-xs text-gray-500">Choose how you want to be notified</p>
                </div>
              </div>
              <div className="space-y-3 pt-3 border-t border-gray-200 dark:border-white/10">
                {[
                  { key: 'email_notifications', label: 'Email Notifications', description: 'Receive updates via email', icon: Mail },
                  { key: 'push_notifications', label: 'Push Notifications', description: 'Receive browser notifications', icon: Smartphone },
                  { key: 'transaction_alerts', label: 'Transaction Alerts', description: 'Get notified for new transactions', icon: Activity },
                  { key: 'approval_alerts', label: 'Approval Alerts', description: 'Get notified for pending approvals', icon: UserCheck },
                  { key: 'reminder_alerts', label: 'Reminder Alerts', description: 'Get reminded about recurring transactions', icon: Bell },
                ].map((item) => (
                  <div key={item.key} className="flex items-center justify-between py-2.5 px-2 rounded-lg hover:bg-gray-100 dark:hover:bg-white/5 transition-colors">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-lg bg-gray-100 dark:bg-white/10 flex items-center justify-center">
                        <item.icon size={14} className="text-gray-500" />
                      </div>
                      <div>
                        <p className="font-medium text-gray-700 dark:text-gray-300 text-sm">{item.label}</p>
                        <p className="text-xs text-gray-500">{item.description}</p>
                      </div>
                    </div>
                    <button
                      onClick={() => handleUpdateNotificationPrefs(item.key, !notificationPrefs[item.key])}
                      disabled={notificationLoading}
                      className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${notificationPrefs[item.key] ? 'bg-primary-500' : 'bg-gray-300'}`}
                    >
                      <span className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${notificationPrefs[item.key] ? 'translate-x-4.5' : 'translate-x-0.5'}`} />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Category Modal */}
      {showCategoryModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-[#1a1a1a] rounded-2xl max-w-md w-full shadow-2xl border border-gray-200 dark:border-white/10 animate-in zoom-in-95 duration-200">
            <div className="bg-gradient-to-r from-primary-500 to-primary-600 px-5 py-4 rounded-t-2xl flex justify-between items-center">
              <h2 className="text-lg font-bold text-white">
                {editingCategory ? 'Edit Category' : 'Add Category'}
              </h2>
              <button onClick={() => setShowCategoryModal(false)} className="p-1 rounded-lg hover:bg-white/20 transition-colors">
                <X size={18} className="text-white" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <div>
                <label className="block text-sm font-medium mb-2 text-gray-700 dark:text-gray-300">Category Name</label>
                <input
                  type="text"
                  value={categoryForm.name}
                  onChange={(e) => setCategoryForm({ ...categoryForm, name: e.target.value })}
                  className="w-full px-4 py-2.5 rounded-xl border border-gray-300 dark:border-white/10 bg-white dark:bg-white/5 focus:ring-2 focus:ring-primary-500 transition-all"
                  placeholder="Enter category name"
                  autoFocus
                />
              </div>
              {!editingCategory && (
                <div>
                  <label className="block text-sm font-medium mb-2 text-gray-700 dark:text-gray-300">Type</label>
                  <div className="flex gap-4">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="radio"
                        value="income"
                        checked={categoryForm.type === 'income'}
                        onChange={(e) => setCategoryForm({ ...categoryForm, type: e.target.value })}
                        className="w-4 h-4 text-green-500"
                      />
                      <span className="text-sm text-gray-700 dark:text-gray-300">Income</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="radio"
                        value="expense"
                        checked={categoryForm.type === 'expense'}
                        onChange={(e) => setCategoryForm({ ...categoryForm, type: e.target.value })}
                        className="w-4 h-4 text-red-500"
                      />
                      <span className="text-sm text-gray-700 dark:text-gray-300">Expense</span>
                    </label>
                  </div>
                </div>
              )}
            </div>
            <div className="px-5 py-4 border-t border-gray-200 dark:border-white/10 flex justify-end gap-3 bg-gray-50 dark:bg-white/5 rounded-b-2xl">
              <button
                onClick={() => setShowCategoryModal(false)}
                className="px-4 py-2 rounded-xl border border-gray-300 dark:border-white/10 hover:bg-gray-100 dark:hover:bg-white/10 transition-colors text-sm"
              >
                Cancel
              </button>
              <button
                onClick={handleSaveCategory}
                disabled={saving}
                className="px-4 py-2 rounded-xl bg-gradient-to-r from-primary-500 to-primary-600 hover:from-primary-600 hover:to-primary-700 text-white transition-all flex items-center gap-2 shadow-md hover:shadow-lg text-sm"
              >
                {saving ? <RefreshCw size={14} className="animate-spin" /> : <Check size={14} />}
                Save
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default SettingsPage;