import React, { useState, useEffect } from 'react';
import { 
  Shield, 
  Plus, 
  Edit2, 
  Trash2, 
  X, 
  Check, 
  Users, 
  DollarSign, 
  TrendingDown, 
  PiggyBank, 
  LayoutDashboard, 
  Target, 
  FolderKanban, 
  Settings as SettingsIcon, 
  Eye,
  AlertCircle
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { PERMISSIONS, PERMISSION_GROUPS } from '../../constants/permissions';
import axios from 'axios';
import toast from 'react-hot-toast';

const API_URL = 'http://localhost:5000/api';

const RoleManagement = () => {
  const { user, token } = useAuth();
  const [roles, setRoles] = useState([]);
  const [showModal, setShowModal] = useState(false);
  const [editingRole, setEditingRole] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    permissions: []
  });

  // Fetch roles
  useEffect(() => {
    fetchRoles();
  }, []);

  const fetchRoles = async () => {
    try {
      setLoading(true);
      const response = await axios.get(`${API_URL}/roles`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setRoles(response.data.roles || []);
    } catch (error) {
      console.error('Error fetching roles:', error);
      if (error.response?.status === 403) {
        toast.error('You need admin permission to manage roles');
      } else {
        toast.error('Failed to load roles');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleOpenModal = (role = null) => {
    if (role) {
      setEditingRole(role);
      setFormData({
        name: role.name,
        description: role.description || '',
        permissions: role.permissions || []
      });
    } else {
      setEditingRole(null);
      setFormData({
        name: '',
        description: '',
        permissions: []
      });
    }
    setShowModal(true);
  };

  const handleCloseModal = () => {
    setShowModal(false);
    setEditingRole(null);
    setFormData({
      name: '',
      description: '',
      permissions: []
    });
  };

  const handlePermissionToggle = (permission) => {
    // Find if this permission belongs to a mutually exclusive group
    let exclusiveGroupInfo = null;
    
    for (const [module, group] of Object.entries(PERMISSION_GROUPS)) {
      const mutualExclusiveRules = group.mutuallyExclusive || [];
      
      for (const rule of mutualExclusiveRules) {
        if (rule.group.includes(permission)) {
          exclusiveGroupInfo = { rule, moduleName: group.name };
          break;
        }
      }
      if (exclusiveGroupInfo) break;
    }
    
    // If trying to ADD this permission (not remove)
    if (!formData.permissions.includes(permission)) {
      // Check mutual exclusion
      if (exclusiveGroupInfo) {
        const { rule } = exclusiveGroupInfo;
        const selectedCount = rule.group.filter(p => formData.permissions.includes(p)).length;
        
        if (selectedCount >= rule.max) {
          toast.error(exclusiveGroupInfo.rule.message || `Cannot select more than ${rule.max} permission from this group`);
          return;
        }
        
        // Remove other conflicting permissions
        const conflictingPermissions = rule.group.filter(p => p !== permission);
        if (conflictingPermissions.length > 0) {
          setFormData(prev => ({
            ...prev,
            permissions: prev.permissions.filter(p => !conflictingPermissions.includes(p))
          }));
        }
      }
    }
    
    // Toggle the permission
    setFormData(prev => ({
      ...prev,
      permissions: prev.permissions.includes(permission)
        ? prev.permissions.filter(p => p !== permission)
        : [...prev.permissions, permission]
    }));
  };

  const handleModuleToggle = (modulePermissions, module) => {
    const allSelected = modulePermissions.every(p => formData.permissions.includes(p));
    const mutualExclusiveRules = PERMISSION_GROUPS[module]?.mutuallyExclusive || [];
    
    if (allSelected) {
      setFormData(prev => ({
        ...prev,
        permissions: prev.permissions.filter(p => !modulePermissions.includes(p))
      }));
    } else {
      let newPermissions = [...formData.permissions];
      let hasConflict = false;
      
      for (const permission of modulePermissions) {
        if (!newPermissions.includes(permission)) {
          for (const rule of mutualExclusiveRules) {
            if (rule.group.includes(permission)) {
              const selectedCount = rule.group.filter(p => newPermissions.includes(p)).length;
              if (selectedCount >= rule.max) {
                toast.error(rule.message || `Cannot add ${permission} due to conflict`);
                hasConflict = true;
                break;
              }
              const conflicting = rule.group.filter(p => p !== permission);
              newPermissions = newPermissions.filter(p => !conflicting.includes(p));
            }
          }
          if (!hasConflict && !newPermissions.includes(permission)) {
            newPermissions.push(permission);
          }
        }
      }
      
      if (!hasConflict) {
        setFormData(prev => ({
          ...prev,
          permissions: newPermissions
        }));
      }
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (!formData.name.trim()) {
      toast.error('Role name is required');
      return;
    }
    
    setSaving(true);
    try {
      if (editingRole) {
        await axios.put(`${API_URL}/roles/${editingRole.id}`, {
          name: formData.name,
          description: formData.description,
          permissions: formData.permissions
        }, {
          headers: { Authorization: `Bearer ${token}` }
        });
        toast.success('Role updated successfully');
      } else {
        await axios.post(`${API_URL}/roles`, {
          name: formData.name,
          description: formData.description,
          permissions: formData.permissions
        }, {
          headers: { Authorization: `Bearer ${token}` }
        });
        toast.success('Role created successfully');
      }
      fetchRoles();
      handleCloseModal();
    } catch (error) {
      console.error('Error saving role:', error);
      toast.error(error.response?.data?.error || 'Failed to save role');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteRole = async (roleId, roleName) => {
    if (roleName === 'Default Member') {
      toast.error('Cannot delete the default role');
      return;
    }
    
    if (!window.confirm(`Are you sure you want to delete "${roleName}"? This action cannot be undone.`)) {
      return;
    }

    try {
      await axios.delete(`${API_URL}/roles/${roleId}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      toast.success('Role deleted successfully');
      fetchRoles();
    } catch (error) {
      console.error('Error deleting role:', error);
      toast.error(error.response?.data?.error || 'Failed to delete role');
    }
  };

  const getModuleIcon = (moduleName) => {
    const icons = {
      income: <DollarSign size={18} />,
      expense: <TrendingDown size={18} />,
      savings: <PiggyBank size={18} />,
      dashboard: <LayoutDashboard size={18} />,
      planning: <Target size={18} />,
      approvals: <Eye size={18} />,
      records: <FolderKanban size={18} />,
    };
    return icons[moduleName] || <Shield size={18} />;
  };

  const getPermissionDisplayName = (permission) => {
    return permission
      .replace(/([A-Z])/g, ' $1')
      .trim()
      .toLowerCase()
      .replace(/^./, str => str.toUpperCase());
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-500"></div>
      </div>
    );
  }

  // Check if user has admin permission
  if (!user?.is_admin) {
    return (
      <div className="bg-white dark:bg-white/5 rounded-2xl p-12 text-center border border-gray-200 dark:border-white/10">
        <Shield size={48} className="mx-auto text-gray-400 mb-4" />
        <h3 className="text-lg font-medium mb-2 text-gray-900 dark:text-white">Access Denied</h3>
        <p className="text-gray-500">You need administrator permission to manage roles.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-xl font-bold">Role Management</h2>
          <p className="text-gray-500 dark:text-gray-400 text-sm mt-1">
            Create and manage roles with granular permissions
          </p>
        </div>
        <button
          onClick={() => handleOpenModal()}
          className="finwise-button-primary flex items-center gap-2"
        >
          <Plus size={18} />
          Create New Role
        </button>
      </div>

      {/* Roles Grid */}
      {roles.length === 0 ? (
        <div className="finwise-card p-12 text-center">
          <Shield size={48} className="mx-auto text-gray-400 mb-4" />
          <h3 className="text-lg font-medium mb-2">No Roles Created</h3>
          <p className="text-gray-500 mb-4">Create your first role to start managing permissions</p>
          <button
            onClick={() => handleOpenModal()}
            className="finwise-button-primary inline-flex items-center gap-2"
          >
            <Plus size={18} />
            Create First Role
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {roles.map((role) => (
            <div key={role.id} className="finwise-card p-6 hover:shadow-lg transition-all duration-200">
              <div className="flex items-start justify-between mb-4">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-primary-50 dark:bg-primary-500/20 rounded-xl">
                    <Shield size={24} className="text-primary-500" />
                  </div>
                  <div>
                    <h3 className="font-semibold text-lg">{role.name}</h3>
                    {role.description && (
                      <p className="text-sm text-gray-500">{role.description}</p>
                    )}
                  </div>
                </div>
                {role.name !== 'Default Member' && (
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => handleOpenModal(role)}
                      className="p-2 text-gray-500 hover:text-primary-500 transition-colors"
                      title="Edit Role"
                    >
                      <Edit2 size={16} />
                    </button>
                    <button
                      onClick={() => handleDeleteRole(role.id, role.name)}
                      className="p-2 text-gray-500 hover:text-red-500 transition-colors"
                      title="Delete Role"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                )}
              </div>
              
              <div className="border-t border-gray-200 dark:border-white/10 pt-4">
                <p className="text-sm text-gray-500 mb-2">
                  {role.permissions?.length || 0} permission{role.permissions?.length !== 1 ? 's' : ''} assigned
                </p>
                <div className="flex flex-wrap gap-1">
                  {role.permissions?.slice(0, 3).map((perm, idx) => (
                    <span key={idx} className="text-xs px-2 py-1 bg-gray-100 dark:bg-white/5 rounded-full">
                      {getPermissionDisplayName(perm)}
                    </span>
                  ))}
                  {role.permissions?.length > 3 && (
                    <span className="text-xs px-2 py-1 bg-gray-100 dark:bg-white/5 rounded-full">
                      +{role.permissions.length - 3} more
                    </span>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create/Edit Role Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-[#111111] rounded-2xl max-w-4xl w-full max-h-[90vh] overflow-y-auto shadow-2xl border border-gray-200 dark:border-white/10 animate-in zoom-in-95 duration-200">
            <div className="sticky top-0 bg-white dark:bg-[#111111] border-b border-gray-200 dark:border-white/10 p-6 flex justify-between items-center">
              <h2 className="text-xl font-bold">
                {editingRole ? 'Edit Role' : 'Create New Role'}
              </h2>
              <button
                onClick={handleCloseModal}
                className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-white/10"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-6">
              {/* Basic Information */}
              <div className="space-y-4">
                <h3 className="text-lg font-semibold">Basic Information</h3>
                <div className="grid grid-cols-1 gap-4">
                  <div>
                    <label className="block text-sm font-medium mb-2">Role Name *</label>
                    <input
                      type="text"
                      value={formData.name}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                      className="w-full px-4 py-2 rounded-xl border border-gray-300 dark:border-white/10 bg-white dark:bg-white/5 focus:ring-2 focus:ring-primary-500"
                      placeholder="e.g., Budget Manager, Read Only, Accountant"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium mb-2">Description</label>
                    <textarea
                      value={formData.description}
                      onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                      className="w-full px-4 py-2 rounded-xl border border-gray-300 dark:border-white/10 bg-white dark:bg-white/5 focus:ring-2 focus:ring-primary-500"
                      rows="2"
                      placeholder="Describe what this role can do..."
                    />
                  </div>
                </div>
              </div>

              {/* Permissions Section */}
              <div className="space-y-4">
                <div>
                  <h3 className="text-lg font-semibold">Permissions</h3>
                  <p className="text-sm text-gray-500 mt-1">
                    Select the permissions this role should have. <span className="text-amber-500">Note: Direct Add and Request Add cannot be selected together.</span>
                  </p>
                </div>

                {Object.entries(PERMISSION_GROUPS).map(([module, group]) => {
                  const modulePermissions = group.permissions;
                  const allSelected = modulePermissions.every(p => formData.permissions.includes(p));
                  const someSelected = modulePermissions.some(p => formData.permissions.includes(p));

                  return (
                    <div key={module} className="border border-gray-200 dark:border-white/10 rounded-xl overflow-hidden">
                      <div className="bg-gray-50 dark:bg-white/5 p-4 flex items-center justify-between flex-wrap gap-2">
                        <div className="flex items-center gap-3">
                          {getModuleIcon(module)}
                          <span className="font-semibold">{group.name}</span>
                          {someSelected && !allSelected && (
                            <span className="text-xs text-primary-500">(Partial)</span>
                          )}
                          {allSelected && (
                            <span className="text-xs text-green-500">(All)</span>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => handleModuleToggle(modulePermissions, module)}
                          className={`text-sm px-3 py-1 rounded-lg transition-colors ${
                            allSelected
                              ? 'bg-red-500 hover:bg-red-600 text-white'
                              : 'bg-primary-500 hover:bg-primary-600 text-white'
                          }`}
                        >
                          {allSelected ? 'Deselect All' : 'Select All'}
                        </button>
                      </div>
                      <div className="p-4 grid grid-cols-1 md:grid-cols-2 gap-2 max-h-60 overflow-y-auto">
                        {modulePermissions.map((permission) => {
                          const permissionName = getPermissionDisplayName(permission);
                          const isExclusive = group.mutuallyExclusive?.some(rule => rule.group.includes(permission));
                          
                          return (
                            <label
                              key={permission}
                              className={`flex items-center gap-3 p-2 rounded-lg hover:bg-gray-50 dark:hover:bg-white/5 cursor-pointer ${isExclusive ? 'border-l-2 border-l-amber-500 pl-3' : ''}`}
                            >
                              <input
                                type="checkbox"
                                checked={formData.permissions.includes(permission)}
                                onChange={() => handlePermissionToggle(permission)}
                                className="w-4 h-4 text-primary-500 rounded focus:ring-primary-500"
                              />
                              <span className="text-sm capitalize">{permissionName}</span>
                              {isExclusive && (
                                <span className="text-xs text-amber-500 ml-auto">(Exclusive)</span>
                              )}
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Form Actions */}
              <div className="flex justify-end gap-3 pt-4 border-t border-gray-200 dark:border-white/10">
                <button
                  type="button"
                  onClick={handleCloseModal}
                  className="px-4 py-2 rounded-lg border border-gray-300 dark:border-white/10 hover:bg-gray-50 dark:hover:bg-white/5 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-lg bg-primary-500 hover:bg-primary-600 text-white transition-colors flex items-center gap-2"
                >
                  {saving ? (
                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                  ) : (
                    <Check size={18} />
                  )}
                  {editingRole ? 'Update Role' : 'Create Role'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default RoleManagement;