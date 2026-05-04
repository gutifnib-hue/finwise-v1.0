import React, { useState, useEffect } from 'react';
import {
  DollarSign,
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
  Repeat,
  CheckCircle,
  XCircle,
  Pause,
  Play,
  TrendingUp,
  List,
  Grid,
  ChevronDown,
  ChevronUp,
  AlertTriangle,
  Tag
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import usePermission from '../../hooks/usePermission';
import axios from 'axios';
import toast from 'react-hot-toast';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell
} from 'recharts';

const API_URL = 'http://localhost:5000/api';
const COLORS = ['#6366f1', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899', '#14b8a6', '#f97316'];

const Income = () => {
  const { user, token, loading: authLoading } = useAuth();
  const {
    canViewOwnIncome,
    canViewAllIncome,
    canAddIncomeDirect,
    canAddIncomeRequest,
    canEditOwnIncome,
    canDeleteOwnIncome,
    canManageOwnIncomeStatus,
    canApproveIncomeRequests,
    canExportData,
    canViewPendingApprovals
  } = usePermission();

  const [permissionsLoaded, setPermissionsLoaded] = useState(false);

  // Wait for permissions to load
  useEffect(() => {
    const timer = setTimeout(() => {
      setPermissionsLoaded(true);
    }, 500);
    return () => clearTimeout(timer);
  }, []);

  const canAccessPage = (canViewOwnIncome() || canViewAllIncome() || user?.is_admin) && permissionsLoaded;
  const canAdd = (canAddIncomeDirect() || canAddIncomeRequest() || user?.is_admin) && permissionsLoaded;

  // State
  const [incomes, setIncomes] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState('list');
  const [activeTab, setActiveTab] = useState('dashboard');
  const [showFilters, setShowFilters] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [periodFilter, setPeriodFilter] = useState('all');
  const [sortBy, setSortBy] = useState('newest');

  // Statistics
  const [stats, setStats] = useState({
    total_income: 0,
    average_monthly: 0,
    pending_count: 0,
    ytd_income: 0
  });

  // Modal states
  const [showAddModal, setShowAddModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [showApprovalModal, setShowApprovalModal] = useState(false);
  const [showRejectModal, setShowRejectModal] = useState(false);
  const [showCategoryModal, setShowCategoryModal] = useState(false);
  const [showBulkDeleteModal, setShowBulkDeleteModal] = useState(false);
  const [showBulkStatusModal, setShowBulkStatusModal] = useState(false);
  const [selectedIncome, setSelectedIncome] = useState(null);
  const [rejectReason, setRejectReason] = useState('');
  const [newCategoryName, setNewCategoryName] = useState('');
  const [bulkAction, setBulkAction] = useState(null);

  // Quick Add Form
  const [quickAddExpanded, setQuickAddExpanded] = useState(false);
  const [quickAddForm, setQuickAddForm] = useState({
    source: '',
    amount: '',
    category_id: '',
    date: new Date().toISOString().split('T')[0]
  });

  // Edit Form
  const [formData, setFormData] = useState({
    source: '',
    tag: '',
    amount: '',
    category_id: '',
    date: new Date().toISOString().split('T')[0],
    description: '',
    is_recurring: false,
    recurring_frequency: 'monthly',
    recurring_start_date: new Date().toISOString().split('T')[0],
    recurring_end_date: '',
    auto_add: true,
    send_reminder: false
  });

  // Bulk selection
  const [selectedItems, setSelectedItems] = useState([]);
  const [selectAll, setSelectAll] = useState(false);

  // CORRECTED PERMISSION HELPER FUNCTIONS
  const canEdit = (income) => {
    if (!income) return false;
    
    if (user?.is_admin) {
      return income.status !== 'pending';
    }
    
    if (income.user_id === user?.id && canEditOwnIncome()) {
      return true;
    }
    return false;
  };

  const canDelete = (income) => {
    if (!income) return false;
    
    if (user?.is_admin) {
      return true;
    }
    
    if (income.user_id === user?.id && canDeleteOwnIncome()) {
      return true;
    }
    return false;
  };

  const canToggle = (income) => {
    if (!income) return false;
    
    if (user?.is_admin) {
      return income.status === 'approved';
    }
    
    if (income.status !== 'approved') return false;
    if (income.user_id === user?.id) return canManageOwnIncomeStatus();
    return false;
  };

  const canApprove = (income) => {
    if (!income) return false;
    if (income.status !== 'pending') return false;
    return canApproveIncomeRequests() || user?.is_admin;
  };

  // Fetch data
  useEffect(() => {
    if (canAccessPage && permissionsLoaded) {
      fetchIncomes();
      fetchCategories();
    }
  }, [canAccessPage, permissionsLoaded]);

  const fetchIncomes = async () => {
    try {
      setLoading(true);
      const response = await axios.get(`${API_URL}/incomes`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setIncomes(response.data.incomes || []);
      calculateStats(response.data.incomes || []);
    } catch (error) {
      console.error('Error fetching incomes:', error);
      toast.error('Failed to load incomes');
    } finally {
      setLoading(false);
    }
  };

  const fetchCategories = async () => {
    try {
      const response = await axios.get(`${API_URL}/categories`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setCategories(response.data.income || []);
    } catch (error) {
      console.error('Error fetching categories:', error);
    }
  };

  const calculateStats = (data) => {
    const currentDate = new Date();
    const currentMonth = currentDate.getMonth();
    const currentYear = currentDate.getFullYear();

    const approved = data.filter(i => i.status === 'approved' && i.active);

    const thisMonth = approved.filter(i => {
      const date = new Date(i.date);
      return date.getMonth() === currentMonth && date.getFullYear() === currentYear;
    });
    const totalIncome = thisMonth.reduce((sum, i) => sum + i.amount, 0);

    const last6Months = [];
    for (let i = 0; i < 6; i++) {
      const month = new Date(currentYear, currentMonth - i, 1);
      const monthIncome = approved.filter(item => {
        const itemDate = new Date(item.date);
        return itemDate.getMonth() === month.getMonth() &&
          itemDate.getFullYear() === month.getFullYear();
      }).reduce((sum, item) => sum + item.amount, 0);
      last6Months.push(monthIncome);
    }
    const averageMonthly = last6Months.reduce((sum, val) => sum + val, 0) / 6;

    const pendingCount = data.filter(i => i.status === 'pending').length;
    const ytd = approved.filter(i => new Date(i.date).getFullYear() === currentYear)
      .reduce((sum, i) => sum + i.amount, 0);

    setStats({
      total_income: totalIncome,
      average_monthly: averageMonthly,
      pending_count: pendingCount,
      ytd_income: ytd
    });
  };

  const getChartData = () => {
    const last6Months = [];
    const now = new Date();
    for (let i = 5; i >= 0; i--) {
      const month = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const monthName = month.toLocaleString('default', { month: 'short' });
      const monthIncome = incomes
        .filter(inc => inc.status === 'approved' && inc.active &&
          new Date(inc.date).getMonth() === month.getMonth() &&
          new Date(inc.date).getFullYear() === month.getFullYear())
        .reduce((sum, inc) => sum + inc.amount, 0);
      last6Months.push({ month: monthName, amount: monthIncome });
    }
    return last6Months;
  };

  const getCategoryChartData = () => {
    const categoryMap = new Map();
    incomes
      .filter(inc => inc.status === 'approved' && inc.active)
      .forEach(inc => {
        const catName = inc.category?.name || 'Uncategorized';
        categoryMap.set(catName, (categoryMap.get(catName) || 0) + inc.amount);
      });
    return Array.from(categoryMap.entries()).map(([name, value]) => ({ name, value }));
  };

  const getStatusBadge = (income) => {
    if (!income) return null;
    if (income.status === 'pending') {
      return <span className="inline-flex items-center gap-1.5 text-xs px-2.5 py-1 bg-amber-100 dark:bg-amber-500/20 text-amber-700 dark:text-amber-400 rounded-full font-medium"><Clock size={12} /> Pending</span>;
    }
    if (income.status === 'rejected') {
      return <span className="inline-flex items-center gap-1.5 text-xs px-2.5 py-1 bg-red-100 dark:bg-red-500/20 text-red-700 dark:text-red-400 rounded-full font-medium"><XCircle size={12} /> Rejected</span>;
    }
    if (income.status === 'approved') {
      if (income.active) {
        return <span className="inline-flex items-center gap-1.5 text-xs px-2.5 py-1 bg-emerald-100 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-400 rounded-full font-medium"><CheckCircle size={12} /> Active</span>;
      } else {
        return <span className="inline-flex items-center gap-1.5 text-xs px-2.5 py-1 bg-gray-100 dark:bg-gray-500/20 text-gray-600 dark:text-gray-400 rounded-full font-medium"><Pause size={12} /> Inactive</span>;
      }
    }
    return null;
  };

  const handleQuickAdd = async (e) => {
    e.preventDefault();
    if (!quickAddForm.source || !quickAddForm.amount || !quickAddForm.category_id) {
      toast.error('Please fill all required fields');
      return;
    }
    try {
      await axios.post(`${API_URL}/incomes`, {
        ...quickAddForm,
        amount: parseFloat(quickAddForm.amount),
        description: '',
        is_recurring: false
      }, { headers: { Authorization: `Bearer ${token}` } });
      toast.success(canAddIncomeDirect() || user?.is_admin ? 'Income added successfully' : 'Income request submitted for approval');
      setQuickAddExpanded(false);
      setQuickAddForm({ source: '', amount: '', category_id: '', date: new Date().toISOString().split('T')[0] });
      fetchIncomes();
    } catch (error) {
      toast.error(error.response?.data?.error || 'Failed to add income');
    }
  };

  const handleAddIncome = async (e) => {
    e.preventDefault();
    if (!formData.source || !formData.amount || !formData.category_id) {
      toast.error('Please fill all required fields');
      return;
    }
    try {
      await axios.post(`${API_URL}/incomes`, { ...formData, amount: parseFloat(formData.amount) }, {
        headers: { Authorization: `Bearer ${token}` }
      });
      toast.success(canAddIncomeDirect() || user?.is_admin ? 'Income added successfully' : 'Income request submitted for approval');
      setShowAddModal(false);
      resetForm();
      fetchIncomes();
    } catch (error) {
      toast.error(error.response?.data?.error || 'Failed to add income');
    }
  };

  const handleEditIncome = async (e) => {
    e.preventDefault();
    try {
      await axios.put(`${API_URL}/incomes/${selectedIncome.id}`, { ...formData, amount: parseFloat(formData.amount) }, {
        headers: { Authorization: `Bearer ${token}` }
      });
      toast.success('Income updated successfully');
      setShowEditModal(false);
      resetForm();
      fetchIncomes();
    } catch (error) {
      toast.error(error.response?.data?.error || 'Failed to update income');
    }
  };

  const handleDeleteIncome = async () => {
    try {
      await axios.delete(`${API_URL}/incomes/${selectedIncome.id}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      toast.success('Income deleted successfully');
      setShowDeleteModal(false);
      fetchIncomes();
    } catch (error) {
      toast.error('Failed to delete income');
    }
  };

  const handleApproveIncome = async () => {
    try {
      await axios.put(`${API_URL}/incomes/${selectedIncome.id}/approve`, { action: 'approve' }, {
        headers: { Authorization: `Bearer ${token}` }
      });
      toast.success('Income approved successfully');
      setShowApprovalModal(false);
      fetchIncomes();
    } catch (error) {
      toast.error('Failed to approve income');
    }
  };

  const handleRejectIncome = async () => {
    if (!rejectReason.trim()) {
      toast.error('Please provide a reason for rejection');
      return;
    }
    try {
      await axios.put(`${API_URL}/incomes/${selectedIncome.id}/approve`, { action: 'reject', reason: rejectReason }, {
        headers: { Authorization: `Bearer ${token}` }
      });
      toast.success('Income rejected');
      setShowRejectModal(false);
      setRejectReason('');
      fetchIncomes();
    } catch (error) {
      toast.error('Failed to reject income');
    }
  };

  const handleToggleActive = async (income) => {
    try {
      await axios.put(`${API_URL}/incomes/${income.id}/toggle-active`, {}, {
        headers: { Authorization: `Bearer ${token}` }
      });
      toast.success(income.active ? 'Income deactivated' : 'Income activated');
      fetchIncomes();
    } catch (error) {
      toast.error('Failed to toggle status');
    }
  };

  const handleAddCategory = async () => {
    if (!newCategoryName.trim()) {
      toast.error('Category name is required');
      return;
    }
    try {
      await axios.post(`${API_URL}/categories`, { name: newCategoryName, type: 'income' }, {
        headers: { Authorization: `Bearer ${token}` }
      });
      toast.success('Category added successfully');
      setShowCategoryModal(false);
      setNewCategoryName('');
      fetchCategories();
    } catch (error) {
      toast.error(error.response?.data?.error || 'Failed to add category');
    }
  };

  const handleExportCSV = () => {
    const filtered = getFilteredIncomes();
    const headers = ['Date', 'Source', 'Tag', 'Category', 'Amount', 'Status', 'Recurring'];
    const rows = filtered.map(income => [
      new Date(income.date).toLocaleDateString(),
      income.source,
      income.tag || '',
      income.category?.name || '',
      income.amount,
      income.status,
      income.is_recurring ? 'Yes' : 'No'
    ]);
    const csvContent = [headers, ...rows].map(row => row.join(',')).join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `income_export_${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success('Export completed');
  };

  const resetForm = () => {
    setFormData({
      source: '',
      tag: '',
      amount: '',
      category_id: '',
      date: new Date().toISOString().split('T')[0],
      description: '',
      is_recurring: false,
      recurring_frequency: 'monthly',
      recurring_start_date: new Date().toISOString().split('T')[0],
      recurring_end_date: '',
      auto_add: true,
      send_reminder: false
    });
    setSelectedIncome(null);
  };

  const openEditModal = (income) => {
    if (income.status === 'rejected') {
      toast.error('Rejected income cannot be edited');
      return;
    }
    setSelectedIncome(income);
    setFormData({
      source: income.source,
      tag: income.tag || '',
      amount: income.amount,
      category_id: income.category_id || '',
      date: income.date.split('T')[0],
      description: income.description || '',
      is_recurring: income.is_recurring || false,
      recurring_frequency: income.recurring_frequency || 'monthly',
      recurring_start_date: income.recurring_start_date?.split('T')[0] || income.date.split('T')[0],
      recurring_end_date: income.recurring_end_date?.split('T')[0] || '',
      auto_add: income.auto_add !== false,
      send_reminder: income.send_reminder || false
    });
    setShowEditModal(true);
  };

  const openDeleteModal = (income) => {
    setSelectedIncome(income);
    setShowDeleteModal(true);
  };

  const openDetailModal = (income) => {
    setSelectedIncome(income);
    setShowDetailModal(true);
  };

  const openApprovalModal = (income, action) => {
    setSelectedIncome(income);
    if (action === 'reject') {
      setShowRejectModal(true);
    } else {
      setShowApprovalModal(true);
    }
  };

  const getAddedByDisplay = (income) => {
    if (!income) return { text: 'Unknown', showEmail: false, label: 'Added by' };
    const isAdmin = user?.is_admin;
    const isOwner = income.user_id === user?.id;
    if (isOwner) return { text: 'You', showEmail: false, label: 'Added by' };
    if (isAdmin) return { text: income.user?.full_name || 'Unknown', email: income.user?.email, showEmail: true, label: 'Added by' };
    return { text: 'Another member', showEmail: false, label: 'Added by' };
  };

  const getFilteredIncomes = () => {
    let filtered = [...incomes];
    if (searchTerm) {
      filtered = filtered.filter(i => i.source.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (i.tag && i.tag.toLowerCase().includes(searchTerm.toLowerCase())));
    }
    if (statusFilter !== 'all') filtered = filtered.filter(i => i.status === statusFilter);
    if (categoryFilter !== 'all') filtered = filtered.filter(i => i.category_id === categoryFilter);
    if (periodFilter === 'month') {
      const now = new Date();
      filtered = filtered.filter(i => {
        const date = new Date(i.date);
        return date.getMonth() === now.getMonth() && date.getFullYear() === now.getFullYear();
      });
    } else if (periodFilter === 'year') {
      const now = new Date();
      filtered = filtered.filter(i => new Date(i.date).getFullYear() === now.getFullYear());
    }
    filtered.sort((a, b) => {
      switch (sortBy) {
        case 'newest': return new Date(b.date) - new Date(a.date);
        case 'oldest': return new Date(a.date) - new Date(b.date);
        case 'highest': return b.amount - a.amount;
        case 'lowest': return a.amount - b.amount;
        default: return 0;
      }
    });
    return filtered;
  };

  const handleBulkDelete = async () => {
    if (selectedItems.length === 0) return;
    setShowBulkDeleteModal(true);
  };

  const confirmBulkDelete = async () => {
    try {
      await axios.post(`${API_URL}/incomes/bulk-delete`, { ids: selectedItems }, {
        headers: { Authorization: `Bearer ${token}` }
      });
      toast.success(`${selectedItems.length} incomes deleted`);
      setSelectedItems([]);
      setShowBulkDeleteModal(false);
      fetchIncomes();
    } catch (error) {
      toast.error('Failed to delete selected items');
    }
  };

  const handleBulkStatusChange = async () => {
    try {
      await axios.post(`${API_URL}/incomes/bulk-status`, { ids: selectedItems, action: bulkAction }, {
        headers: { Authorization: `Bearer ${token}` }
      });
      toast.success(`${selectedItems.length} incomes ${bulkAction === 'activate' ? 'activated' : 'deactivated'}`);
      setSelectedItems([]);
      setShowBulkStatusModal(false);
      fetchIncomes();
    } catch (error) {
      toast.error('Failed to update status');
    }
  };

  const filteredIncomes = getFilteredIncomes();
  const recurringIncomes = incomes.filter(i => i.is_recurring && i.status === 'approved' && i.active);
  const activeFilterCount = [statusFilter !== 'all', categoryFilter !== 'all', periodFilter !== 'all'].filter(Boolean).length;

  // Loading state - wait for auth and permissions
  if (authLoading || !permissionsLoaded || loading) {
    return (
      <div className="flex justify-center items-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-500"></div>
      </div>
    );
  }

  if (!canAccessPage && !user?.is_admin) {
    return (
      <div className="min-h-[400px] flex items-center justify-center">
        <div className="text-center">
          <AlertTriangle size={48} className="mx-auto text-red-500 mb-4" />
          <h2 className="text-xl font-semibold mb-2">Access Denied</h2>
          <p className="text-gray-500">You don't have permission to access the Income page</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold bg-gradient-to-r from-green-500 to-emerald-600 bg-clip-text text-transparent">Income Management</h1>
          <p className="text-gray-500 dark:text-gray-400 text-sm mt-1">Track and manage all your income sources</p>
        </div>
        {canAdd && (
          <button onClick={() => setShowAddModal(true)} className="finwise-button-primary flex items-center gap-2 shadow-lg hover:shadow-xl transition-all bg-gradient-to-r from-green-500 to-emerald-600 hover:from-green-600 hover:to-emerald-700">
            <Plus size={18} />
            {canAddIncomeDirect() || user?.is_admin ? 'Add Income' : 'Request Income'}
          </button>
        )}
      </div>

      {/* Rest of the component remains exactly the same from here... */}
      {/* Tabs */}
      <div className="border-b border-gray-200 dark:border-white/10">
        <div className="flex gap-6 overflow-x-auto pb-0.5">
          <button onClick={() => setActiveTab('dashboard')} className={`pb-3 px-1 text-sm font-medium transition-all relative whitespace-nowrap ${activeTab === 'dashboard' ? 'text-green-500 border-b-2 border-green-500' : 'text-gray-500 hover:text-gray-700 dark:hover:text-gray-300'}`}>
            <div className="flex items-center gap-2"><TrendingUp size={16} />Dashboard</div>
          </button>
          <button onClick={() => setActiveTab('history')} className={`pb-3 px-1 text-sm font-medium transition-all relative whitespace-nowrap ${activeTab === 'history' ? 'text-green-500 border-b-2 border-green-500' : 'text-gray-500 hover:text-gray-700 dark:hover:text-gray-300'}`}>
            <div className="flex items-center gap-2"><List size={16} />History</div>
          </button>
        </div>
      </div>


      {activeTab === 'dashboard' ? (
        <>
          {/* Statistics Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            <div className="bg-white dark:bg-white/5 rounded-2xl p-5 shadow-sm hover:shadow-md transition-all border border-gray-100 dark:border-white/5">
              <div className="flex items-center justify-between">
                <div><p className="text-gray-500 text-sm">Total Income (This Month)</p><p className="text-2xl font-bold text-green-600">{stats.total_income.toLocaleString()} ETB</p></div>
                <div className="w-12 h-12 bg-green-100 dark:bg-green-500/20 rounded-2xl flex items-center justify-center"><TrendingUp size={24} className="text-green-500" /></div>
              </div>
            </div>
            <div className="bg-white dark:bg-white/5 rounded-2xl p-5 shadow-sm hover:shadow-md transition-all border border-gray-100 dark:border-white/5">
              <div className="flex items-center justify-between">
                <div><p className="text-gray-500 text-sm">Average Monthly</p><p className="text-2xl font-bold text-blue-600">{stats.average_monthly.toLocaleString()} ETB</p></div>
                <div className="w-12 h-12 bg-blue-100 dark:bg-blue-500/20 rounded-2xl flex items-center justify-center"><DollarSign size={24} className="text-blue-500" /></div>
              </div>
            </div>
            {canViewPendingApprovals() && (
              <div onClick={() => setStatusFilter('pending')} className="bg-white dark:bg-white/5 rounded-2xl p-5 shadow-sm hover:shadow-md transition-all cursor-pointer border border-gray-100 dark:border-white/5">
                <div className="flex items-center justify-between">
                  <div><p className="text-gray-500 text-sm">Pending Requests</p><p className="text-2xl font-bold text-amber-600">{stats.pending_count}</p></div>
                  <div className="w-12 h-12 bg-amber-100 dark:bg-amber-500/20 rounded-2xl flex items-center justify-center"><Clock size={24} className="text-amber-500" /></div>
                </div>
              </div>
            )}
            <div className="bg-white dark:bg-white/5 rounded-2xl p-5 shadow-sm hover:shadow-md transition-all border border-gray-100 dark:border-white/5">
              <div className="flex items-center justify-between">
                <div><p className="text-gray-500 text-sm">Year-to-Date Income</p><p className="text-2xl font-bold text-purple-600">{stats.ytd_income.toLocaleString()} ETB</p></div>
                <div className="w-12 h-12 bg-purple-100 dark:bg-purple-500/20 rounded-2xl flex items-center justify-center"><Calendar size={24} className="text-purple-500" /></div>
              </div>
            </div>
          </div>

          {/* Charts Section */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white dark:bg-white/5 rounded-2xl p-5 shadow-sm border border-gray-100 dark:border-white/5">
              <h3 className="font-semibold mb-4">Income Trend (Last 6 Months)</h3>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={getChartData()}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="month" />
                    <YAxis />
                    <Tooltip formatter={(value) => `${value.toLocaleString()} ETB`} />
                    <Legend />
                    <Area type="monotone" dataKey="amount" stroke="#10b981" fill="#10b981" fillOpacity={0.3} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>
            <div className="bg-white dark:bg-white/5 rounded-2xl p-5 shadow-sm border border-gray-100 dark:border-white/5">
              <h3 className="font-semibold mb-4">Income by Category</h3>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={getCategoryChartData()} cx="50%" cy="50%" labelLine={false} label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`} outerRadius={80} fill="#8884d8" dataKey="value">
                      {getCategoryChartData().map((entry, index) => (<Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />))}
                    </Pie>
                    <Tooltip formatter={(value) => `${value.toLocaleString()} ETB`} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Action Bar */}
          <div className="bg-white dark:bg-white/5 rounded-2xl shadow-sm border border-gray-100 dark:border-white/5 overflow-hidden">
            <button onClick={() => setQuickAddExpanded(!quickAddExpanded)} className="w-full p-4 flex items-center justify-between hover:bg-gray-50 dark:hover:bg-white/5 transition-colors">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-r from-green-500 to-emerald-600 flex items-center justify-center shadow-md"><TrendingUp size={18} className="text-white" /></div>
                <div className="text-left"><span className="font-semibold">Quick Add Income</span><p className="text-xs text-gray-500">Add income in seconds</p></div>
              </div>
              <ChevronDown size={20} className={`transform transition-transform ${quickAddExpanded ? 'rotate-180' : ''}`} />
            </button>
            
            {quickAddExpanded && (
              <div className="p-5 border-t border-gray-100 dark:border-white/10 bg-gradient-to-r from-gray-50/50 to-white dark:from-white/5 dark:to-transparent">
                <form onSubmit={handleQuickAdd} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                  <input type="text" placeholder="Source *" value={quickAddForm.source} onChange={(e) => setQuickAddForm({ ...quickAddForm, source: e.target.value })} className="px-4 py-2.5 rounded-xl border border-gray-200 dark:border-white/10 bg-white dark:bg-white/5 focus:ring-2 focus:ring-green-500" />
                  <input type="number" placeholder="Amount *" value={quickAddForm.amount} onChange={(e) => setQuickAddForm({ ...quickAddForm, amount: e.target.value })} className="px-4 py-2.5 rounded-xl border border-gray-200 dark:border-white/10 bg-white dark:bg-white/5 focus:ring-2 focus:ring-green-500" />
                  <select value={quickAddForm.category_id} onChange={(e) => setQuickAddForm({ ...quickAddForm, category_id: e.target.value })} className="px-4 py-2.5 rounded-xl border border-gray-200 dark:border-white/10 bg-white dark:bg-white/5">
                    <option value="">Select Category</option>
                    {categories.map(cat => (<option key={cat.id} value={cat.id}>{cat.name}</option>))}
                  </select>
                  <input type="date" value={quickAddForm.date} onChange={(e) => setQuickAddForm({ ...quickAddForm, date: e.target.value })} className="px-4 py-2.5 rounded-xl border border-gray-200 dark:border-white/10 bg-white dark:bg-white/5" />
                  <button type="submit" className="px-5 py-2.5 bg-gradient-to-r from-green-500 to-emerald-600 hover:from-green-600 hover:to-emerald-700 text-white rounded-xl font-medium transition-all shadow-md hover:shadow-lg flex items-center justify-center gap-2">
                    <TrendingUp size={16} />
                    {canAddIncomeDirect() || user?.is_admin ? 'Add Income' : 'Request'}
                  </button>
                </form>
              </div>
            )}

            <div className="p-4 border-t border-gray-100 dark:border-white/10 bg-gray-50/50 dark:bg-white/5">
              <div className="flex flex-col lg:flex-row gap-3">
                <div className="flex-1 relative">
                  <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
                  <input type="text" placeholder="Search income by source, category, or tag..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} className="w-full pl-11 pr-4 py-2.5 rounded-xl border border-gray-200 dark:border-white/10 bg-white dark:bg-white/5 focus:ring-2 focus:ring-green-500" />
                </div>
                <div className="flex flex-wrap gap-2">
                  <button onClick={() => setShowFilters(!showFilters)} className={`px-4 py-2.5 rounded-xl border transition-all flex items-center gap-2 ${showFilters ? 'bg-green-500 text-white border-green-500' : 'border-gray-200 dark:border-white/10 hover:bg-gray-100 dark:hover:bg-white/10'}`}>
                    <Filter size={16} /><span className="text-sm">Filters</span>
                    {activeFilterCount > 0 && <span className="ml-1 w-5 h-5 rounded-full bg-green-500 text-white text-xs flex items-center justify-center">{activeFilterCount}</span>}
                  </button>
                  {canExportData() && (<button onClick={handleExportCSV} className="px-4 py-2.5 rounded-xl border border-gray-200 dark:border-white/10 hover:bg-gray-100 dark:hover:bg-white/10 transition-all flex items-center gap-2"><Download size={16} /><span className="text-sm">Export</span></button>)}
                  <button onClick={fetchIncomes} className="px-4 py-2.5 rounded-xl border border-gray-200 dark:border-white/10 hover:bg-gray-100 dark:hover:bg-white/10 transition-all flex items-center gap-2"><RefreshCw size={16} className={loading ? 'animate-spin' : ''} /><span className="text-sm">Refresh</span></button>
                  <div className="flex rounded-xl overflow-hidden border border-gray-200 dark:border-white/10">
                    <button onClick={() => setViewMode('list')} className={`p-2.5 px-4 transition-all ${viewMode === 'list' ? 'bg-green-500 text-white' : 'hover:bg-gray-100 dark:hover:bg-white/10'}`}><List size={16} /></button>
                    <button onClick={() => setViewMode('grid')} className={`p-2.5 px-4 transition-all ${viewMode === 'grid' ? 'bg-green-500 text-white' : 'hover:bg-gray-100 dark:hover:bg-white/10'}`}><Grid size={16} /></button>
                  </div>
                </div>
              </div>

              {showFilters && (
                <div className="mt-4 pt-4 border-t border-gray-200 dark:border-white/10">
                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                    <div className="space-y-1"><label className="text-xs text-gray-500 font-medium">Status</label><select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="w-full px-4 py-2 rounded-xl border border-gray-200 dark:border-white/10 bg-white dark:bg-white/5 focus:ring-2 focus:ring-green-500 text-sm"><option value="all">All Status</option><option value="approved">Approved</option><option value="pending">Pending</option><option value="rejected">Rejected</option></select></div>
                    <div className="space-y-1"><label className="text-xs text-gray-500 font-medium">Category</label><select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} className="w-full px-4 py-2 rounded-xl border border-gray-200 dark:border-white/10 bg-white dark:bg-white/5 focus:ring-2 focus:ring-green-500 text-sm"><option value="all">All Categories</option>{categories.map(cat => (<option key={cat.id} value={cat.id}>{cat.name}</option>))}</select></div>
                    <div className="space-y-1"><label className="text-xs text-gray-500 font-medium">Period</label><select value={periodFilter} onChange={(e) => setPeriodFilter(e.target.value)} className="w-full px-4 py-2 rounded-xl border border-gray-200 dark:border-white/10 bg-white dark:bg-white/5 focus:ring-2 focus:ring-green-500 text-sm"><option value="all">All Time</option><option value="year">This Year</option><option value="month">This Month</option></select></div>
                    <div className="space-y-1"><label className="text-xs text-gray-500 font-medium">Sort By</label><select value={sortBy} onChange={(e) => setSortBy(e.target.value)} className="w-full px-4 py-2 rounded-xl border border-gray-200 dark:border-white/10 bg-white dark:bg-white/5 focus:ring-2 focus:ring-green-500 text-sm"><option value="newest">Newest First</option><option value="oldest">Oldest First</option><option value="highest">Highest Amount</option><option value="lowest">Lowest Amount</option></select></div>
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2">
              {filteredIncomes.length === 0 ? (
                <div className="bg-white dark:bg-white/5 rounded-2xl p-12 text-center border border-gray-100 dark:border-white/5">
                  <DollarSign size={56} className="mx-auto text-gray-300 dark:text-gray-600 mb-4" />
                  <h3 className="text-lg font-medium mb-2">No Income Records</h3>
                  <p className="text-gray-500">Add your first income to get started</p>
                </div>
              ) : viewMode === 'list' ? (
                <div className="bg-white dark:bg-white/5 rounded-2xl overflow-hidden border border-gray-100 dark:border-white/5 shadow-sm">
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[600px]">
                      <thead className="bg-gray-50 dark:bg-white/5">
                        <tr className="border-b border-gray-200 dark:border-white/10">
                          <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">Date</th>
                          <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">Source/Tag</th>
                          <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">Category</th>
                          <th className="px-4 py-3 text-right text-xs font-semibold text-gray-500 uppercase tracking-wider">Amount</th>
                          <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">Status</th>
                          <th className="px-4 py-3 text-center text-xs font-semibold text-gray-500 uppercase tracking-wider">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100 dark:divide-white/5">
                        {filteredIncomes.map(income => (
                          <tr key={income.id} className="hover:bg-gray-50 dark:hover:bg-white/5 transition-colors cursor-pointer group" onClick={() => openDetailModal(income)}>
                            <td className="px-4 py-3 text-sm">{new Date(income.date).toLocaleDateString()}</td>
                            <td className="px-4 py-3"><div><p className="font-medium">{income.source}</p>{income.tag && <p className="text-xs text-gray-500">{income.tag}</p>}</div></td>
                            <td className="px-4 py-3"><span className="inline-flex items-center gap-1.5 text-xs px-2.5 py-1 bg-gray-100 dark:bg-white/10 rounded-full">{income.category?.name || 'Uncategorized'}</span></td>
                            <td className="px-4 py-3 text-right font-bold text-green-600">{income.amount.toLocaleString()} ETB</td>
                            <td className="px-4 py-3">{getStatusBadge(income)}</td>
                            <td className="px-4 py-3">
                              <div className="flex items-center justify-center gap-1 opacity-70 group-hover:opacity-100 transition-opacity" onClick={(e) => e.stopPropagation()}>
                                <button onClick={() => openDetailModal(income)} className="p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-white/10" title="View"><Eye size={16} /></button>
                                {canEdit(income) && <button onClick={() => openEditModal(income)} className="p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-white/10" title="Edit"><Edit2 size={16} /></button>}
                                {canDelete(income) && <button onClick={() => openDeleteModal(income)} className="p-1.5 rounded-lg hover:bg-red-100 text-red-500" title="Delete"><Trash2 size={16} /></button>}
                                {canToggle(income) && <button onClick={() => handleToggleActive(income)} className="p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-white/10" title={income.active ? 'Deactivate' : 'Activate'}>{income.active ? <Pause size={14} /> : <Play size={14} />}</button>}
                                {canApprove(income) && <><button onClick={() => openApprovalModal(income, 'reject')} className="p-1.5 rounded-lg hover:bg-red-100 text-red-500" title="Reject"><XCircle size={14} /></button><button onClick={() => openApprovalModal(income, 'approve')} className="p-1.5 rounded-lg hover:bg-emerald-100 text-emerald-500" title="Approve"><CheckCircle size={14} /></button></>}
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {filteredIncomes.map(income => (
                    <div key={income.id} className="bg-white dark:bg-white/5 rounded-2xl p-5 hover:shadow-lg transition-all cursor-pointer border border-gray-100 dark:border-white/5 group" onClick={() => openDetailModal(income)}>
                      <div className="flex justify-between items-start mb-3"><div><h3 className="font-semibold text-lg">{income.source}</h3>{income.tag && <p className="text-xs text-gray-500">{income.tag}</p>}</div>{getStatusBadge(income)}</div>
                      <p className="text-2xl font-bold text-green-600 mb-2">{income.amount.toLocaleString()} ETB</p>
                      <p className="text-sm text-gray-400 mb-3">{new Date(income.date).toLocaleDateString()}</p>
                      <div className="flex flex-wrap gap-2 pt-3 border-t border-gray-100 dark:border-white/10" onClick={(e) => e.stopPropagation()}>
                        <button onClick={() => openDetailModal(income)} className="flex-1 py-2 rounded-xl bg-gray-100 dark:bg-white/10 hover:bg-gray-200 transition-colors text-sm font-medium">View</button>
                        {canEdit(income) && <button onClick={() => openEditModal(income)} className="flex-1 py-2 rounded-xl bg-gray-100 dark:bg-white/10 hover:bg-gray-200 transition-colors text-sm font-medium">Edit</button>}
                        {canToggle(income) && <button onClick={() => handleToggleActive(income)} className="flex-1 py-2 rounded-xl bg-gray-100 dark:bg-white/10 hover:bg-gray-200 transition-colors text-sm font-medium">{income.active ? 'Deactivate' : 'Activate'}</button>}
                        {canApprove(income) && <><button onClick={() => openApprovalModal(income, 'reject')} className="flex-1 py-2 rounded-xl bg-red-100 text-red-600 hover:bg-red-200">Reject</button><button onClick={() => openApprovalModal(income, 'approve')} className="flex-1 py-2 rounded-xl bg-emerald-100 text-emerald-600 hover:bg-emerald-200">Approve</button></>}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="lg:col-span-1">
              <div className="bg-gradient-to-br from-white to-gray-50 dark:from-white/5 dark:to-white/5 rounded-2xl p-5 sticky top-20 border border-gray-100 dark:border-white/5 shadow-sm">
                <div className="flex items-center gap-3 mb-5">
                  <div className="w-10 h-10 rounded-xl bg-gradient-to-r from-green-500 to-emerald-600 flex items-center justify-center shadow-md"><Repeat size={18} className="text-white" /></div>
                  <div><h2 className="font-semibold text-lg">Recurring Incomes</h2><p className="text-xs text-gray-500">Active recurring schedules</p></div>
                  <span className="ml-auto text-xs px-2.5 py-1 bg-green-100 dark:bg-green-500/20 text-green-700 dark:text-green-400 rounded-full font-medium">{recurringIncomes.length}</span>
                </div>
                <div className="space-y-3 max-h-[500px] overflow-y-auto pr-1">
                  {recurringIncomes.length === 0 ? (
                    <div className="text-center py-12 text-gray-400"><Repeat size={40} className="mx-auto mb-3 opacity-30" /><p className="text-sm">No recurring incomes</p></div>
                  ) : (
                    recurringIncomes.map(income => (
                      <div key={income.id} className="p-3 bg-white dark:bg-white/5 rounded-xl border border-gray-100 dark:border-white/10 hover:shadow-md transition-all">
                        <div className="flex justify-between items-start mb-2"><div><p className="font-semibold">{income.source}</p><p className="text-xs text-gray-400 capitalize mt-0.5">{income.recurring_frequency}</p></div><span className="text-sm font-bold text-green-600">{income.amount.toLocaleString()} ETB</span></div>
                        <div className="flex justify-between items-center mt-2 pt-2 border-t border-gray-100 dark:border-white/10">
                          <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${income.active ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-400' : 'bg-gray-100 text-gray-600 dark:bg-gray-500/20 dark:text-gray-400'}`}>{income.active ? 'Active' : 'Inactive'}</span>
                          <div className="flex gap-2">
                            {canToggle(income) && <button onClick={() => handleToggleActive(income)} className="p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-white/10" title={income.active ? 'Deactivate' : 'Activate'}>{income.active ? <Pause size={14} /> : <Play size={14} />}</button>}
                            {canEdit(income) && <button onClick={() => openEditModal(income)} className="p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-white/10" title="Edit"><Edit2 size={12} /></button>}
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>
        </>
      ) : (
        // History Tab
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            <div className="bg-white dark:bg-white/5 rounded-2xl p-5"><p className="text-gray-500 text-sm">Total Income</p><p className="text-2xl font-bold text-green-600">{incomes.filter(i => i.status === 'approved').reduce((sum, i) => sum + i.amount, 0).toLocaleString()} ETB</p></div>
            <div className="bg-white dark:bg-white/5 rounded-2xl p-5"><p className="text-gray-500 text-sm">Total Entries</p><p className="text-2xl font-bold">{incomes.length}</p></div>
            <div className="bg-white dark:bg-white/5 rounded-2xl p-5"><p className="text-gray-500 text-sm">Categories Used</p><p className="text-2xl font-bold">{new Set(incomes.map(i => i.category_id)).size}</p></div>
            <div className="bg-white dark:bg-white/5 rounded-2xl p-5"><p className="text-gray-500 text-sm">Recurring Incomes</p><p className="text-2xl font-bold">{incomes.filter(i => i.is_recurring).length}</p></div>
          </div>

          <div className="bg-white dark:bg-white/5 rounded-2xl p-5">
            <div className="flex flex-col sm:flex-row gap-3">
              <div className="flex-1 relative"><Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" /><input type="text" placeholder="Search..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} className="w-full pl-10 pr-3 py-2.5 rounded-xl border border-gray-200 dark:border-white/10 bg-white dark:bg-white/5" /></div>
              <select value={periodFilter} onChange={(e) => setPeriodFilter(e.target.value)} className="px-3 py-2.5 rounded-xl border border-gray-200 dark:border-white/10 bg-white dark:bg-white/5"><option value="all">All Time</option><option value="year">This Year</option><option value="month">This Month</option></select>
              <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="px-3 py-2.5 rounded-xl border border-gray-200 dark:border-white/10 bg-white dark:bg-white/5"><option value="all">All Status</option><option value="approved">Approved</option><option value="pending">Pending</option><option value="rejected">Rejected</option></select>
              {canExportData() && (<button onClick={handleExportCSV} className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-green-500 to-emerald-600 text-white flex items-center gap-2"><Download size={14} /> Export CSV</button>)}
            </div>
          </div>

          {selectedItems.length > 0 && (
            <div className="bg-green-50 dark:bg-green-500/10 p-3 rounded-xl flex items-center justify-between flex-wrap gap-2">
              <span className="text-sm font-medium">{selectedItems.length} items selected</span>
              <div className="flex gap-2 flex-wrap">
                <button onClick={() => setSelectedItems([])} className="px-3 py-1 rounded-lg border border-gray-300 hover:bg-gray-700 text-sm">Deselect All</button>
                {canManageOwnIncomeStatus() && (<><button onClick={() => { setBulkAction('activate'); setShowBulkStatusModal(true); }} className="px-3 py-1 rounded-lg bg-emerald-500 text-white hover:bg-emerald-600 flex items-center gap-1 text-sm"><Play size={12} /> Activate</button><button onClick={() => { setBulkAction('deactivate'); setShowBulkStatusModal(true); }} className="px-3 py-1 rounded-lg bg-amber-500 text-white hover:bg-amber-600 flex items-center gap-1 text-sm"><Pause size={12} /> Deactivate</button></>)}
                {user?.is_admin && (<button onClick={handleBulkDelete} className="px-3 py-1 rounded-lg bg-red-500 text-white hover:bg-red-600 flex items-center gap-1 text-sm"><Trash2 size={12} /> Delete</button>)}
              </div>
            </div>
          )}

          {filteredIncomes.length === 0 ? (
            <div className="bg-white dark:bg-white/5 rounded-2xl p-12 text-center"><DollarSign size={48} className="mx-auto text-gray-300 mb-4" /><h3 className="text-lg font-medium mb-2">No Income Records</h3><p className="text-gray-500">No income entries found</p></div>
          ) : (
            <div className="bg-white dark:bg-white/5 rounded-2xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[600px]">
                  <thead className="bg-gray-50 dark:bg-white/5">
                    <tr>
                      <th className="px-4 py-3"><input type="checkbox" checked={selectAll} onChange={(e) => { setSelectAll(e.target.checked); setSelectedItems(e.target.checked ? filteredIncomes.map(i => i.id) : []); }} className="rounded" /></th>
                      <th className="px-4 py-3 text-left text-xs font-semibold uppercase">Date</th>
                      <th className="px-4 py-3 text-left text-xs font-semibold uppercase">Source/Tag</th>
                      <th className="px-4 py-3 text-left text-xs font-semibold uppercase">Category</th>
                      <th className="px-4 py-3 text-right text-xs font-semibold uppercase">Amount</th>
                      <th className="px-4 py-3 text-left text-xs font-semibold uppercase">Status</th>
                      <th className="px-4 py-3 text-center text-xs font-semibold uppercase">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 dark:divide-white/5">
                    {filteredIncomes.map(income => (
                      <tr key={income.id} className="hover:bg-gray-50 dark:hover:bg-white/5 transition-colors">
                        <td className="px-4 py-3"><input type="checkbox" checked={selectedItems.includes(income.id)} onChange={(e) => { if (e.target.checked) { setSelectedItems([...selectedItems, income.id]); } else { setSelectedItems(selectedItems.filter(id => id !== income.id)); } }} className="rounded" /></td>
                        <td className="px-4 py-3 text-sm">{new Date(income.date).toLocaleDateString()}</td>
                        <td className="px-4 py-3"><div><p className="font-medium">{income.source}</p>{income.tag && <p className="text-xs text-gray-500">{income.tag}</p>}</div></td>
                        <td className="px-4 py-3"><span className="text-xs px-2.5 py-1 bg-gray-100 dark:bg-white/10 rounded-full">{income.category?.name || 'Uncategorized'}</span></td>
                        <td className="px-4 py-3 text-right font-bold text-green-600">{income.amount.toLocaleString()} ETB</td>
                        <td className="px-4 py-3">{getStatusBadge(income)}</td>
                        <td className="px-4 py-3"><div className="flex items-center justify-center gap-1"><button onClick={() => openDetailModal(income)} className="p-1.5 rounded-lg hover:bg-gray-100"><Eye size={16} /></button>{canDelete(income) && (<button onClick={() => openDeleteModal(income)} className="p-1.5 rounded-lg hover:bg-red-100 text-red-500"><Trash2 size={16} /></button>)}</div></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}

      {/* Add Income Modal */}
      {showAddModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4 overflow-y-auto">
          <div className="bg-white dark:bg-[#1a1a1a] rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto shadow-xl border border-gray-200 dark:border-white/10">
            <div className="sticky top-0 bg-white dark:bg-[#1a1a1a] border-b border-gray-200 dark:border-white/10 px-6 py-4 flex justify-between items-center">
              <h2 className="text-xl font-semibold">{canAddIncomeDirect() || user?.is_admin ? 'Add Income' : 'Request Income'}</h2>
              <button onClick={() => setShowAddModal(false)} className="p-1.5 rounded-lg hover:bg-gray-100"><X size={18} className="text-gray-500" /></button>
            </div>
            <form onSubmit={handleAddIncome} className="p-6 space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div><label className="block text-sm font-medium mb-1.5">Source *</label><input type="text" value={formData.source} onChange={(e) => setFormData({ ...formData, source: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-white/10 bg-white dark:bg-white/5 focus:ring-2 focus:ring-green-500" required /></div>
                <div><label className="block text-sm font-medium mb-1.5">Tag</label><input type="text" value={formData.tag} onChange={(e) => setFormData({ ...formData, tag: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-white/10 bg-white dark:bg-white/5 focus:ring-2 focus:ring-green-500" /></div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div><label className="block text-sm font-medium mb-1.5">Amount (ETB) *</label><input type="number" step="0.01" value={formData.amount} onChange={(e) => setFormData({ ...formData, amount: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-white/10 bg-white dark:bg-white/5 focus:ring-2 focus:ring-green-500" required /></div>
                <div><label className="block text-sm font-medium mb-1.5">Category *</label><div className="flex gap-2"><select value={formData.category_id} onChange={(e) => setFormData({ ...formData, category_id: e.target.value })} className="flex-1 px-3 py-2 rounded-lg border border-gray-300 dark:border-white/10 bg-white dark:bg-white/5 focus:ring-2 focus:ring-green-500" required><option value="">Select Category</option>{categories.map(cat => (<option key={cat.id} value={cat.id}>{cat.name}</option>))}</select><button type="button" onClick={() => setShowCategoryModal(true)} className="px-3 py-2 rounded-lg border border-gray-300 dark:border-white/10 hover:bg-gray-100"><Plus size={16} /></button></div></div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div><label className="block text-sm font-medium mb-1.5">Date *</label><input type="date" value={formData.date} onChange={(e) => setFormData({ ...formData, date: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-white/10 bg-white dark:bg-white/5 focus:ring-2 focus:ring-green-500" required /></div>
                <div><label className="block text-sm font-medium mb-1.5">Description</label><textarea value={formData.description} onChange={(e) => setFormData({ ...formData, description: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-white/10 bg-white dark:bg-white/5 focus:ring-2 focus:ring-green-500" rows="2" /></div>
              </div>
              <div className="border-t pt-4">
                <label className="flex items-center gap-2 cursor-pointer"><input type="checkbox" checked={formData.is_recurring} onChange={(e) => setFormData({ ...formData, is_recurring: e.target.checked })} className="w-4 h-4 text-green-500 rounded" /><span className="text-sm font-medium">Make this recurring</span></label>
                {formData.is_recurring && (<div className="mt-4 pl-6 space-y-4"><div className="grid grid-cols-1 md:grid-cols-2 gap-4"><div><label className="block text-sm font-medium mb-1.5">Frequency</label><select value={formData.recurring_frequency} onChange={(e) => setFormData({ ...formData, recurring_frequency: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-white/10 bg-white dark:bg-white/5"><option value="daily">Daily</option><option value="weekly">Weekly</option><option value="biweekly">Every 2 Weeks</option><option value="monthly">Monthly</option><option value="quarterly">Quarterly</option><option value="yearly">Yearly</option></select></div><div><label className="block text-sm font-medium mb-1.5">Start Date</label><input type="date" value={formData.recurring_start_date} onChange={(e) => setFormData({ ...formData, recurring_start_date: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-white/10 bg-white dark:bg-white/5" /></div></div><div className="grid grid-cols-1 md:grid-cols-2 gap-4"><div><label className="block text-sm font-medium mb-1.5">End Date <span className="text-gray-400">(Optional)</span></label><input type="date" value={formData.recurring_end_date} onChange={(e) => setFormData({ ...formData, recurring_end_date: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-white/10 bg-white dark:bg-white/5" /></div><div className="flex items-center gap-4 pt-1"><label className="flex items-center gap-2"><input type="checkbox" checked={formData.auto_add} onChange={(e) => setFormData({ ...formData, auto_add: e.target.checked })} className="w-4 h-4 text-green-500 rounded" /><span className="text-sm">Auto-add</span></label><label className="flex items-center gap-2"><input type="checkbox" checked={formData.send_reminder} onChange={(e) => setFormData({ ...formData, send_reminder: e.target.checked })} className="w-4 h-4 text-green-500 rounded" /><span className="text-sm">Reminder</span></label></div></div></div>)}
              </div>
              <div className="flex justify-end gap-3 pt-4 border-t"><button type="button" onClick={() => setShowAddModal(false)} className="px-4 py-2 rounded-lg border border-gray-300 dark:border-white/10 hover:bg-gray-700">Cancel</button><button type="submit" className="px-4 py-2 rounded-lg bg-gradient-to-r from-green-500 to-emerald-600 hover:from-green-600 hover:to-emerald-700 text-white flex items-center gap-2"><Check size={16} />{canAddIncomeDirect() || user?.is_admin ? 'Add Income' : 'Submit Request'}</button></div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Income Modal */}
      {showEditModal && selectedIncome && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4 overflow-y-auto">
          <div className="bg-white dark:bg-[#1a1a1a] rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto shadow-xl border border-gray-200 dark:border-white/10">
            <div className="sticky top-0 bg-white dark:bg-[#1a1a1a] border-b border-gray-200 dark:border-white/10 px-6 py-4 flex justify-between items-center"><h2 className="text-xl font-semibold">Edit Income</h2><button onClick={() => setShowEditModal(false)} className="p-1.5 rounded-lg hover:bg-gray-100"><X size={18} /></button></div>
            <form onSubmit={handleEditIncome} className="p-6 space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4"><div><label className="block text-sm font-medium mb-1.5">Source *</label><input type="text" value={formData.source} onChange={(e) => setFormData({ ...formData, source: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-white/10 bg-white dark:bg-white/5 focus:ring-2 focus:ring-green-500" required /></div><div><label className="block text-sm font-medium mb-1.5">Tag</label><input type="text" value={formData.tag} onChange={(e) => setFormData({ ...formData, tag: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-white/10 bg-white dark:bg-white/5 focus:ring-2 focus:ring-green-500" /></div></div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4"><div><label className="block text-sm font-medium mb-1.5">Amount (ETB) *</label><input type="number" step="0.01" value={formData.amount} onChange={(e) => setFormData({ ...formData, amount: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-white/10 bg-white dark:bg-white/5 focus:ring-2 focus:ring-green-500" required /></div><div><label className="block text-sm font-medium mb-1.5">Category *</label><select value={formData.category_id} onChange={(e) => setFormData({ ...formData, category_id: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-white/10 bg-white dark:bg-white/5 focus:ring-2 focus:ring-green-500" required><option value="">Select Category</option>{categories.map(cat => (<option key={cat.id} value={cat.id}>{cat.name}</option>))}</select></div></div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4"><div><label className="block text-sm font-medium mb-1.5">Date *</label><input type="date" value={formData.date} onChange={(e) => setFormData({ ...formData, date: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-white/10 bg-white dark:bg-white/5 focus:ring-2 focus:ring-green-500" required /></div><div><label className="block text-sm font-medium mb-1.5">Description</label><textarea value={formData.description} onChange={(e) => setFormData({ ...formData, description: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-white/10 bg-white dark:bg-white/5 focus:ring-2 focus:ring-green-500" rows="2" /></div></div>
              <div className="border-t pt-4"><label className="flex items-center gap-2 cursor-pointer"><input type="checkbox" checked={formData.is_recurring} onChange={(e) => setFormData({ ...formData, is_recurring: e.target.checked })} className="w-4 h-4 text-green-500 rounded" /><span className="text-sm font-medium">Make this recurring</span></label>
              {formData.is_recurring && (<div className="mt-4 pl-6 space-y-4"><div className="grid grid-cols-1 md:grid-cols-2 gap-4"><div><label className="block text-sm font-medium mb-1.5">Frequency</label><select value={formData.recurring_frequency} onChange={(e) => setFormData({ ...formData, recurring_frequency: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-white/10 bg-white dark:bg-white/5"><option value="daily">Daily</option><option value="weekly">Weekly</option><option value="biweekly">Every 2 Weeks</option><option value="monthly">Monthly</option><option value="quarterly">Quarterly</option><option value="yearly">Yearly</option></select></div><div><label className="block text-sm font-medium mb-1.5">Start Date</label><input type="date" value={formData.recurring_start_date} onChange={(e) => setFormData({ ...formData, recurring_start_date: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-white/10 bg-white dark:bg-white/5" /></div></div><div className="grid grid-cols-1 md:grid-cols-2 gap-4"><div><label className="block text-sm font-medium mb-1.5">End Date <span className="text-gray-400">(Optional)</span></label><input type="date" value={formData.recurring_end_date} onChange={(e) => setFormData({ ...formData, recurring_end_date: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-white/10 bg-white dark:bg-white/5" /></div><div className="flex items-center gap-4 pt-1"><label className="flex items-center gap-2"><input type="checkbox" checked={formData.auto_add} onChange={(e) => setFormData({ ...formData, auto_add: e.target.checked })} className="w-4 h-4 text-green-500 rounded" /><span className="text-sm">Auto-add</span></label><label className="flex items-center gap-2"><input type="checkbox" checked={formData.send_reminder} onChange={(e) => setFormData({ ...formData, send_reminder: e.target.checked })} className="w-4 h-4 text-green-500 rounded" /><span className="text-sm">Reminder</span></label></div></div></div>)}
              </div>
              <div className="flex justify-end gap-3 pt-4 border-t"><button type="button" onClick={() => setShowEditModal(false)} className="px-4 py-2 rounded-lg border border-gray-300 dark:border-white/10 hover:bg-gray-700">Cancel</button><button type="submit" className="px-4 py-2 rounded-lg bg-gradient-to-r from-green-500 to-emerald-600 hover:from-green-600 hover:to-emerald-700 text-white flex items-center gap-2"><Check size={16} />Save Changes</button></div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Modal */}
      {showDeleteModal && selectedIncome && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-[#1a1a1a] rounded-2xl max-w-md w-full shadow-xl border border-gray-200 dark:border-white/10">
            <div className="p-6 text-center">
              <div className="mx-auto w-12 h-12 rounded-full bg-red-100 dark:bg-red-500/20 flex items-center justify-center mb-4"><AlertCircle size={24} className="text-red-500" /></div>
              <h2 className="text-xl font-semibold mb-2">Delete Income</h2>
              <p className="text-gray-500 mb-6">Are you sure you want to delete <strong className="text-red-500">{selectedIncome.source}</strong>? This action cannot be undone.</p>
              <div className="flex gap-3"><button onClick={() => setShowDeleteModal(false)} className="flex-1 px-4 py-2 rounded-lg border border-gray-300 dark:border-white/10 hover:bg-gray-700">Cancel</button><button onClick={handleDeleteIncome} className="flex-1 px-4 py-2 rounded-lg bg-red-500 hover:bg-red-600 text-white">Delete</button></div>
            </div>
          </div>
        </div>
      )}

      {/* Detail Modal with Rejection Reason */}
      {showDetailModal && selectedIncome && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4 overflow-y-auto">
          <div className="bg-white dark:bg-[#1a1a1a] rounded-2xl max-w-lg w-full shadow-xl border border-gray-200 dark:border-white/10">
            <div className="px-6 py-4 border-b border-gray-200 dark:border-white/10 flex justify-between items-center">
              <div className="flex items-center gap-3"><h2 className="text-xl font-semibold">Income Details</h2>{getStatusBadge(selectedIncome)}</div>
              <button onClick={() => setShowDetailModal(false)} className="p-1.5 rounded-lg hover:bg-gray-100"><X size={18} className="text-gray-500" /></button>
            </div>
            <div className="p-6 space-y-4">
              <div className="text-center pb-3 border-b border-gray-100 dark:border-white/5"><p className="text-3xl font-bold text-green-600 dark:text-green-400">{selectedIncome.amount.toLocaleString()} ETB</p>{selectedIncome.is_recurring && <span className="inline-flex items-center gap-1 text-xs px-2 py-1 bg-purple-100 dark:bg-purple-500/20 text-purple-700 dark:text-purple-400 rounded-full mt-2"><Repeat size={12} /> Recurring</span>}</div>
              <div className="grid grid-cols-2 gap-4"><div><p className="text-xs text-gray-500">Source</p><p className="font-medium mt-1">{selectedIncome.source}</p></div><div><p className="text-xs text-gray-500">Tag</p><p className="font-medium mt-1">{selectedIncome.tag || '—'}</p></div><div><p className="text-xs text-gray-500">Category</p><p className="font-medium mt-1">{selectedIncome.category?.name || 'Uncategorized'}</p></div><div><p className="text-xs text-gray-500">Date</p><p className="font-medium mt-1">{new Date(selectedIncome.date).toLocaleDateString()}</p></div></div>
              
              {/* Rejection Reason - Display for rejected income */}
              {selectedIncome.status === 'rejected' && selectedIncome.rejection_reason && (
                <div className="border-t border-red-200 dark:border-red-500/20 pt-4">
                  <p className="text-xs text-red-500 font-medium mb-2">Rejection Reason</p>
                  <div className="bg-red-50 dark:bg-red-500/10 p-3 rounded-lg">
                    <p className="text-sm text-red-700 dark:text-red-400">{selectedIncome.rejection_reason}</p>
                  </div>
                </div>
              )}
              
              <div className="border-t pt-4"><p className="text-xs text-gray-500 mb-2">Added by</p><div className="flex items-center gap-3"><div className="w-8 h-8 rounded-full bg-green-100 dark:bg-green-500/20 flex items-center justify-center text-green-600 dark:text-green-400 font-semibold">{getAddedByDisplay(selectedIncome).text.charAt(0)}</div><div><p className="font-medium">{getAddedByDisplay(selectedIncome).text}</p>{getAddedByDisplay(selectedIncome).showEmail && <p className="text-xs text-gray-500">{getAddedByDisplay(selectedIncome).email}</p>}</div></div></div>
              {selectedIncome.description && (<div className="border-t pt-4"><p className="text-xs text-gray-500 mb-1">Description</p><p className="text-sm">{selectedIncome.description}</p></div>)}
              {selectedIncome.is_recurring && (<div className="border-t pt-4"><p className="text-xs text-gray-500 mb-2">Recurring Details</p><div className="space-y-1 text-sm"><p><span className="text-gray-500">Frequency:</span> <span className="capitalize">{selectedIncome.recurring_frequency}</span></p><p><span className="text-gray-500">Start:</span> {new Date(selectedIncome.recurring_start_date).toLocaleDateString()}</p>{selectedIncome.recurring_end_date && <p><span className="text-gray-500">End:</span> {new Date(selectedIncome.recurring_end_date).toLocaleDateString()}</p>}<p><span className="text-gray-500">Auto-add:</span> {selectedIncome.auto_add ? 'Yes' : 'No'}</p></div></div>)}
            </div>
            <div className="px-6 py-4 border-t border-gray-200 dark:border-white/10 flex justify-end gap-3 bg-gray-50 dark:bg-white/5 rounded-b-2xl">
              {canApprove(selectedIncome) && (<><button onClick={() => openApprovalModal(selectedIncome, 'reject')} className="px-4 py-2 rounded-lg border border-red-400 text-red-500 hover:bg-red-50">Reject</button><button onClick={() => openApprovalModal(selectedIncome, 'approve')} className="px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-600 text-white">Approve</button></>)}
              <button onClick={() => setShowDetailModal(false)} className="px-4 py-2 rounded-lg bg-gradient-to-r from-green-500 to-emerald-600 hover:from-green-600 hover:to-emerald-700 text-white">Close</button>
            </div>
          </div>
        </div>
      )}

      {/* Approval Modal */}
      {showApprovalModal && selectedIncome && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-[#1a1a1a] rounded-2xl max-w-md w-full shadow-xl border border-gray-200 dark:border-white/10">
            <div className="p-6 text-center">
              <div className="mx-auto w-12 h-12 rounded-full bg-emerald-100 dark:bg-emerald-500/20 flex items-center justify-center mb-4"><CheckCircle size={24} className="text-emerald-500" /></div>
              <h2 className="text-xl font-semibold mb-2">Approve Income</h2>
              <p className="text-gray-500 mb-4">Are you sure you want to approve this income?</p>
              <div className="bg-gray-50 dark:bg-white/5 rounded-lg p-3 mb-5"><p className="text-lg font-bold text-green-600">{selectedIncome.amount.toLocaleString()} ETB</p><p className="text-sm text-gray-500">{selectedIncome.source}</p></div>
              <div className="flex gap-3"><button onClick={() => setShowApprovalModal(false)} className="flex-1 px-4 py-2 rounded-lg border border-gray-300 dark:border-white/10 hover:bg-gray-700">Cancel</button><button onClick={handleApproveIncome} className="flex-1 px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-600 text-white">Approve</button></div>
            </div>
          </div>
        </div>
      )}

      {/* Reject Modal */}
      {showRejectModal && selectedIncome && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-[#1a1a1a] rounded-2xl max-w-md w-full shadow-xl border border-gray-200 dark:border-white/10">
            <div className="p-6">
              <div className="text-center mb-4"><div className="mx-auto w-12 h-12 rounded-full bg-red-100 dark:bg-red-500/20 flex items-center justify-center mb-4"><XCircle size={24} className="text-red-500" /></div><h2 className="text-xl font-semibold mb-2">Reject Income</h2><p className="text-gray-500">Please provide a reason:</p></div>
              <textarea value={rejectReason} onChange={(e) => setRejectReason(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-white/10 bg-white dark:bg-white/5 focus:ring-2 focus:ring-green-500" rows="3" placeholder="Enter reason for rejection..." autoFocus />
              <div className="flex gap-3 mt-5"><button onClick={() => setShowRejectModal(false)} className="flex-1 px-4 py-2 rounded-lg border border-gray-300 dark:border-white/10 hover:bg-gray-700">Cancel</button><button onClick={handleRejectIncome} className="flex-1 px-4 py-2 rounded-lg bg-red-500 hover:bg-red-600 text-white">Reject</button></div>
            </div>
          </div>
        </div>
      )}

      {/* Add Category Modal */}
      {showCategoryModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-[#1a1a1a] rounded-2xl max-w-md w-full shadow-xl border border-gray-200 dark:border-white/10">
            <div className="px-6 py-4 border-b border-gray-200 dark:border-white/10 flex justify-between items-center"><h2 className="text-xl font-semibold">Add Category</h2><button onClick={() => setShowCategoryModal(false)} className="p-1.5 rounded-lg hover:bg-gray-100"><X size={18} className="text-gray-500" /></button></div>
            <div className="p-6"><input type="text" value={newCategoryName} onChange={(e) => setNewCategoryName(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-white/10 bg-white dark:bg-white/5 focus:ring-2 focus:ring-green-500" placeholder="Enter category name" autoFocus /></div>
            <div className="px-6 py-4 border-t border-gray-200 dark:border-white/10 flex justify-end gap-3 bg-gray-50 dark:bg-white/5 rounded-b-2xl"><button onClick={() => setShowCategoryModal(false)} className="px-4 py-2 rounded-lg border border-gray-300 dark:border-white/10 hover:bg-gray-700">Cancel</button><button onClick={handleAddCategory} className="px-4 py-2 rounded-lg bg-gradient-to-r from-green-500 to-emerald-600 hover:from-green-600 hover:to-emerald-700 text-white flex items-center gap-2"><Check size={16} />Create</button></div>
          </div>
        </div>
      )}

      {/* Bulk Delete Modal */}
      {showBulkDeleteModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-[#1a1a1a] rounded-2xl max-w-md w-full shadow-xl border border-gray-200 dark:border-white/10">
            <div className="p-6 text-center">
              <div className="mx-auto w-12 h-12 rounded-full bg-red-100 dark:bg-red-500/20 flex items-center justify-center mb-4"><AlertCircle size={24} className="text-red-500" /></div>
              <h2 className="text-xl font-semibold mb-2">Delete Multiple Incomes</h2>
              <p className="text-gray-500 mb-6">Are you sure you want to delete <strong className="text-red-500">{selectedItems.length}</strong> selected income entries? This action cannot be undone.</p>
              <div className="flex gap-3"><button onClick={() => setShowBulkDeleteModal(false)} className="flex-1 px-4 py-2 rounded-lg border border-gray-300 dark:border-white/10 hover:bg-gray-700">Cancel</button><button onClick={confirmBulkDelete} className="flex-1 px-4 py-2 rounded-lg bg-red-500 hover:bg-red-600 text-white">Delete All</button></div>
            </div>
          </div>
        </div>
      )}

      {/* Bulk Status Modal */}
      {showBulkStatusModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-[#1a1a1a] rounded-2xl max-w-md w-full shadow-xl border border-gray-200 dark:border-white/10">
            <div className="p-6 text-center">
              <div className={`mx-auto w-12 h-12 rounded-full flex items-center justify-center mb-4 ${bulkAction === 'activate' ? 'bg-emerald-100 dark:bg-emerald-500/20' : 'bg-amber-100 dark:bg-amber-500/20'}`}>{bulkAction === 'activate' ? <Play size={24} className="text-emerald-500" /> : <Pause size={24} className="text-amber-500" />}</div>
              <h2 className="text-xl font-semibold mb-2">{bulkAction === 'activate' ? 'Activate Incomes' : 'Deactivate Incomes'}</h2>
              <p className="text-gray-500 mb-6">Are you sure you want to {bulkAction} <strong>{selectedItems.length}</strong> selected income entries?</p>
              <div className="flex gap-3"><button onClick={() => setShowBulkStatusModal(false)} className="flex-1 px-4 py-2 rounded-lg border border-gray-300 dark:border-white/10 hover:bg-gray-700">Cancel</button><button onClick={handleBulkStatusChange} className={`flex-1 px-4 py-2 rounded-lg text-white transition-colors ${bulkAction === 'activate' ? 'bg-emerald-500 hover:bg-emerald-600' : 'bg-amber-500 hover:bg-amber-600'}`}>{bulkAction === 'activate' ? 'Activate' : 'Deactivate'}</button></div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Income;