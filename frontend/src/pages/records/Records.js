import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Folder,
  Plus,
  Edit2,
  Trash2,
  Eye,
  Search,
  Filter,
  Download,
  RefreshCw,
  X,
  Check,
  Calendar,
  AlertCircle,
  Clock,
  FileText,
  Image,
  File,
  FileSpreadsheet,
  FileArchive,
  Lock,
  Unlock,
  Users,
  Globe,
  Eye as EyeIcon,
  Share2,
  Archive,
  Upload,
  Tag,
  Trash,
  HardDrive,
  ChevronDown,
  ChevronUp,
  AlertTriangle
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import usePermission from '../../hooks/usePermission';
import axios from 'axios';
import toast from 'react-hot-toast';

const API_URL = 'http://localhost:5000/api';

const Records = () => {
  const { user, token } = useAuth();
  const {
    canViewAllRecords,
    canViewOwnRecords,
    canAddRecord,
    canEditRecord,
    canEditOwnRecord,
    canDeleteRecord,
    canDeleteOwnRecord,
    canShareRecord,
    canDownloadRecord,
    canArchiveRecord
  } = usePermission();

  const isAdmin = user?.is_admin;
  const canView = canViewAllRecords() || canViewOwnRecords() || isAdmin;
  const canAdd = canAddRecord() || isAdmin;
  const canEditAny = canEditRecord() || isAdmin;
  const canDeleteAny = canDeleteRecord() || isAdmin;

  // State
  const [records, setRecords] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [privacyFilter, setPrivacyFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [dateRange, setDateRange] = useState({ start: '', end: '' });
  const [viewMode, setViewMode] = useState('grid');
  const [showFilters, setShowFilters] = useState(false);
  const [selectedItems, setSelectedItems] = useState([]);
  const [selectAll, setSelectAll] = useState(false);
  const [showAddModal, setShowAddModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [showShareModal, setShowShareModal] = useState(false);
  const [showBulkDeleteModal, setShowBulkDeleteModal] = useState(false);
  const [showBulkArchiveModal, setShowBulkArchiveModal] = useState(false);
  const [selectedRecord, setSelectedRecord] = useState(null);
  const [shareEmail, setShareEmail] = useState('');
  const [sharePermission, setSharePermission] = useState('view');

  // Form state
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    category_id: '',
    date: new Date().toISOString().split('T')[0],
    privacy_level: 'family',
    tags: '',
    expiry_date: ''
  });
  const [selectedFile, setSelectedFile] = useState(null);
  const [uploadProgress, setUploadProgress] = useState(0);

  // File input ref
  const fileInputRef = useRef(null);

  // Privacy options
  const privacyOptions = [
    { value: 'public', label: 'Public', icon: Globe, description: 'All family members can view' },
    { value: 'family', label: 'Family', icon: Users, description: 'All family members can view' },
    { value: 'private', label: 'Private', icon: Lock, description: 'Only you and admin can view' }
  ];

  // File type icons
  const getFileIcon = (filename) => {
    const ext = filename?.split('.').pop()?.toLowerCase();
    if (['jpg', 'jpeg', 'png', 'gif', 'webp'].includes(ext)) return <Image size={20} />;
    if (['pdf'].includes(ext)) return <FileText size={20} />;
    if (['xls', 'xlsx', 'csv'].includes(ext)) return <FileSpreadsheet size={20} />;
    if (['zip', 'rar', '7z'].includes(ext)) return <FileArchive size={20} />;
    if (['doc', 'docx'].includes(ext)) return <FileText size={20} />;
    return <File size={20} />;
  };

  const formatFileSize = (bytes) => {
    if (!bytes) return '0 B';
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(1024));
    return `${(bytes / Math.pow(1024, i)).toFixed(1)} ${sizes[i]}`;
  };

  const getPrivacyIcon = (level) => {
    switch(level) {
      case 'public': return <Globe size={14} />;
      case 'private': return <Lock size={14} />;
      default: return <Users size={14} />;
    }
  };

  const getPrivacyLabel = (level) => {
    switch(level) {
      case 'public': return 'Public';
      case 'private': return 'Private';
      default: return 'Family';
    }
  };

  // Fetch data
  useEffect(() => {
    if (canView) {
      fetchRecords();
      fetchCategories();
    }
  }, []);

  const fetchRecords = async () => {
    try {
      setLoading(true);
      const response = await axios.get(`${API_URL}/records`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setRecords(response.data.records || []);
    } catch (error) {
      console.error('Error fetching records:', error);
      toast.error('Failed to load records');
    } finally {
      setLoading(false);
    }
  };

  const fetchCategories = async () => {
    try {
      const response = await axios.get(`${API_URL}/records/categories`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setCategories(response.data.categories || []);
    } catch (error) {
      console.error('Error fetching categories:', error);
      setCategories([]);
    }
  };

  const handleAddRecord = async (e) => {
    e.preventDefault();
    if (!formData.title || !selectedFile) {
      toast.error('Please fill all required fields and select a file');
      return;
    }

    const formDataObj = new FormData();
    formDataObj.append('title', formData.title);
    formDataObj.append('description', formData.description);
    formDataObj.append('category_id', formData.category_id);
    formDataObj.append('date', formData.date);
    formDataObj.append('privacy_level', formData.privacy_level);
    formDataObj.append('tags', formData.tags);
    formDataObj.append('expiry_date', formData.expiry_date);
    formDataObj.append('file', selectedFile);

    try {
      const response = await axios.post(`${API_URL}/records`, formDataObj, {
        headers: { 
          Authorization: `Bearer ${token}`,
          'Content-Type': 'multipart/form-data'
        },
        onUploadProgress: (progressEvent) => {
          const percent = Math.round((progressEvent.loaded * 100) / progressEvent.total);
          setUploadProgress(percent);
        }
      });
      toast.success('Record added successfully');
      setShowAddModal(false);
      resetForm();
      fetchRecords();
    } catch (error) {
      toast.error(error.response?.data?.error || 'Failed to add record');
    } finally {
      setUploadProgress(0);
    }
  };

  const handleEditRecord = async (e) => {
    e.preventDefault();
    
    const updateData = new FormData();
    updateData.append('title', formData.title);
    updateData.append('description', formData.description);
    updateData.append('category_id', formData.category_id);
    updateData.append('date', formData.date);
    updateData.append('privacy_level', formData.privacy_level);
    updateData.append('tags', formData.tags);
    updateData.append('expiry_date', formData.expiry_date);
    if (selectedFile) {
      updateData.append('file', selectedFile);
    }

    try {
      await axios.put(`${API_URL}/records/${selectedRecord.id}`, updateData, {
        headers: { 
          Authorization: `Bearer ${token}`,
          'Content-Type': 'multipart/form-data'
        }
      });
      toast.success('Record updated successfully');
      setShowEditModal(false);
      resetForm();
      fetchRecords();
    } catch (error) {
      toast.error(error.response?.data?.error || 'Failed to update record');
    }
  };

  const handleDeleteRecord = async () => {
    try {
      await axios.delete(`${API_URL}/records/${selectedRecord.id}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      toast.success('Record deleted successfully');
      setShowDeleteModal(false);
      setSelectedRecord(null);
      fetchRecords();
    } catch (error) {
      toast.error('Failed to delete record');
    }
  };

  const handleShareRecord = async () => {
    if (!shareEmail.trim()) {
      toast.error('Please enter an email address');
      return;
    }

    try {
      await axios.post(`${API_URL}/records/${selectedRecord.id}/share`, {
        email: shareEmail,
        permission: sharePermission
      }, {
        headers: { Authorization: `Bearer ${token}` }
      });
      toast.success(`Record shared with ${shareEmail}`);
      setShowShareModal(false);
      setShareEmail('');
      setSharePermission('view');
    } catch (error) {
      toast.error('Failed to share record');
    }
  };

  const handleDownloadRecord = async (record) => {
    try {
      const response = await axios.get(`${API_URL}/records/${record.id}/download`, {
        headers: { Authorization: `Bearer ${token}` },
        responseType: 'blob'
      });
      
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', record.filename);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      
      toast.success('Download started');
    } catch (error) {
      toast.error('Failed to download file');
    }
  };

  const handleArchiveRecord = async (record) => {
    try {
      await axios.put(`${API_URL}/records/${record.id}/archive`, {}, {
        headers: { Authorization: `Bearer ${token}` }
      });
      toast.success(record.is_archived ? 'Record restored' : 'Record archived');
      fetchRecords();
    } catch (error) {
      toast.error('Failed to update record status');
    }
  };

  const handleBulkDelete = async () => {
    try {
      await axios.post(`${API_URL}/records/bulk-delete`, { ids: selectedItems }, {
        headers: { Authorization: `Bearer ${token}` }
      });
      toast.success(`${selectedItems.length} records deleted`);
      setSelectedItems([]);
      setShowBulkDeleteModal(false);
      fetchRecords();
    } catch (error) {
      toast.error('Failed to delete records');
    }
  };

  const handleBulkArchive = async () => {
    try {
      await axios.post(`${API_URL}/records/bulk-archive`, { ids: selectedItems }, {
        headers: { Authorization: `Bearer ${token}` }
      });
      toast.success(`${selectedItems.length} records archived`);
      setSelectedItems([]);
      setShowBulkArchiveModal(false);
      fetchRecords();
    } catch (error) {
      toast.error('Failed to archive records');
    }
  };

  const resetForm = () => {
    setFormData({
      title: '',
      description: '',
      category_id: '',
      date: new Date().toISOString().split('T')[0],
      privacy_level: 'family',
      tags: '',
      expiry_date: ''
    });
    setSelectedFile(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
    setSelectedRecord(null);
  };

  const openEditModal = (record) => {
    if (!canEdit(record)) {
      toast.error('You do not have permission to edit this record');
      return;
    }
    setSelectedRecord(record);
    setFormData({
      title: record.title,
      description: record.description || '',
      category_id: record.category_id || '',
      date: record.date.split('T')[0],
      privacy_level: record.privacy_level,
      tags: record.tags?.join(', ') || '',
      expiry_date: record.expiry_date?.split('T')[0] || ''
    });
    setSelectedFile(null);
    setShowEditModal(true);
  };

  const openDeleteModal = (record) => {
    if (!canDelete(record)) {
      toast.error('You do not have permission to delete this record');
      return;
    }
    setSelectedRecord(record);
    setShowDeleteModal(true);
  };

  const openDetailModal = (record) => {
    setSelectedRecord(record);
    setShowDetailModal(true);
  };

  const openShareModal = (record) => {
    if (!canShare(record)) {
      toast.error('You do not have permission to share this record');
      return;
    }
    setSelectedRecord(record);
    setShowShareModal(true);
  };

  const canEdit = (record) => {
    if (canEditAny()) return true;
    if (canEditOwnRecord() && record.user_id === user?.id) return true;
    return false;
  };

  const canDelete = (record) => {
    if (canDeleteAny()) return true;
    if (canDeleteOwnRecord() && record.user_id === user?.id) return true;
    return false;
  };

  const canShare = (record) => {
    if (canShareRecord() || isAdmin) return true;
    return false;
  };

  const canDownload = (record) => {
    if (canDownloadRecord() || isAdmin) return true;
    if (record.privacy_level === 'private' && record.user_id !== user?.id) return false;
    if (record.privacy_level === 'family') return true;
    if (record.privacy_level === 'public') return true;
    return false;
  };

  const canViewRecord = (record) => {
    if (canViewAllRecords() || isAdmin) return true;
    if (canViewOwnRecords() && record.user_id === user?.id) return true;
    if (record.privacy_level === 'public') return true;
    if (record.privacy_level === 'family') return true;
    return false;
  };

  const getFilteredRecords = () => {
    let filtered = [...records];
    
    // Filter by view permission
    filtered = filtered.filter(r => canViewRecord(r));
    
    if (searchTerm) {
      filtered = filtered.filter(r => 
        r.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
        r.description?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        r.tags?.some(tag => tag.toLowerCase().includes(searchTerm.toLowerCase()))
      );
    }
    if (privacyFilter !== 'all') {
      filtered = filtered.filter(r => r.privacy_level === privacyFilter);
    }
    if (categoryFilter !== 'all') {
      filtered = filtered.filter(r => r.category_id === categoryFilter);
    }
    if (statusFilter === 'active') {
      filtered = filtered.filter(r => !r.is_archived);
    } else if (statusFilter === 'archived') {
      filtered = filtered.filter(r => r.is_archived);
    }
    if (dateRange.start) {
      filtered = filtered.filter(r => new Date(r.date) >= new Date(dateRange.start));
    }
    if (dateRange.end) {
      filtered = filtered.filter(r => new Date(r.date) <= new Date(dateRange.end));
    }
    
    return filtered.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
  };

  const filteredRecords = getFilteredRecords();
  const activeFilterCount = [privacyFilter !== 'all', categoryFilter !== 'all', statusFilter !== 'all', dateRange.start, dateRange.end].filter(Boolean).length;

  if (loading) {
    return (
      <div className="flex justify-center items-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-500"></div>
      </div>
    );
  }

  if (!canView) {
    return (
      <div className="min-h-[400px] flex items-center justify-center">
        <div className="text-center">
          <AlertTriangle size={48} className="mx-auto text-red-500 mb-4" />
          <h2 className="text-xl font-semibold mb-2">Access Denied</h2>
          <p className="text-gray-500">You don't have permission to access the Records page</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Records Management</h1>
          <p className="text-gray-500 dark:text-gray-400 text-sm mt-1">Store and manage all your important documents</p>
        </div>
        {canAdd && (
          <button 
            onClick={() => setShowAddModal(true)} 
            className="px-5 py-2.5 rounded-xl bg-primary-500 hover:bg-primary-600 text-white font-medium transition-all flex items-center gap-2 shadow-sm"
          >
            <Plus size={18} />
            Upload Record
          </button>
        )}
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-white/5 rounded-xl p-5 border border-gray-200 dark:border-white/10">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-gray-500 text-sm">Total Records</p>
              <p className="text-2xl font-bold text-gray-900 dark:text-white">{filteredRecords.length}</p>
            </div>
            <div className="w-10 h-10 bg-primary-100 dark:bg-primary-500/20 rounded-xl flex items-center justify-center">
              <Folder size={20} className="text-primary-600" />
            </div>
          </div>
        </div>
        <div className="bg-white dark:bg-white/5 rounded-xl p-5 border border-gray-200 dark:border-white/10">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-gray-500 text-sm">Categories</p>
              <p className="text-2xl font-bold text-gray-900 dark:text-white">{categories.length}</p>
            </div>
            <div className="w-10 h-10 bg-blue-100 dark:bg-blue-500/20 rounded-xl flex items-center justify-center">
              <Tag size={20} className="text-blue-600" />
            </div>
          </div>
        </div>
        <div className="bg-white dark:bg-white/5 rounded-xl p-5 border border-gray-200 dark:border-white/10">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-gray-500 text-sm">Active Records</p>
              <p className="text-2xl font-bold text-green-600">{records.filter(r => !r.is_archived).length}</p>
            </div>
            <div className="w-10 h-10 bg-green-100 dark:bg-green-500/20 rounded-xl flex items-center justify-center">
              <FileText size={20} className="text-green-600" />
            </div>
          </div>
        </div>
        <div className="bg-white dark:bg-white/5 rounded-xl p-5 border border-gray-200 dark:border-white/10">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-gray-500 text-sm">Archived</p>
              <p className="text-2xl font-bold text-gray-500">{records.filter(r => r.is_archived).length}</p>
            </div>
            <div className="w-10 h-10 bg-gray-100 dark:bg-gray-500/20 rounded-xl flex items-center justify-center">
              <Archive size={20} className="text-gray-500" />
            </div>
          </div>
        </div>
      </div>

      {/* Search and Filters */}
      <div className="bg-white dark:bg-white/5 rounded-xl border border-gray-200 dark:border-white/10 overflow-hidden">
        <div className="p-4 border-b border-gray-200 dark:border-white/10">
          <div className="flex flex-col lg:flex-row gap-3">
            <div className="flex-1 relative">
              <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                placeholder="Search records by title, description, or tags..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-11 pr-4 py-2.5 rounded-xl border border-gray-200 dark:border-white/10 bg-white dark:bg-white/5 focus:ring-2 focus:ring-primary-500"
              />
            </div>
            <div className="flex flex-wrap gap-2">
              <button 
                onClick={() => setShowFilters(!showFilters)} 
                className={`px-4 py-2.5 rounded-xl border transition-all flex items-center gap-2 text-sm ${showFilters ? 'bg-primary-500 text-white border-primary-500' : 'border-gray-200 dark:border-white/10 hover:bg-gray-100 dark:hover:bg-white/10'}`}
              >
                <Filter size={16} />
                Filters
                {activeFilterCount > 0 && <span className="ml-1 w-5 h-5 rounded-full bg-primary-500 text-white text-xs flex items-center justify-center">{activeFilterCount}</span>}
              </button>
              <button onClick={fetchRecords} className="px-4 py-2.5 rounded-xl border border-gray-200 dark:border-white/10 hover:bg-gray-100 transition-all">
                <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
              </button>
              <div className="flex rounded-xl overflow-hidden border border-gray-200 dark:border-white/10">
                <button onClick={() => setViewMode('grid')} className={`p-2.5 px-4 transition-all ${viewMode === 'grid' ? 'bg-primary-500 text-white' : 'hover:bg-gray-100'}`}>
                  <Folder size={16} />
                </button>
                <button onClick={() => setViewMode('list')} className={`p-2.5 px-4 transition-all ${viewMode === 'list' ? 'bg-primary-500 text-white' : 'hover:bg-gray-100'}`}>
                  <FileText size={16} />
                </button>
              </div>
            </div>
          </div>

          {showFilters && (
            <div className="mt-4 pt-4 border-t border-gray-200 dark:border-white/10">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="space-y-1">
                  <label className="text-xs text-gray-500 font-medium">Privacy Level</label>
                  <select value={privacyFilter} onChange={(e) => setPrivacyFilter(e.target.value)} className="w-full px-4 py-2 rounded-xl border border-gray-200 dark:border-white/10 bg-white dark:bg-white/5 text-sm">
                    <option value="all">All</option>
                    <option value="public">Public</option>
                    <option value="family">Family</option>
                    <option value="private">Private</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-xs text-gray-500 font-medium">Category</label>
                  <select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} className="w-full px-4 py-2 rounded-xl border border-gray-200 dark:border-white/10 bg-white dark:bg-white/5 text-sm">
                    <option value="all">All Categories</option>
                    {categories.map(cat => (<option key={cat.id} value={cat.id}>{cat.name}</option>))}
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-xs text-gray-500 font-medium">Status</label>
                  <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="w-full px-4 py-2 rounded-xl border border-gray-200 dark:border-white/10 bg-white dark:bg-white/5 text-sm">
                    <option value="all">All</option>
                    <option value="active">Active</option>
                    <option value="archived">Archived</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-xs text-gray-500 font-medium">Date Range</label>
                  <div className="flex gap-2">
                    <input type="date" value={dateRange.start} onChange={(e) => setDateRange({ ...dateRange, start: e.target.value })} className="flex-1 px-3 py-2 rounded-xl border border-gray-200 dark:border-white/10 bg-white dark:bg-white/5 text-sm" placeholder="From" />
                    <input type="date" value={dateRange.end} onChange={(e) => setDateRange({ ...dateRange, end: e.target.value })} className="flex-1 px-3 py-2 rounded-xl border border-gray-200 dark:border-white/10 bg-white dark:bg-white/5 text-sm" placeholder="To" />
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Bulk Actions Bar */}
        {selectedItems.length > 0 && (
          <div className="p-3 bg-primary-50 dark:bg-primary-500/10 border-t border-gray-200 dark:border-white/10 flex items-center justify-between flex-wrap gap-2">
            <span className="text-sm font-medium text-primary-700 dark:text-primary-400">{selectedItems.length} items selected</span>
            <div className="flex gap-2 flex-wrap">
              <button onClick={() => setSelectedItems([])} className="px-3 py-1.5 rounded-lg border border-gray-300 hover:bg-gray-100 text-sm">Deselect All</button>
              {canDeleteAny && (
                <button onClick={() => setShowBulkDeleteModal(true)} className="px-3 py-1.5 rounded-lg bg-red-500 text-white hover:bg-red-600 flex items-center gap-1 text-sm">
                  <Trash2 size={14} /> Delete
                </button>
              )}
              <button onClick={() => setShowBulkArchiveModal(true)} className="px-3 py-1.5 rounded-lg bg-amber-500 text-white hover:bg-amber-600 flex items-center gap-1 text-sm">
                <Archive size={14} /> Archive
              </button>
            </div>
          </div>
        )}

        {/* Records Display - Grid View */}
        {viewMode === 'grid' ? (
          <div className="p-4">
            {filteredRecords.length === 0 ? (
              <div className="text-center py-16 text-gray-500">
                <Folder size={56} className="mx-auto mb-4 opacity-30" />
                <h3 className="text-lg font-medium mb-2">No Records Found</h3>
                <p className="text-sm">Upload your first document to get started</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                {filteredRecords.map(record => (
                  <div key={record.id} className="bg-gray-50 dark:bg-white/5 rounded-xl border border-gray-200 dark:border-white/10 hover:shadow-lg transition-all cursor-pointer group" onClick={() => openDetailModal(record)}>
                    <div className="p-4">
                      <div className="flex items-start justify-between mb-3">
                        <div className="w-12 h-12 rounded-xl bg-primary-100 dark:bg-primary-500/20 flex items-center justify-center">
                          {getFileIcon(record.filename)}
                        </div>
                        <input
                          type="checkbox"
                          checked={selectedItems.includes(record.id)}
                          onChange={(e) => {
                            e.stopPropagation();
                            if (e.target.checked) {
                              setSelectedItems([...selectedItems, record.id]);
                            } else {
                              setSelectedItems(selectedItems.filter(id => id !== record.id));
                            }
                          }}
                          className="w-4 h-4 rounded border-gray-300 text-primary-500 focus:ring-primary-500"
                          onClick={(e) => e.stopPropagation()}
                        />
                      </div>
                      <h4 className="font-semibold text-gray-900 dark:text-white mb-1 line-clamp-1">{record.title}</h4>
                      <p className="text-xs text-gray-500 mb-2 line-clamp-2">{record.description}</p>
                      <div className="flex flex-wrap items-center gap-2 mt-2">
                        <span className={`inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full ${record.privacy_level === 'private' ? 'bg-red-100 text-red-700 dark:bg-red-500/20 dark:text-red-400' : record.privacy_level === 'public' ? 'bg-green-100 text-green-700 dark:bg-green-500/20 dark:text-green-400' : 'bg-blue-100 text-blue-700 dark:bg-blue-500/20 dark:text-blue-400'}`}>
                          {getPrivacyIcon(record.privacy_level)}
                          {getPrivacyLabel(record.privacy_level)}
                        </span>
                        {record.is_archived && (
                          <span className="inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full bg-gray-100 text-gray-600 dark:bg-gray-500/20 dark:text-gray-400">
                            <Archive size={12} /> Archived
                          </span>
                        )}
                      </div>
                      <div className="flex items-center justify-between mt-3 pt-3 border-t border-gray-200 dark:border-white/10">
                        <span className="text-xs text-gray-400">{formatFileSize(record.file_size)}</span>
                        <div className="flex gap-1" onClick={(e) => e.stopPropagation()}>
                          {canDownload(record) && (
                            <button onClick={() => handleDownloadRecord(record)} className="p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-white/10" title="Download">
                              <Download size={14} />
                            </button>
                          )}
                          {canEdit(record) && (
                            <button onClick={() => openEditModal(record)} className="p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-white/10" title="Edit">
                              <Edit2 size={14} />
                            </button>
                          )}
                          {canShare(record) && (
                            <button onClick={() => openShareModal(record)} className="p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-white/10" title="Share">
                              <Share2 size={14} />
                            </button>
                          )}
                          {canDelete(record) && (
                            <button onClick={() => openDeleteModal(record)} className="p-1.5 rounded-lg hover:bg-red-100 text-red-500" title="Delete">
                              <Trash2 size={14} />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : (
          /* List View */
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50 dark:bg-white/5 border-b border-gray-200 dark:border-white/10">
                <tr>
                  <th className="px-4 py-3 w-10"><input type="checkbox" checked={selectAll} onChange={(e) => { setSelectAll(e.target.checked); setSelectedItems(e.target.checked ? filteredRecords.map(r => r.id) : []); }} className="rounded" /></th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Title</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Category</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Privacy</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Date</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Status</th>
                  <th className="px-4 py-3 text-center text-xs font-semibold text-gray-500 uppercase">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-white/5">
                {filteredRecords.length === 0 ? (
                  <tr>
                    <td colSpan="7" className="px-4 py-12 text-center text-gray-500">
                      <Folder size={40} className="mx-auto mb-3 opacity-30" />
                      <p>No records found</p>
                    </td>
                  </tr>
                ) : (
                  filteredRecords.map(record => (
                    <tr key={record.id} className="hover:bg-gray-50 dark:hover:bg-white/5 transition-colors cursor-pointer" onClick={() => openDetailModal(record)}>
                      <td className="px-4 py-3"><input type="checkbox" checked={selectedItems.includes(record.id)} onChange={(e) => { e.stopPropagation(); if (e.target.checked) { setSelectedItems([...selectedItems, record.id]); } else { setSelectedItems(selectedItems.filter(id => id !== record.id)); } }} className="rounded" /></td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-lg bg-primary-100 dark:bg-primary-500/20 flex items-center justify-center">{getFileIcon(record.filename)}</div>
                          <div><p className="font-medium text-gray-900 dark:text-white">{record.title}</p><p className="text-xs text-gray-500">{formatFileSize(record.file_size)}</p></div>
                        </div>
                      </td>
                      <td className="px-4 py-3"><span className="text-xs px-2 py-1 bg-gray-100 dark:bg-white/10 rounded-full">{record.category?.name || 'Uncategorized'}</span></td>
                      <td className="px-4 py-3"><span className={`inline-flex items-center gap-1 text-xs px-2 py-1 rounded-full ${record.privacy_level === 'private' ? 'bg-red-100 text-red-700' : record.privacy_level === 'public' ? 'bg-green-100 text-green-700' : 'bg-blue-100 text-blue-700'}`}>{getPrivacyIcon(record.privacy_level)} {getPrivacyLabel(record.privacy_level)}</span></td>
                      <td className="px-4 py-3 text-sm">{new Date(record.date).toLocaleDateString()}</td>
                      <td className="px-4 py-3">{record.is_archived ? <span className="text-xs px-2 py-1 bg-gray-100 rounded-full">Archived</span> : <span className="text-xs px-2 py-1 bg-green-100 text-green-700 rounded-full">Active</span>}</td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-center gap-1" onClick={(e) => e.stopPropagation()}>
                          <button onClick={() => openDetailModal(record)} className="p-1.5 rounded-lg hover:bg-gray-100" title="View"><Eye size={14} /></button>
                          {canDownload(record) && <button onClick={() => handleDownloadRecord(record)} className="p-1.5 rounded-lg hover:bg-gray-100" title="Download"><Download size={14} /></button>}
                          {canEdit(record) && <button onClick={() => openEditModal(record)} className="p-1.5 rounded-lg hover:bg-gray-100" title="Edit"><Edit2 size={14} /></button>}
                          {canShare(record) && <button onClick={() => openShareModal(record)} className="p-1.5 rounded-lg hover:bg-gray-100" title="Share"><Share2 size={14} /></button>}
                          {(canArchiveRecord() || isAdmin) && <button onClick={() => handleArchiveRecord(record)} className="p-1.5 rounded-lg hover:bg-gray-100" title={record.is_archived ? 'Restore' : 'Archive'}><Archive size={14} /></button>}
                          {canDelete(record) && <button onClick={() => openDeleteModal(record)} className="p-1.5 rounded-lg hover:bg-red-100 text-red-500" title="Delete"><Trash2 size={14} /></button>}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add Record Modal */}
      {showAddModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4 overflow-y-auto">
          <div className="bg-white dark:bg-[#1a1a1a] rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto shadow-xl">
            <div className="sticky top-0 bg-white dark:bg-[#1a1a1a] border-b border-gray-200 dark:border-white/10 px-6 py-4 flex justify-between items-center">
              <h2 className="text-xl font-semibold">Upload Record</h2>
              <button onClick={() => setShowAddModal(false)} className="p-1.5 rounded-lg hover:bg-gray-100"><X size={20} /></button>
            </div>
            <form onSubmit={handleAddRecord} className="p-6 space-y-4">
              <div><label className="block text-sm font-medium mb-1.5">Title <span className="text-red-500">*</span></label><input type="text" value={formData.title} onChange={(e) => setFormData({ ...formData, title: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-white/10 bg-white dark:bg-white/5 focus:ring-2 focus:ring-primary-500" required /></div>
              <div><label className="block text-sm font-medium mb-1.5">Description</label><textarea value={formData.description} onChange={(e) => setFormData({ ...formData, description: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-white/10 bg-white dark:bg-white/5 focus:ring-2 focus:ring-primary-500" rows="3" /></div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div><label className="block text-sm font-medium mb-1.5">Category</label><select value={formData.category_id} onChange={(e) => setFormData({ ...formData, category_id: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-white/10 bg-white dark:bg-white/5"><option value="">Select Category</option>{categories.map(cat => (<option key={cat.id} value={cat.id}>{cat.name}</option>))}</select></div>
                <div><label className="block text-sm font-medium mb-1.5">Date</label><input type="date" value={formData.date} onChange={(e) => setFormData({ ...formData, date: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-white/10 bg-white dark:bg-white/5" /></div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div><label className="block text-sm font-medium mb-1.5">Privacy Level</label><select value={formData.privacy_level} onChange={(e) => setFormData({ ...formData, privacy_level: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-white/10 bg-white dark:bg-white/5">{privacyOptions.map(opt => (<option key={opt.value} value={opt.value}>{opt.label}</option>))}</select></div>
                <div><label className="block text-sm font-medium mb-1.5">Tags (comma separated)</label><input type="text" value={formData.tags} onChange={(e) => setFormData({ ...formData, tags: e.target.value })} placeholder="e.g., tax, important, 2024" className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-white/10 bg-white dark:bg-white/5" /></div>
              </div>
              <div><label className="block text-sm font-medium mb-1.5">Expiry Date (Optional)</label><input type="date" value={formData.expiry_date} onChange={(e) => setFormData({ ...formData, expiry_date: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-white/10 bg-white dark:bg-white/5" /></div>
              <div><label className="block text-sm font-medium mb-1.5">File <span className="text-red-500">*</span> (Max 10MB)</label><input type="file" ref={fileInputRef} onChange={(e) => setSelectedFile(e.target.files[0])} className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-white/10 bg-white dark:bg-white/5" accept=".pdf,.jpg,.jpeg,.png,.doc,.docx,.xls,.xlsx" required /></div>
              {uploadProgress > 0 && <div className="w-full bg-gray-200 rounded-full h-2"><div className="bg-primary-500 h-2 rounded-full transition-all" style={{ width: `${uploadProgress}%` }}></div><p className="text-xs text-center mt-1">{uploadProgress}% uploaded</p></div>}
              <div className="flex justify-end gap-3 pt-4 border-t"><button type="button" onClick={() => setShowAddModal(false)} className="px-4 py-2 rounded-lg border hover:bg-gray-50">Cancel</button><button type="submit" className="px-4 py-2 rounded-lg bg-primary-500 hover:bg-primary-600 text-white flex items-center gap-2"><Upload size={16} />Upload</button></div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Record Modal */}
      {showEditModal && selectedRecord && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4 overflow-y-auto">
          <div className="bg-white dark:bg-[#1a1a1a] rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto shadow-xl">
            <div className="sticky top-0 bg-white dark:bg-[#1a1a1a] border-b border-gray-200 dark:border-white/10 px-6 py-4 flex justify-between items-center"><h2 className="text-xl font-semibold">Edit Record</h2><button onClick={() => setShowEditModal(false)} className="p-1.5 rounded-lg hover:bg-gray-100"><X size={20} /></button></div>
            <form onSubmit={handleEditRecord} className="p-6 space-y-4">
              <div><label className="block text-sm font-medium mb-1.5">Title</label><input type="text" value={formData.title} onChange={(e) => setFormData({ ...formData, title: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-white/10 bg-white dark:bg-white/5 focus:ring-2 focus:ring-primary-500" required /></div>
              <div><label className="block text-sm font-medium mb-1.5">Description</label><textarea value={formData.description} onChange={(e) => setFormData({ ...formData, description: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-white/10 bg-white dark:bg-white/5 focus:ring-2 focus:ring-primary-500" rows="3" /></div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4"><div><label className="block text-sm font-medium mb-1.5">Category</label><select value={formData.category_id} onChange={(e) => setFormData({ ...formData, category_id: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-white/10 bg-white dark:bg-white/5"><option value="">Select Category</option>{categories.map(cat => (<option key={cat.id} value={cat.id}>{cat.name}</option>))}</select></div><div><label className="block text-sm font-medium mb-1.5">Date</label><input type="date" value={formData.date} onChange={(e) => setFormData({ ...formData, date: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-white/10 bg-white dark:bg-white/5" /></div></div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4"><div><label className="block text-sm font-medium mb-1.5">Privacy Level</label><select value={formData.privacy_level} onChange={(e) => setFormData({ ...formData, privacy_level: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-white/10 bg-white dark:bg-white/5">{privacyOptions.map(opt => (<option key={opt.value} value={opt.value}>{opt.label}</option>))}</select></div><div><label className="block text-sm font-medium mb-1.5">Tags</label><input type="text" value={formData.tags} onChange={(e) => setFormData({ ...formData, tags: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-white/10 bg-white dark:bg-white/5" /></div></div>
              <div><label className="block text-sm font-medium mb-1.5">Expiry Date</label><input type="date" value={formData.expiry_date} onChange={(e) => setFormData({ ...formData, expiry_date: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-white/10 bg-white dark:bg-white/5" /></div>
              <div><label className="block text-sm font-medium mb-1.5">Replace File (Optional)</label><input type="file" ref={fileInputRef} onChange={(e) => setSelectedFile(e.target.files[0])} className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-white/10 bg-white dark:bg-white/5" accept=".pdf,.jpg,.jpeg,.png,.doc,.docx,.xls,.xlsx" /></div>
              <div className="flex justify-end gap-3 pt-4 border-t"><button type="button" onClick={() => setShowEditModal(false)} className="px-4 py-2 rounded-lg border hover:bg-gray-50">Cancel</button><button type="submit" className="px-4 py-2 rounded-lg bg-primary-500 hover:bg-primary-600 text-white flex items-center gap-2"><Check size={16} />Save Changes</button></div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Modal */}
      {showDeleteModal && selectedRecord && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-[#1a1a1a] rounded-2xl max-w-md w-full shadow-xl">
            <div className="p-6 text-center">
              <div className="mx-auto w-12 h-12 rounded-full bg-red-100 dark:bg-red-500/20 flex items-center justify-center mb-4"><AlertCircle size={24} className="text-red-500" /></div>
              <h2 className="text-xl font-semibold mb-2">Delete Record</h2>
              <p className="text-gray-500 mb-6">Delete "{selectedRecord.title}"? This cannot be undone.</p>
              <div className="flex gap-3"><button onClick={() => setShowDeleteModal(false)} className="flex-1 px-4 py-2 rounded-lg border hover:bg-gray-50">Cancel</button><button onClick={handleDeleteRecord} className="flex-1 px-4 py-2 rounded-lg bg-red-500 hover:bg-red-600 text-white">Delete</button></div>
            </div>
          </div>
        </div>
      )}

      {/* Detail Modal */}
      {showDetailModal && selectedRecord && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4 overflow-y-auto">
          <div className="bg-white dark:bg-[#1a1a1a] rounded-2xl max-w-lg w-full max-h-[90vh] overflow-y-auto shadow-xl">
            <div className="px-6 py-4 border-b border-gray-200 dark:border-white/10 flex justify-between items-center sticky top-0 bg-white dark:bg-[#1a1a1a]">
              <div className="flex items-center gap-3"><div className="w-10 h-10 rounded-xl bg-primary-100 dark:bg-primary-500/20 flex items-center justify-center">{getFileIcon(selectedRecord.filename)}</div><h2 className="text-xl font-semibold">{selectedRecord.title}</h2></div>
              <button onClick={() => setShowDetailModal(false)} className="p-1.5 rounded-lg hover:bg-gray-100"><X size={20} /></button>
            </div>
            <div className="p-6 space-y-4">
              <div className="grid grid-cols-2 gap-4"><div><p className="text-xs text-gray-500">Date</p><p className="font-medium">{new Date(selectedRecord.date).toLocaleDateString()}</p></div><div><p className="text-xs text-gray-500">File Size</p><p className="font-medium">{formatFileSize(selectedRecord.file_size)}</p></div><div><p className="text-xs text-gray-500">Privacy</p><p className="font-medium flex items-center gap-1">{getPrivacyIcon(selectedRecord.privacy_level)} {getPrivacyLabel(selectedRecord.privacy_level)}</p></div><div><p className="text-xs text-gray-500">Status</p><p className="font-medium">{selectedRecord.is_archived ? 'Archived' : 'Active'}</p></div></div>
              {selectedRecord.description && (<div><p className="text-xs text-gray-500 mb-1">Description</p><p className="text-sm">{selectedRecord.description}</p></div>)}
              {selectedRecord.tags?.length > 0 && (<div><p className="text-xs text-gray-500 mb-1">Tags</p><div className="flex flex-wrap gap-1">{selectedRecord.tags.map(tag => (<span key={tag} className="text-xs px-2 py-1 bg-gray-100 dark:bg-white/10 rounded-full">#{tag}</span>))}</div></div>)}
              {selectedRecord.expiry_date && (<div><p className="text-xs text-gray-500">Expires On</p><p className="text-sm">{new Date(selectedRecord.expiry_date).toLocaleDateString()}</p></div>)}
              <div className="border-t pt-4"><p className="text-xs text-gray-500 mb-2">Uploaded by</p><p className="font-medium">{selectedRecord.user?.full_name || 'Unknown'}</p><p className="text-xs text-gray-500">{new Date(selectedRecord.created_at).toLocaleString()}</p></div>
            </div>
            <div className="px-6 py-4 border-t border-gray-200 dark:border-white/10 flex flex-wrap gap-3 bg-gray-50 dark:bg-white/5 rounded-b-2xl">
              {canDownload(selectedRecord) && <button onClick={() => handleDownloadRecord(selectedRecord)} className="flex-1 px-4 py-2 rounded-lg bg-primary-500 hover:bg-primary-600 text-white flex items-center justify-center gap-2"><Download size={16} />Download</button>}
              {canShare(selectedRecord) && <button onClick={() => openShareModal(selectedRecord)} className="flex-1 px-4 py-2 rounded-lg border hover:bg-gray-100 flex items-center justify-center gap-2"><Share2 size={16} />Share</button>}
              <button onClick={() => setShowDetailModal(false)} className="px-4 py-2 rounded-lg border hover:bg-gray-100">Close</button>
            </div>
          </div>
        </div>
      )}

      {/* Share Modal */}
      {showShareModal && selectedRecord && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-[#1a1a1a] rounded-2xl max-w-md w-full shadow-xl">
            <div className="px-6 py-4 border-b border-gray-200 dark:border-white/10 flex justify-between items-center"><h2 className="text-xl font-semibold">Share Record</h2><button onClick={() => setShowShareModal(false)} className="p-1.5 rounded-lg hover:bg-gray-100"><X size={20} /></button></div>
            <div className="p-6 space-y-4">
              <div><label className="block text-sm font-medium mb-1.5">Email Address</label><input type="email" value={shareEmail} onChange={(e) => setShareEmail(e.target.value)} placeholder="user@example.com" className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-white/10 bg-white dark:bg-white/5 focus:ring-2 focus:ring-primary-500" /></div>
              <div><label className="block text-sm font-medium mb-1.5">Permission</label><select value={sharePermission} onChange={(e) => setSharePermission(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-white/10 bg-white dark:bg-white/5"><option value="view">View Only</option><option value="download">View & Download</option></select></div>
              <div className="bg-blue-50 dark:bg-blue-500/10 p-3 rounded-lg"><p className="text-xs text-blue-700 dark:text-blue-400">💡 The recipient will receive an email notification with access to this document.</p></div>
            </div>
            <div className="px-6 py-4 border-t border-gray-200 dark:border-white/10 flex justify-end gap-3 bg-gray-50 dark:bg-white/5 rounded-b-2xl"><button onClick={() => setShowShareModal(false)} className="px-4 py-2 rounded-lg border hover:bg-gray-50">Cancel</button><button onClick={handleShareRecord} className="px-4 py-2 rounded-lg bg-primary-500 hover:bg-primary-600 text-white flex items-center gap-2"><Share2 size={16} />Share</button></div>
          </div>
        </div>
      )}

      {/* Bulk Delete Modal */}
      {showBulkDeleteModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-[#1a1a1a] rounded-2xl max-w-md w-full shadow-xl">
            <div className="p-6 text-center">
              <div className="mx-auto w-12 h-12 rounded-full bg-red-100 dark:bg-red-500/20 flex items-center justify-center mb-4"><AlertCircle size={24} className="text-red-500" /></div>
              <h2 className="text-xl font-semibold mb-2">Delete Multiple Records</h2>
              <p className="text-gray-500 mb-6">Delete {selectedItems.length} selected records? This cannot be undone.</p>
              <div className="flex gap-3"><button onClick={() => setShowBulkDeleteModal(false)} className="flex-1 px-4 py-2 rounded-lg border hover:bg-gray-50">Cancel</button><button onClick={handleBulkDelete} className="flex-1 px-4 py-2 rounded-lg bg-red-500 hover:bg-red-600 text-white">Delete All</button></div>
            </div>
          </div>
        </div>
      )}

      {/* Bulk Archive Modal */}
      {showBulkArchiveModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-[#1a1a1a] rounded-2xl max-w-md w-full shadow-xl">
            <div className="p-6 text-center">
              <div className="mx-auto w-12 h-12 rounded-full bg-amber-100 dark:bg-amber-500/20 flex items-center justify-center mb-4"><Archive size={24} className="text-amber-500" /></div>
              <h2 className="text-xl font-semibold mb-2">Archive Records</h2>
              <p className="text-gray-500 mb-6">Archive {selectedItems.length} selected records?</p>
              <div className="flex gap-3"><button onClick={() => setShowBulkArchiveModal(false)} className="flex-1 px-4 py-2 rounded-lg border hover:bg-gray-50">Cancel</button><button onClick={handleBulkArchive} className="flex-1 px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-600 text-white">Archive</button></div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Records;