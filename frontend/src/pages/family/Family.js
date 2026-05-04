import React, { useState, useEffect, useRef } from 'react';
import { 
  Users, 
  UserPlus, 
  Edit2, 
  Trash2, 
  Mail, 
  Calendar, 
  Shield,
  MoreVertical,
  X,
  Check,
  RefreshCw,
  Key,
  UserCheck,
  UserX,
  AlertCircle,
  Search,
  Plus,
  Lock,
  Unlock,
  Copy
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import axios from 'axios';
import toast from 'react-hot-toast';

const API_URL = 'http://localhost:5000/api';

const Family = () => {
  const { user, token } = useAuth();
  
  // Check if user is admin - Family page is admin only
  const isAdmin = user?.is_admin;

  const [members, setMembers] = useState([]);
  const [roles, setRoles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [showAddModal, setShowAddModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [showResetPasswordModal, setShowResetPasswordModal] = useState(false);
  const [showStatusModal, setShowStatusModal] = useState(false);
  const [showPasswordDisplayModal, setShowPasswordDisplayModal] = useState(false);
  const [selectedMember, setSelectedMember] = useState(null);
  const [statusAction, setStatusAction] = useState(null);
  const [resetPasswordData, setResetPasswordData] = useState(null);
  const [openDropdownId, setOpenDropdownId] = useState(null);
  const dropdownRef = useRef(null);
  const [formData, setFormData] = useState({
    full_name: '',
    email: '',
    role_id: '',
    temporary_password: ''
  });
  const [generatedPassword, setGeneratedPassword] = useState('');

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setOpenDropdownId(null);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Fetch members and roles - only if admin
  useEffect(() => {
    if (isAdmin) {
      fetchMembers();
      fetchRoles();
    } else {
      setLoading(false);
    }
  }, [isAdmin]);

  const fetchMembers = async () => {
    try {
      setLoading(true);
      const response = await axios.get(`${API_URL}/family/members`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setMembers(response.data.members || []);
    } catch (error) {
      console.error('Error fetching members:', error);
      toast.error('Failed to load family members');
    } finally {
      setLoading(false);
    }
  };

  const fetchRoles = async () => {
    try {
      const response = await axios.get(`${API_URL}/roles`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setRoles(response.data.roles || []);
    } catch (error) {
      console.error('Error fetching roles:', error);
    }
  };

  const generateRandomPassword = () => {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%^&*';
    let password = '';
    for (let i = 0; i < 12; i++) {
      password += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    setGeneratedPassword(password);
    setFormData({ ...formData, temporary_password: password });
  };

  const copyToClipboard = (text) => {
    navigator.clipboard.writeText(text);
    toast.success('Copied to clipboard!');
  };

  const handleAddMember = async (e) => {
    e.preventDefault();
    
    if (!formData.full_name.trim()) {
      toast.error('Full name is required');
      return;
    }
    
    if (!formData.email.trim()) {
      toast.error('Email is required');
      return;
    }
    
    try {
      const response = await axios.post(`${API_URL}/family/members`, {
        full_name: formData.full_name,
        email: formData.email,
        role_id: formData.role_id || null,
        temporary_password: formData.temporary_password || generatedPassword
      }, {
        headers: { Authorization: `Bearer ${token}` }
      });
      
      setResetPasswordData({
        password: response.data.temporary_password,
        memberName: formData.full_name
      });
      setShowPasswordDisplayModal(true);
      setShowAddModal(false);
      resetForm();
      fetchMembers();
    } catch (error) {
      toast.error(error.response?.data?.error || 'Failed to add member');
    }
  };

  const handleEditMember = async (e) => {
    e.preventDefault();
    
    if (!formData.full_name.trim()) {
      toast.error('Full name is required');
      return;
    }
    
    try {
      await axios.put(`${API_URL}/family/members/${selectedMember.id}`, {
        full_name: formData.full_name,
        role_id: formData.role_id
      }, {
        headers: { Authorization: `Bearer ${token}` }
      });
      
      toast.success(`${selectedMember.full_name} has been updated`);
      setShowEditModal(false);
      resetForm();
      fetchMembers();
    } catch (error) {
      toast.error(error.response?.data?.error || 'Failed to update member');
    }
  };

  const handleDeleteMember = async () => {
    try {
      await axios.delete(`${API_URL}/family/members/${selectedMember.id}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      
      toast.success(`${selectedMember.full_name} has been removed`);
      setShowDeleteModal(false);
      setSelectedMember(null);
      fetchMembers();
    } catch (error) {
      toast.error(error.response?.data?.error || 'Failed to remove member');
    }
  };

  const handleResetPassword = async () => {
    try {
      const response = await axios.post(`${API_URL}/family/members/${selectedMember.id}/reset-password`, {}, {
        headers: { Authorization: `Bearer ${token}` }
      });
      
      setResetPasswordData({
        password: response.data.temporary_password,
        memberName: selectedMember.full_name
      });
      setShowResetPasswordModal(false);
      setShowPasswordDisplayModal(true);
    } catch (error) {
      toast.error('Failed to reset password');
    }
  };

  const handleToggleStatus = async () => {
    try {
      await axios.put(`${API_URL}/family/members/${selectedMember.id}/status`, {
        is_active: statusAction === 'activate'
      }, {
        headers: { Authorization: `Bearer ${token}` }
      });
      
      toast.success(`${selectedMember.full_name} has been ${statusAction === 'activate' ? 'activated' : 'deactivated'}`);
      setShowStatusModal(false);
      setSelectedMember(null);
      fetchMembers();
    } catch (error) {
      toast.error(`Failed to ${statusAction} member`);
    }
  };

  const resetForm = () => {
    setFormData({
      full_name: '',
      email: '',
      role_id: '',
      temporary_password: ''
    });
    setGeneratedPassword('');
    setSelectedMember(null);
  };

  const openEditModal = (member) => {
    setSelectedMember(member);
    setFormData({
      full_name: member.full_name,
      email: member.email,
      role_id: member.role_id || '',
      temporary_password: ''
    });
    setShowEditModal(true);
    setOpenDropdownId(null);
  };

  const openDeleteModal = (member) => {
    setSelectedMember(member);
    setShowDeleteModal(true);
    setOpenDropdownId(null);
  };

  const openResetPasswordModal = (member) => {
    setSelectedMember(member);
    setShowResetPasswordModal(true);
    setOpenDropdownId(null);
  };

  const openStatusModal = (member, action) => {
    setSelectedMember(member);
    setStatusAction(action);
    setShowStatusModal(true);
    setOpenDropdownId(null);
  };

  const toggleDropdown = (memberId) => {
    setOpenDropdownId(openDropdownId === memberId ? null : memberId);
  };

  const getRoleName = (roleId) => {
    if (!roleId) return 'No Role';
    const role = roles.find(r => r.id === roleId);
    return role ? role.name : 'No Role';
  };

  const filteredMembers = members.filter(member => {
    const matchesSearch = member.full_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         member.email.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesStatus = statusFilter === 'all' || 
                         (statusFilter === 'active' && member.is_active) ||
                         (statusFilter === 'inactive' && !member.is_active);
    return matchesSearch && matchesStatus;
  });

  // Loading state
  if (loading) {
    return (
      <div className="flex justify-center items-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-500"></div>
      </div>
    );
  }

  // Admin only access
  if (!isAdmin) {
    return (
      <div className="min-h-[400px] flex items-center justify-center">
        <div className="text-center">
          <Shield size={48} className="mx-auto text-red-500 mb-4" />
          <h2 className="text-xl font-semibold mb-2">Access Denied</h2>
          <p className="text-gray-500">Only administrators can access the Family Management page.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold">Family Members</h1>
          <p className="text-gray-500 dark:text-gray-400 text-sm mt-1">
            Manage your family members and their roles
          </p>
        </div>
        <button
          onClick={() => setShowAddModal(true)}
          className="finwise-button-primary flex items-center gap-2"
        >
          <UserPlus size={18} />
          Add Member
        </button>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="finwise-card p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-gray-500 text-sm">Total Members</p>
              <p className="text-2xl font-bold">{members.length}</p>
            </div>
            <div className="p-3 bg-primary-50 dark:bg-primary-500/20 rounded-xl">
              <Users size={24} className="text-primary-500" />
            </div>
          </div>
        </div>
        <div className="finwise-card p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-gray-500 text-sm">Active Members</p>
              <p className="text-2xl font-bold text-green-600">
                {members.filter(m => m.is_active).length}
              </p>
            </div>
            <div className="p-3 bg-green-50 dark:bg-green-500/20 rounded-xl">
              <UserCheck size={24} className="text-green-500" />
            </div>
          </div>
        </div>
        <div className="finwise-card p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-gray-500 text-sm">Inactive Members</p>
              <p className="text-2xl font-bold text-red-600">
                {members.filter(m => !m.is_active && !m.is_admin).length}
              </p>
            </div>
            <div className="p-3 bg-red-50 dark:bg-red-500/20 rounded-xl">
              <UserX size={24} className="text-red-500" />
            </div>
          </div>
        </div>
        <div className="finwise-card p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-gray-500 text-sm">Available Roles</p>
              <p className="text-2xl font-bold">{roles.length}</p>
            </div>
            <div className="p-3 bg-purple-50 dark:bg-purple-500/20 rounded-xl">
              <Shield size={24} className="text-purple-500" />
            </div>
          </div>
        </div>
      </div>

      {/* Search and Filter Bar */}
      <div className="flex flex-col sm:flex-row gap-4">
        <div className="flex-1 relative">
          <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            placeholder="Search by name or email..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2 rounded-xl border border-gray-300 dark:border-white/10 bg-white dark:bg-white/5 focus:ring-2 focus:ring-primary-500"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-8 py-2 rounded-xl border border-gray-300 dark:border-white/10 bg-white dark:bg-white/5 focus:ring-2 focus:ring-primary-500"
        >
          <option value="all">All Members</option>
          <option value="active">Active Only</option>
          <option value="inactive">Inactive Only</option>
        </select>
        <button
          onClick={fetchMembers}
          className="px-4 py-2 rounded-xl border border-gray-300 dark:border-white/10 hover:bg-gray-50 dark:hover:bg-white/5 transition-colors flex items-center gap-2"
        >
          <RefreshCw size={16} />
          Refresh
        </button>
      </div>

      {/* Members Grid */}
      {filteredMembers.length === 0 ? (
        <div className="finwise-card p-12 text-center">
          <Users size={48} className="mx-auto text-gray-400 mb-4" />
          <h3 className="text-lg font-medium mb-2">No Members Found</h3>
          <p className="text-gray-500">
            {searchTerm ? 'Try adjusting your search' : 'Add your first family member to get started'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredMembers.map((member) => (
            <div key={member.id} className="finwise-card p-6 hover:shadow-lg transition-all duration-200 relative overflow-visible">
              {/* Beautiful 'You' Badge at the top corner */}
              {member.id === user?.id && (
                <div className="absolute top-0 right-0 z-10">
                  <div className="bg-gradient-to-r from-primary-500 to-primary-600 text-white text-xs font-medium px-3 py-1 rounded-bl-xl rounded-tr-xl shadow-md flex items-center gap-1">
                    <UserCheck size={12} />
                    You
                  </div>
                </div>
              )}
              
              {/* Member Header */}
              <div className="flex items-start justify-between mb-4">
                <div className="flex items-center gap-3">
                  <div className="relative">
                    <div className={`w-14 h-14 rounded-full flex items-center justify-center text-white font-bold text-xl ${
                      member.is_admin 
                        ? 'bg-gradient-to-r from-yellow-500 to-yellow-600'
                        : 'bg-gradient-to-r from-primary-500 to-primary-600'
                    } ${member.id === user?.id ? 'ring-2 ring-primary-400 ring-offset-2 dark:ring-offset-[#1a1a1a]' : ''}`}>
                      {member.full_name.charAt(0).toUpperCase()}
                    </div>
                    {member.is_active && (
                      <div className="absolute -bottom-1 -right-1 w-4 h-4 bg-green-500 rounded-full border-2 border-white dark:border-[#111111]"></div>
                    )}
                  </div>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="font-semibold text-lg">{member.full_name}</h3>
                    </div>
                    <div className="flex items-center gap-2 mt-1 flex-wrap">
                      {member.is_admin ? (
                        <span className="text-xs px-2 py-0.5 bg-yellow-100 dark:bg-yellow-500/20 text-yellow-700 dark:text-yellow-400 rounded-full flex items-center gap-1">
                          <Shield size={10} />
                          Admin
                        </span>
                      ) : (
                        <span className="text-xs px-2 py-0.5 bg-gray-100 dark:bg-white/10 rounded-full">
                          {getRoleName(member.role_id)}
                        </span>
                      )}
                      {!member.is_active && !member.is_admin && (
                        <span className="text-xs px-2 py-0.5 bg-red-100 dark:bg-red-500/20 text-red-700 dark:text-red-400 rounded-full">
                          Inactive
                        </span>
                      )}
                    </div>
                  </div>
                </div>
                
                {/* Actions Dropdown - Only for non-admin, non-self members */}
                {!member.is_admin && member.id !== user?.id && (
                  <div className="relative flex-shrink-0">
                    <button
                      onClick={() => toggleDropdown(member.id)}
                      className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-white/10 transition-colors"
                    >
                      <MoreVertical size={18} />
                    </button>
                    
                    {openDropdownId === member.id && (
                      <div className="absolute right-0 mt-2 w-48 bg-white dark:bg-[#1a1a1a] rounded-xl shadow-lg border border-gray-200 dark:border-white/10 z-50 py-1">
                        <button
                          onClick={() => openEditModal(member)}
                          className="w-full text-left px-4 py-2.5 text-sm hover:bg-gray-100 dark:hover:bg-white/5 flex items-center gap-2 transition-colors"
                        >
                          <Edit2 size={14} />
                          Edit Member
                        </button>
                        <button
                          onClick={() => openResetPasswordModal(member)}
                          className="w-full text-left px-4 py-2.5 text-sm hover:bg-gray-100 dark:hover:bg-white/5 flex items-center gap-2 transition-colors"
                        >
                          <Key size={14} />
                          Reset Password
                        </button>
                        <button
                          onClick={() => openStatusModal(member, member.is_active ? 'deactivate' : 'activate')}
                          className="w-full text-left px-4 py-2.5 text-sm hover:bg-gray-100 dark:hover:bg-white/5 flex items-center gap-2 transition-colors"
                        >
                          {member.is_active ? <Lock size={14} /> : <Unlock size={14} />}
                          {member.is_active ? 'Deactivate' : 'Activate'}
                        </button>
                        <button
                          onClick={() => openDeleteModal(member)}
                          className="w-full text-left px-4 py-2.5 text-sm text-red-600 hover:bg-red-50 dark:hover:bg-red-500/10 flex items-center gap-2 transition-colors"
                        >
                          <Trash2 size={14} />
                          Remove Member
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Member Details */}
              <div className="space-y-2 border-t border-gray-200 dark:border-white/10 pt-4">
                <div className="flex items-center gap-2 text-sm">
                  <Mail size={14} className="text-gray-400" />
                  <span className="text-gray-600 dark:text-gray-400">{member.email}</span>
                </div>
                <div className="flex items-center gap-2 text-sm">
                  <Calendar size={14} className="text-gray-400" />
                  <span className="text-gray-600 dark:text-gray-400">
                    Joined {new Date(member.created_at).toLocaleDateString()}
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add Member Modal */}
      {showAddModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-[#1a1a1a] rounded-2xl max-w-md w-full max-h-[90vh] overflow-y-auto">
            <div className="sticky top-0 bg-white dark:bg-[#1a1a1a] border-b border-gray-200 dark:border-white/10 p-6 flex justify-between items-center">
              <h2 className="text-xl font-bold">Add Family Member</h2>
              <button onClick={() => setShowAddModal(false)} className="p-1 rounded-lg hover:bg-gray-100">
                <X size={20} />
              </button>
            </div>
            
            <form onSubmit={handleAddMember} className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium mb-2">Full Name *</label>
                <input
                  type="text"
                  value={formData.full_name}
                  onChange={(e) => setFormData({ ...formData, full_name: e.target.value })}
                  className="w-full px-4 py-2 rounded-lg border border-gray-300 dark:border-white/10 bg-white dark:bg-white/5 focus:ring-2 focus:ring-primary-500"
                  placeholder="John Doe"
                  required
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium mb-2">Email *</label>
                <input
                  type="email"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  className="w-full px-4 py-2 rounded-lg border border-gray-300 dark:border-white/10 bg-white dark:bg-white/5 focus:ring-2 focus:ring-primary-500"
                  placeholder="john@example.com"
                  required
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium mb-2">Role</label>
                <select
                  value={formData.role_id}
                  onChange={(e) => setFormData({ ...formData, role_id: e.target.value })}
                  className="w-full px-4 py-2 rounded-lg border border-gray-300 dark:border-white/10 bg-white dark:bg-white/5 focus:ring-2 focus:ring-primary-500"
                >
                  <option value="">Select a role</option>
                  {roles.map(role => (
                    <option key={role.id} value={role.id}>{role.name}</option>
                  ))}
                </select>
                {roles.length === 0 && (
                  <p className="text-xs text-amber-500 mt-1">No roles available. Please create roles in Settings first.</p>
                )}
              </div>
              
              <div>
                <label className="block text-sm font-medium mb-2">Temporary Password</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={generatedPassword}
                    readOnly
                    className="flex-1 px-4 py-2 rounded-lg border border-gray-300 dark:border-white/10 bg-gray-50 dark:bg-white/5 font-mono text-sm"
                    placeholder="Click Generate"
                  />
                  <button
                    type="button"
                    onClick={generateRandomPassword}
                    className="px-3 py-2 bg-gray-100 dark:bg-white/10 rounded-lg hover:bg-gray-200 transition-colors"
                  >
                    Generate
                  </button>
                </div>
                <p className="text-xs text-gray-500 mt-1">Leave empty to auto-generate</p>
              </div>
              
              <div className="flex justify-end gap-3 pt-4">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 rounded-lg border border-gray-300 dark:border-white/10 hover:bg-gray-700 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-primary-500 hover:bg-primary-600 text-white flex items-center gap-2 transition-colors"
                >
                  <Check size={16} />
                  Add Member
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Member Modal */}
      {showEditModal && selectedMember && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-[#1a1a1a] rounded-2xl max-w-md w-full">
            <div className="p-6 border-b border-gray-200 dark:border-white/10 flex justify-between items-center">
              <h2 className="text-xl font-bold">Edit Member</h2>
              <button onClick={() => setShowEditModal(false)} className="p-1 rounded-lg hover:bg-gray-100">
                <X size={20} />
              </button>
            </div>
            
            <form onSubmit={handleEditMember} className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium mb-2">Full Name</label>
                <input
                  type="text"
                  value={formData.full_name}
                  onChange={(e) => setFormData({ ...formData, full_name: e.target.value })}
                  className="w-full px-4 py-2 rounded-lg border border-gray-300 dark:border-white/10 bg-white dark:bg-white/5 focus:ring-2 focus:ring-primary-500"
                  required
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium mb-2">Email</label>
                <input
                  type="email"
                  value={formData.email}
                  disabled
                  className="w-full px-4 py-2 rounded-lg border border-gray-300 dark:border-white/10 bg-gray-50 dark:bg-white/10 text-gray-500 cursor-not-allowed"
                />
                <p className="text-xs text-gray-500 mt-1">Email cannot be changed</p>
              </div>
              
              <div>
                <label className="block text-sm font-medium mb-2">Role</label>
                <select
                  value={formData.role_id}
                  onChange={(e) => setFormData({ ...formData, role_id: e.target.value })}
                  className="w-full px-4 py-2 rounded-lg border border-gray-300 dark:border-white/10 bg-white dark:bg-white/5 focus:ring-2 focus:ring-primary-500"
                >
                  <option value="">Select a role</option>
                  {roles.map(role => (
                    <option key={role.id} value={role.id}>{role.name}</option>
                  ))}
                </select>
              </div>
              
              <div className="flex justify-end gap-3 pt-4">
                <button
                  type="button"
                  onClick={() => setShowEditModal(false)}
                  className="px-4 py-2 rounded-lg border border-gray-300 dark:border-white/10 hover:bg-gray-700 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-primary-500 hover:bg-primary-600 text-white flex items-center gap-2 transition-colors"
                >
                  <Check size={16} />
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {showDeleteModal && selectedMember && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-[#1a1a1a] rounded-2xl max-w-md w-full">
            <div className="p-6 text-center">
              <div className="mx-auto w-12 h-12 bg-red-100 dark:bg-red-500/20 rounded-full flex items-center justify-center mb-4">
                <AlertCircle size={24} className="text-red-500" />
              </div>
              <h2 className="text-xl font-bold mb-2">Remove Member</h2>
              <p className="text-gray-500 mb-4">
                Are you sure you want to remove <strong>{selectedMember.full_name}</strong> from your family?
                This action cannot be undone.
              </p>
              <div className="flex gap-3">
                <button
                  onClick={() => setShowDeleteModal(false)}
                  className="flex-1 px-4 py-2 rounded-lg border border-gray-300 dark:border-white/10 hover:bg-gray-700 transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={handleDeleteMember}
                  className="flex-1 px-4 py-2 rounded-lg bg-red-500 hover:bg-red-600 text-white transition-colors"
                >
                  Remove
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Reset Password Confirmation Modal */}
      {showResetPasswordModal && selectedMember && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-[#1a1a1a] rounded-2xl max-w-md w-full">
            <div className="p-6 text-center">
              <div className="mx-auto w-12 h-12 bg-yellow-100 dark:bg-yellow-500/20 rounded-full flex items-center justify-center mb-4">
                <Key size={24} className="text-yellow-500" />
              </div>
              <h2 className="text-xl font-bold mb-2">Reset Password</h2>
              <p className="text-gray-500 mb-4">
                Are you sure you want to reset the password for <strong>{selectedMember.full_name}</strong>?
                A new temporary password will be generated.
              </p>
              <div className="flex gap-3">
                <button
                  onClick={() => setShowResetPasswordModal(false)}
                  className="flex-1 px-4 py-2 rounded-lg border border-gray-300 dark:border-white/10 hover:bg-gray-700 transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={handleResetPassword}
                  className="flex-1 px-4 py-2 rounded-lg bg-yellow-500 hover:bg-yellow-600 text-white transition-colors"
                >
                  Reset Password
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Password Display Modal */}
      {showPasswordDisplayModal && resetPasswordData && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-[#1a1a1a] rounded-2xl max-w-md w-full">
            <div className="p-6 text-center">
              <div className="mx-auto w-12 h-12 bg-green-100 dark:bg-green-500/20 rounded-full flex items-center justify-center mb-4">
                <Check size={24} className="text-green-500" />
              </div>
              <h2 className="text-xl font-bold mb-2">Password Generated</h2>
              <p className="text-gray-500 mb-4">
                Temporary password for <strong>{resetPasswordData.memberName}</strong>:
              </p>
              <div className="bg-gray-100 dark:bg-white/10 p-3 rounded-lg mb-4">
                <code className="text-lg font-mono">{resetPasswordData.password}</code>
              </div>
              <div className="flex gap-3">
                <button
                  onClick={() => copyToClipboard(resetPasswordData.password)}
                  className="flex-1 px-4 py-2 rounded-lg border border-gray-300 dark:border-white/10 hover:bg-gray-700 transition-colors flex items-center justify-center gap-2"
                >
                  <Copy size={16} />
                  Copy
                </button>
                <button
                  onClick={() => {
                    setShowPasswordDisplayModal(false);
                    setResetPasswordData(null);
                  }}
                  className="flex-1 px-4 py-2 rounded-lg bg-primary-500 hover:bg-primary-700 text-white transition-colors"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Status Change Modal */}
      {showStatusModal && selectedMember && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-[#1a1a1a] rounded-2xl max-w-md w-full">
            <div className="p-6 text-center">
              <div className={`mx-auto w-12 h-12 rounded-full flex items-center justify-center mb-4 ${
                statusAction === 'activate' 
                  ? 'bg-green-100 dark:bg-green-500/20' 
                  : 'bg-red-100 dark:bg-red-500/20'
              }`}>
                {statusAction === 'activate' 
                  ? <UserCheck size={24} className="text-green-500" />
                  : <UserX size={24} className="text-red-500" />
                }
              </div>
              <h2 className="text-xl font-bold mb-2">
                {statusAction === 'activate' ? 'Activate Member' : 'Deactivate Member'}
              </h2>
              <p className="text-gray-500 mb-4">
                Are you sure you want to {statusAction} <strong>{selectedMember.full_name}</strong>?
                {statusAction === 'deactivate' && ' They will not be able to login until reactivated.'}
                {statusAction === 'activate' && ' They will regain access to the system.'}
              </p>
              <div className="flex gap-3">
                <button
                  onClick={() => setShowStatusModal(false)}
                  className="flex-1 px-4 py-2 rounded-lg border border-gray-300 dark:border-white/10 hover:bg-gray-700 transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={handleToggleStatus}
                  className={`flex-1 px-4 py-2 rounded-lg text-white transition-colors ${
                    statusAction === 'activate' 
                      ? 'bg-green-500 hover:bg-green-600' 
                      : 'bg-red-500 hover:bg-red-600'
                  }`}
                >
                  {statusAction === 'activate' ? 'Activate' : 'Deactivate'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Family;