import React, { useState, useEffect } from 'react';
import {
  PiggyBank,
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
  Target,
  DollarSign,
  Wallet,
  Percent,
  TrendingDown,
  Info,
  Trophy,
  Settings,
  Zap,
  Award,
  BarChart3,
  Users,
  Home,
  Car,
  Heart,
  LayoutDashboard,
  Briefcase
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
const COLORS = ['#10b981', '#3b82f6', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899', '#14b8a6', '#f97316'];

const Savings = () => {
  const { user, token } = useAuth();
  const {
    canViewOwnSavings,
    canViewAllSavings,
    canCreateSavingsDirect,
    canCreateSavingsRequest,
    canEditOwnSavings,
    canDeleteOwnSavings,
    canManageOwnSavingsStatus,
    canApproveSavingsRequests,
    canExportData,
    canViewPendingApprovals
  } = usePermission();

  const canAccessPage = canViewOwnSavings() || canViewAllSavings() || user?.is_admin;
  const canCreate = canCreateSavingsDirect() || canCreateSavingsRequest() || user?.is_admin;
  const isAdmin = user?.is_admin;

  // State
  const [savings, setSavings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState('list');
  const [activeTab, setActiveTab] = useState('dashboard');
  const [showFilters, setShowFilters] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [periodFilter, setPeriodFilter] = useState('all');
  const [sortBy, setSortBy] = useState('newest');

  // Statistics
  const [stats, setStats] = useState({
    total_saved: 0,
    monthly_savings: 0,
    total_targets: 0,
    overall_progress: 0,
    pending_count: 0,
    completed_count: 0,
    active_count: 0
  });

  // Modal states
  const [showAddModal, setShowAddModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [showApprovalModal, setShowApprovalModal] = useState(false);
  const [showRejectModal, setShowRejectModal] = useState(false);
  const [showContributionModal, setShowContributionModal] = useState(false);
  const [showBulkDeleteModal, setShowBulkDeleteModal] = useState(false);
  const [showBulkStatusModal, setShowBulkStatusModal] = useState(false);
  const [selectedSavings, setSelectedSavings] = useState(null);
  const [rejectReason, setRejectReason] = useState('');
  const [bulkAction, setBulkAction] = useState(null);
  const [contributionAmount, setContributionAmount] = useState('');

  // Edit Form
  const [formData, setFormData] = useState({
    name: '',
    target_amount: '',
    target_date: '',
    strategy: ''
  });

  // Allocation state
  const [allocationMethod, setAllocationMethod] = useState('percentage');
  const [allocationData, setAllocationData] = useState([]);
  const [saveAllocationPrefs, setSaveAllocationPrefs] = useState(false);
  const [monthlySavings, setMonthlySavings] = useState(0);
  const [allocating, setAllocating] = useState(false);
  const [allocationHistory, setAllocationHistory] = useState([]);
  const [tempPercentageValues, setTempPercentageValues] = useState({});
  const [tempManualValues, setTempManualValues] = useState({});

  // Bulk selection
  const [selectedItems, setSelectedItems] = useState([]);
  const [selectAll, setSelectAll] = useState(false);

  // Calculate progress
  const calculateProgress = (current, target) => {
    return target > 0 ? (current / target) * 100 : 0;
  };

  const getProgressColor = (percentage) => {
    if (percentage >= 100) return 'bg-emerald-500';
    if (percentage >= 75) return 'bg-blue-500';
    if (percentage >= 50) return 'bg-yellow-500';
    if (percentage >= 25) return 'bg-orange-500';
    return 'bg-red-500';
  };

  // Calculate monthly savings (Income - Expenses)
  const calculateMonthlySavings = async () => {
    try {
      const [incomeRes, expenseRes] = await Promise.all([
        axios.get(`${API_URL}/incomes`, { headers: { Authorization: `Bearer ${token}` } }),
        axios.get(`${API_URL}/expenses`, { headers: { Authorization: `Bearer ${token}` } })
      ]);
      
      const currentDate = new Date();
      const currentMonth = currentDate.getMonth();
      const currentYear = currentDate.getFullYear();
      
      const monthlyIncome = incomeRes.data.incomes
        .filter(i => i.status === 'approved' && i.active && 
          new Date(i.date).getMonth() === currentMonth && 
          new Date(i.date).getFullYear() === currentYear)
        .reduce((sum, i) => sum + i.amount, 0);
      
      const monthlyExpense = expenseRes.data.expenses
        .filter(e => e.status === 'approved' && e.active && 
          new Date(e.date).getMonth() === currentMonth && 
          new Date(e.date).getFullYear() === currentYear)
        .reduce((sum, e) => sum + e.amount, 0);
      
      return monthlyIncome - monthlyExpense;
    } catch (error) {
      console.error('Error calculating monthly savings:', error);
      return 0;
    }
  };

  // Load saved allocation preferences
  useEffect(() => {
    const savedPrefs = localStorage.getItem('savings_allocation_prefs');
    if (savedPrefs) {
      const prefs = JSON.parse(savedPrefs);
      setAllocationData(prev => prev.map(item => {
        const saved = prefs.find(p => p.id === item.id);
        if (saved) {
          return {
            ...item,
            percentage: saved.percentage,
            allocated: (saved.percentage / 100) * monthlySavings,
            is_allocated: saved.is_allocated || false
          };
        }
        return item;
      }));
      
      // Also set temp values
      const newTemp = {};
      prefs.forEach(p => {
        newTemp[p.id] = p.percentage;
      });
      setTempPercentageValues(newTemp);
    }
  }, [monthlySavings]);

  // Fetch data
  useEffect(() => {
    if (canAccessPage) {
      fetchSavings();
      loadMonthlySavings();
    }
  }, []);

  const fetchSavings = async () => {
    try {
      setLoading(true);
      const response = await axios.get(`${API_URL}/savings`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setSavings(response.data.savings || []);
      calculateStats(response.data.savings || []);
      initializeAllocation(response.data.savings || []);
    } catch (error) {
      console.error('Error fetching savings:', error);
      toast.error('Failed to load savings goals');
    } finally {
      setLoading(false);
    }
  };

  const loadMonthlySavings = async () => {
    const savingsAmount = await calculateMonthlySavings();
    setMonthlySavings(savingsAmount);
  };

  const calculateStats = (data) => {
    const approved = data.filter(s => s.status === 'approved' && s.active);
    const completed = approved.filter(s => s.current_amount >= s.target_amount);
    const active = approved.filter(s => s.current_amount < s.target_amount);
    const totalSaved = approved.reduce((sum, s) => sum + s.current_amount, 0);
    const totalTargets = approved.reduce((sum, s) => sum + s.target_amount, 0);
    const overallProgress = totalTargets > 0 ? (totalSaved / totalTargets) * 100 : 0;
    const pendingCount = data.filter(s => s.status === 'pending').length;

    setStats({
      total_saved: totalSaved,
      monthly_savings: monthlySavings,
      total_targets: totalTargets,
      overall_progress: overallProgress,
      pending_count: pendingCount,
      completed_count: completed.length,
      active_count: active.length
    });
  };

  const initializeAllocation = (savingsData) => {
    const approved = savingsData.filter(s => s.status === 'approved' && s.active && s.current_amount < s.target_amount);
    const initialAllocation = approved.map(s => ({
      id: s.id,
      name: s.name,
      target_amount: s.target_amount,
      current_amount: s.current_amount,
      allocated: 0,
      percentage: 0,
      is_allocated: false
    }));
    setAllocationData(initialAllocation);
    
    // Load saved preferences
    const savedPrefs = localStorage.getItem('savings_allocation_prefs');
    if (savedPrefs) {
      const prefs = JSON.parse(savedPrefs);
      const newTemp = {};
      initialAllocation.forEach(item => {
        const saved = prefs.find(p => p.id === item.id);
        if (saved) {
          newTemp[item.id] = saved.percentage;
        } else {
          newTemp[item.id] = 0;
        }
      });
      setTempPercentageValues(newTemp);
    } else {
      const initialTemp = {};
      initialAllocation.forEach(item => {
        initialTemp[item.id] = 0;
      });
      setTempPercentageValues(initialTemp);
    }
    
    const initialManualTemp = {};
    initialAllocation.forEach(item => {
      initialManualTemp[item.id] = 0;
    });
    setTempManualValues(initialManualTemp);
  };

  const getStatusBadge = (saving) => {
    if (!saving) return null;
    if (saving.status === 'pending') {
      return <span className="inline-flex items-center gap-1.5 text-xs px-2.5 py-1 bg-amber-100 dark:bg-amber-500/20 text-amber-700 dark:text-amber-400 rounded-full font-medium"><Clock size={12} /> Pending</span>;
    }
    if (saving.status === 'rejected') {
      return <span className="inline-flex items-center gap-1.5 text-xs px-2.5 py-1 bg-red-100 dark:bg-red-500/20 text-red-700 dark:text-red-400 rounded-full font-medium"><XCircle size={12} /> Rejected</span>;
    }
    if (saving.status === 'approved') {
      if (saving.current_amount >= saving.target_amount) {
        return <span className="inline-flex items-center gap-1.5 text-xs px-2.5 py-1 bg-emerald-100 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-400 rounded-full font-medium"><Trophy size={12} /> Completed</span>;
      }
      if (saving.active) {
        return <span className="inline-flex items-center gap-1.5 text-xs px-2.5 py-1 bg-emerald-100 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-400 rounded-full font-medium"><CheckCircle size={12} /> Active</span>;
      } else {
        return <span className="inline-flex items-center gap-1.5 text-xs px-2.5 py-1 bg-gray-100 dark:bg-gray-500/20 text-gray-600 dark:text-gray-400 rounded-full font-medium"><Pause size={12} /> Inactive</span>;
      }
    }
    return null;
  };

  const handleAddSavings = async (e) => {
    e.preventDefault();
    if (!formData.name || !formData.target_amount) {
      toast.error('Please fill all required fields');
      return;
    }
    
    if (formData.target_date) {
      const selectedDate = new Date(formData.target_date);
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      if (selectedDate < today) {
        toast.error('Target date cannot be in the past');
        return;
      }
    }
    
    try {
      await axios.post(`${API_URL}/savings`, formData, {
        headers: { Authorization: `Bearer ${token}` }
      });
      toast.success(canCreateSavingsDirect() || user?.is_admin ? 'Savings goal created successfully' : 'Savings goal request submitted for approval');
      setShowAddModal(false);
      resetForm();
      fetchSavings();
      loadMonthlySavings();
    } catch (error) {
      toast.error(error.response?.data?.error || 'Failed to create savings goal');
    }
  };

  const handleEditSavings = async (e) => {
    e.preventDefault();
    
    if (formData.target_date) {
      const selectedDate = new Date(formData.target_date);
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      if (selectedDate < today) {
        toast.error('Target date cannot be in the past');
        return;
      }
    }
    
    try {
      await axios.put(`${API_URL}/savings/${selectedSavings.id}`, formData, {
        headers: { Authorization: `Bearer ${token}` }
      });
      toast.success('Savings goal updated successfully');
      setShowEditModal(false);
      resetForm();
      fetchSavings();
    } catch (error) {
      toast.error(error.response?.data?.error || 'Failed to update savings goal');
    }
  };

  const handleDeleteSavings = async () => {
    try {
      await axios.delete(`${API_URL}/savings/${selectedSavings.id}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      toast.success('Savings goal deleted successfully');
      setShowDeleteModal(false);
      fetchSavings();
      loadMonthlySavings();
    } catch (error) {
      toast.error('Failed to delete savings goal');
    }
  };

  const handleApproveSavings = async () => {
    try {
      await axios.put(`${API_URL}/savings/${selectedSavings.id}/approve`, { action: 'approve' }, {
        headers: { Authorization: `Bearer ${token}` }
      });
      toast.success('Savings goal approved successfully');
      setShowApprovalModal(false);
      fetchSavings();
    } catch (error) {
      toast.error('Failed to approve savings goal');
    }
  };

  const handleRejectSavings = async () => {
    if (!rejectReason.trim()) {
      toast.error('Please provide a reason for rejection');
      return;
    }
    try {
      await axios.put(`${API_URL}/savings/${selectedSavings.id}/approve`, { action: 'reject', reason: rejectReason }, {
        headers: { Authorization: `Bearer ${token}` }
      });
      toast.success('Savings goal rejected');
      setShowRejectModal(false);
      setRejectReason('');
      fetchSavings();
    } catch (error) {
      toast.error('Failed to reject savings goal');
    }
  };

  const handleToggleActive = async (saving) => {
    try {
      await axios.put(`${API_URL}/savings/${saving.id}/toggle-active`, {}, {
        headers: { Authorization: `Bearer ${token}` }
      });
      toast.success(saving.active ? 'Savings goal deactivated' : 'Savings goal activated');
      fetchSavings();
    } catch (error) {
      toast.error('Failed to toggle status');
    }
  };

  const handleAddContribution = async () => {
    if (!contributionAmount || parseFloat(contributionAmount) <= 0) {
      toast.error('Please enter a valid amount');
      return;
    }
    try {
      await axios.post(`${API_URL}/savings/${selectedSavings.id}/contribute`, {
        amount: parseFloat(contributionAmount),
        date: new Date().toISOString().split('T')[0]
      }, {
        headers: { Authorization: `Bearer ${token}` }
      });
      toast.success('Contribution added successfully');
      setShowContributionModal(false);
      setContributionAmount('');
      fetchSavings();
      loadMonthlySavings();
    } catch (error) {
      toast.error('Failed to add contribution');
    }
  };

  const applyAllocation = async () => {
    if (allocationData.length === 0) {
      toast.error('No active savings goals to allocate');
      return;
    }

    if (monthlySavings === 0) {
      toast.error('No savings available to allocate this month');
      return;
    }

    // Calculate total allocated
    let totalAllocated = 0;
    if (allocationMethod === 'percentage') {
      totalAllocated = allocationData.reduce((sum, item) => sum + ((tempPercentageValues[item.id] || 0) / 100) * monthlySavings, 0);
    } else {
      totalAllocated = allocationData.reduce((sum, item) => sum + (tempManualValues[item.id] || 0), 0);
    }
    
    if (totalAllocated > monthlySavings) {
      toast.error(`Total allocation exceeds available savings by ${(totalAllocated - monthlySavings).toFixed(2)} ETB`);
      return;
    }

    setAllocating(true);
    try {
      const contributions = [];
      for (const item of allocationData) {
        let amountToAllocate = 0;
        if (allocationMethod === 'percentage') {
          amountToAllocate = ((tempPercentageValues[item.id] || 0) / 100) * monthlySavings;
        } else {
          amountToAllocate = tempManualValues[item.id] || 0;
        }
        
        if (amountToAllocate > 0) {
          await axios.post(`${API_URL}/savings/${item.id}/contribute`, {
            amount: amountToAllocate,
            date: new Date().toISOString().split('T')[0],
            note: `Monthly allocation for ${new Date().toLocaleString('default', { month: 'long', year: 'numeric' })}`
          }, {
            headers: { Authorization: `Bearer ${token}` }
          });
          contributions.push({ name: item.name, amount: amountToAllocate });
        }
      }

      // Save preferences if enabled
      if (saveAllocationPrefs) {
        const preferences = allocationData.map(item => ({
          id: item.id,
          percentage: tempPercentageValues[item.id] || 0,
          name: item.name
        }));
        localStorage.setItem('savings_allocation_prefs', JSON.stringify(preferences));
        toast.success('Allocation preferences saved for next month');
      }

      toast.success(`Successfully allocated ${totalAllocated.toLocaleString()} ETB to ${contributions.length} savings goals`);
      fetchSavings();
      loadMonthlySavings();
      
    } catch (error) {
      console.error('Allocation error:', error);
      toast.error('Failed to allocate savings');
    } finally {
      setAllocating(false);
    }
  };

  const resetForm = () => {
    setFormData({
      name: '',
      target_amount: '',
      target_date: '',
      strategy: ''
    });
    setSelectedSavings(null);
  };

  const openEditModal = (saving) => {
    if (saving.status === 'rejected') {
      toast.error('Rejected savings goal cannot be edited');
      return;
    }
    setSelectedSavings(saving);
    setFormData({
      name: saving.name,
      target_amount: saving.target_amount,
      target_date: saving.target_date?.split('T')[0] || '',
      strategy: saving.strategy || ''
    });
    setShowEditModal(true);
  };

  const openDeleteModal = (saving) => {
    setSelectedSavings(saving);
    setShowDeleteModal(true);
  };

  const openDetailModal = (saving) => {
    setSelectedSavings(saving);
    setShowDetailModal(true);
  };

  const openContributionModal = (saving) => {
    setSelectedSavings(saving);
    setShowContributionModal(true);
  };

  const openApprovalModal = (saving, action) => {
    setSelectedSavings(saving);
    if (action === 'reject') {
      setShowRejectModal(true);
    } else {
      setShowApprovalModal(true);
    }
  };

  const getAddedByDisplay = (saving) => {
    if (!saving) return { text: 'Unknown', showEmail: false, label: 'Created by' };
    const isAdmin = user?.is_admin;
    const isOwner = saving.user_id === user?.id;
    if (isOwner) return { text: 'You', showEmail: false, label: 'Created by' };
    if (isAdmin) return { text: saving.user?.full_name || 'Unknown', email: saving.user?.email, showEmail: true, label: 'Created by' };
    return { text: 'Another member', showEmail: false, label: 'Created by' };
  };

  const getFilteredSavings = () => {
    let filtered = [...savings];
    if (searchTerm) {
      filtered = filtered.filter(s => s.name.toLowerCase().includes(searchTerm.toLowerCase()));
    }
    if (statusFilter !== 'all') filtered = filtered.filter(s => s.status === statusFilter);
    if (periodFilter === 'month') {
      const now = new Date();
      filtered = filtered.filter(s => {
        const date = new Date(s.created_at);
        return date.getMonth() === now.getMonth() && date.getFullYear() === now.getFullYear();
      });
    } else if (periodFilter === 'year') {
      const now = new Date();
      filtered = filtered.filter(s => new Date(s.created_at).getFullYear() === now.getFullYear());
    }
    filtered.sort((a, b) => {
      switch (sortBy) {
        case 'newest': return new Date(b.created_at) - new Date(a.created_at);
        case 'oldest': return new Date(a.created_at) - new Date(b.created_at);
        case 'target_highest': return b.target_amount - a.target_amount;
        case 'target_lowest': return a.target_amount - b.target_amount;
        case 'progress_highest': return (b.current_amount / b.target_amount) - (a.current_amount / a.target_amount);
        default: return 0;
      }
    });
    return filtered;
  };

  const handleExportCSV = () => {
    const filtered = getFilteredSavings();
    const headers = ['Name', 'Target Amount', 'Current Amount', 'Progress', 'Target Date', 'Status', 'Strategy'];
    const rows = filtered.map(saving => [
      saving.name,
      saving.target_amount,
      saving.current_amount,
      `${((saving.current_amount / saving.target_amount) * 100).toFixed(1)}%`,
      saving.target_date ? new Date(saving.target_date).toLocaleDateString() : 'No target',
      saving.status,
      saving.strategy || ''
    ]);
    const csvContent = [headers, ...rows].map(row => row.join(',')).join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `savings_export_${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success('Export completed');
  };

  const handleBulkDelete = async () => {
    if (selectedItems.length === 0) return;
    setShowBulkDeleteModal(true);
  };

  const confirmBulkDelete = async () => {
    try {
      await axios.post(`${API_URL}/savings/bulk-delete`, { ids: selectedItems }, {
        headers: { Authorization: `Bearer ${token}` }
      });
      toast.success(`${selectedItems.length} savings goals deleted`);
      setSelectedItems([]);
      setShowBulkDeleteModal(false);
      fetchSavings();
      loadMonthlySavings();
    } catch (error) {
      toast.error('Failed to delete selected items');
    }
  };

  const handleBulkStatusChange = async () => {
    try {
      await axios.post(`${API_URL}/savings/bulk-status`, { ids: selectedItems, action: bulkAction }, {
        headers: { Authorization: `Bearer ${token}` }
      });
      toast.success(`${selectedItems.length} savings goals ${bulkAction === 'activate' ? 'activated' : 'deactivated'}`);
      setSelectedItems([]);
      setShowBulkStatusModal(false);
      fetchSavings();
    } catch (error) {
      toast.error('Failed to update status');
    }
  };

  const filteredSavings = getFilteredSavings();
  const activeFilterCount = [statusFilter !== 'all', periodFilter !== 'all'].filter(Boolean).length;

  // Separate goals
  const activeGoals = savings.filter(s => s.status === 'approved' && s.active && s.current_amount < s.target_amount);
  const completedGoals = savings.filter(s => s.status === 'approved' && s.active && s.current_amount >= s.target_amount);
  const pendingGoals = savings.filter(s => s.status === 'pending');
  const rejectedGoals = savings.filter(s => s.status === 'rejected');

  // Get total allocated for display
  const totalAllocatedDisplay = allocationMethod === 'percentage'
    ? allocationData.reduce((sum, item) => sum + ((tempPercentageValues[item.id] || 0) / 100) * monthlySavings, 0)
    : allocationData.reduce((sum, item) => sum + (tempManualValues[item.id] || 0), 0);

  const remainingDisplay = monthlySavings - totalAllocatedDisplay;
  // CORRECTED PERMISSION HELPER FUNCTIONS
  const canEdit = (saving) => {
    if (!saving) return false;
    if (user?.is_admin) return saving.status !== 'pending';
    if (saving.user_id === user?.id && canEditOwnSavings()) return true;
    return false;
  };

  const canDelete = (saving) => {
    if (!saving) return false;
    if (user?.is_admin) return true;
    if (saving.user_id === user?.id && canDeleteOwnSavings()) return true;
    return false;
  };

  const canToggle = (saving) => {
    if (!saving) return false;
    if (user?.is_admin) return saving.status === 'approved';
    if (saving.status !== 'approved') return false;
    if (saving.user_id === user?.id) return canManageOwnSavingsStatus();
    return false;
  };

  const canApprove = (saving) => {
    if (!saving) return false;
    if (saving.status !== 'pending') return false;
    return canApproveSavingsRequests() || user?.is_admin;
  };
  // Loading state
  if (loading) {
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
          <p className="text-gray-500">You don't have permission to access the Savings page</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold bg-gradient-to-r from-emerald-500 to-teal-600 bg-clip-text text-transparent">Savings Goals</h1>
          <p className="text-gray-500 dark:text-gray-400 text-sm mt-1">Track and manage your savings goals</p>
        </div>
        {canCreate && (
          <button onClick={() => setShowAddModal(true)} className="finwise-button-primary flex items-center gap-2 shadow-lg hover:shadow-xl transition-all bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700">
            <Plus size={18} />
            {canCreateSavingsDirect() || user?.is_admin ? 'Create Goal' : 'Request Goal'}
          </button>
        )}
      </div>

      {/* Tabs */}
      <div className="border-b border-gray-200 dark:border-white/10">
        <div className="flex gap-6 overflow-x-auto pb-0.5">
          <button onClick={() => setActiveTab('dashboard')} className={`pb-3 px-1 text-sm font-medium transition-all relative whitespace-nowrap ${activeTab === 'dashboard' ? 'text-emerald-500 border-b-2 border-emerald-500' : 'text-gray-500 hover:text-gray-700 dark:hover:text-gray-300'}`}>
            <div className="flex items-center gap-2"><LayoutDashboard size={16} />Dashboard</div>
          </button>
          <button onClick={() => setActiveTab('goals')} className={`pb-3 px-1 text-sm font-medium transition-all relative whitespace-nowrap ${activeTab === 'goals' ? 'text-emerald-500 border-b-2 border-emerald-500' : 'text-gray-500 hover:text-gray-700 dark:hover:text-gray-300'}`}>
            <div className="flex items-center gap-2"><Target size={16} />Goals</div>
          </button>
          {isAdmin && (
            <button onClick={() => setActiveTab('allocation')} className={`pb-3 px-1 text-sm font-medium transition-all relative whitespace-nowrap ${activeTab === 'allocation' ? 'text-emerald-500 border-b-2 border-emerald-500' : 'text-gray-500 hover:text-gray-700 dark:hover:text-gray-300'}`}>
              <div className="flex items-center gap-2"><Wallet size={16} />Allocation</div>
            </button>
          )}
        </div>
      </div>

      {/* Dashboard Tab */}
      {activeTab === 'dashboard' && (
        <>
          {/* Statistics Cards - Beautiful Gradient Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            <div className="relative overflow-hidden bg-gradient-to-br from-emerald-500 to-teal-600 rounded-2xl p-5 text-white shadow-lg hover:shadow-xl transition-all duration-300 transform hover:-translate-y-1">
              <div className="absolute top-0 right-0 w-20 h-20 bg-white/10 rounded-full -mr-10 -mt-10"></div>
              <div className="absolute bottom-0 left-0 w-16 h-16 bg-white/10 rounded-full -ml-8 -mb-8"></div>
              <div className="relative z-10">
                <div className="flex items-center justify-between">
                  <PiggyBank size={28} className="text-white/80" />
                  <span className="text-xs bg-white/20 px-2 py-1 rounded-full">Total</span>
                </div>
                <p className="text-2xl font-bold mt-3">{stats.total_saved.toLocaleString()} ETB</p>
                <p className="text-sm text-white/80 mt-1">Total Saved</p>
              </div>
            </div>

            <div className="relative overflow-hidden bg-gradient-to-br from-blue-500 to-cyan-600 rounded-2xl p-5 text-white shadow-lg hover:shadow-xl transition-all duration-300 transform hover:-translate-y-1">
              <div className="absolute top-0 right-0 w-20 h-20 bg-white/10 rounded-full -mr-10 -mt-10"></div>
              <div className="absolute bottom-0 left-0 w-16 h-16 bg-white/10 rounded-full -ml-8 -mb-8"></div>
              <div className="relative z-10">
                <div className="flex items-center justify-between">
                  <TrendingUp size={28} className="text-white/80" />
                  <span className="text-xs bg-white/20 px-2 py-1 rounded-full">Monthly</span>
                </div>
                <p className="text-2xl font-bold mt-3">{monthlySavings.toLocaleString()} ETB</p>
                <p className="text-sm text-white/80 mt-1">Monthly Savings</p>
              </div>
            </div>

            <div className="relative overflow-hidden bg-gradient-to-br from-purple-500 to-pink-500 rounded-2xl p-5 text-white shadow-lg hover:shadow-xl transition-all duration-300 transform hover:-translate-y-1">
              <div className="absolute top-0 right-0 w-20 h-20 bg-white/10 rounded-full -mr-10 -mt-10"></div>
              <div className="absolute bottom-0 left-0 w-16 h-16 bg-white/10 rounded-full -ml-8 -mb-8"></div>
              <div className="relative z-10">
                <div className="flex items-center justify-between">
                  <Target size={28} className="text-white/80" />
                  <span className="text-xs bg-white/20 px-2 py-1 rounded-full">Targets</span>
                </div>
                <p className="text-2xl font-bold mt-3">{stats.total_targets.toLocaleString()} ETB</p>
                <p className="text-sm text-white/80 mt-1">Total Targets</p>
              </div>
            </div>

            <div className="relative overflow-hidden bg-gradient-to-br from-orange-500 to-red-500 rounded-2xl p-5 text-white shadow-lg hover:shadow-xl transition-all duration-300 transform hover:-translate-y-1">
              <div className="absolute top-0 right-0 w-20 h-20 bg-white/10 rounded-full -mr-10 -mt-10"></div>
              <div className="absolute bottom-0 left-0 w-16 h-16 bg-white/10 rounded-full -ml-8 -mb-8"></div>
              <div className="relative z-10">
                <div className="flex items-center justify-between">
                  <Percent size={28} className="text-white/80" />
                  <span className="text-xs bg-white/20 px-2 py-1 rounded-full">Progress</span>
                </div>
                <p className="text-2xl font-bold mt-3">{stats.overall_progress.toFixed(1)}%</p>
                <p className="text-sm text-white/80 mt-1">Overall Progress</p>
              </div>
            </div>
          </div>

          {/* Second Row Stats */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
            <div className="bg-white dark:bg-white/5 rounded-2xl p-5 border border-gray-100 dark:border-white/10 shadow-sm hover:shadow-md transition-all">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-gray-500 text-sm">Active Goals</p>
                  <p className="text-2xl font-bold text-emerald-600">{stats.active_count}</p>
                </div>
                <div className="w-12 h-12 bg-emerald-100 dark:bg-emerald-500/20 rounded-xl flex items-center justify-center">
                  <Target size={22} className="text-emerald-500" />
                </div>
              </div>
            </div>
            <div className="bg-white dark:bg-white/5 rounded-2xl p-5 border border-gray-100 dark:border-white/10 shadow-sm hover:shadow-md transition-all">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-gray-500 text-sm">Completed Goals</p>
                  <p className="text-2xl font-bold text-emerald-600">{stats.completed_count}</p>
                </div>
                <div className="w-12 h-12 bg-emerald-100 dark:bg-emerald-500/20 rounded-xl flex items-center justify-center">
                  <Trophy size={22} className="text-emerald-500" />
                </div>
              </div>
            </div>
            {canViewPendingApprovals() && (
              <div onClick={() => setActiveTab('goals')} className="bg-white dark:bg-white/5 rounded-2xl p-5 border border-gray-100 dark:border-white/10 shadow-sm hover:shadow-md transition-all cursor-pointer">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-gray-500 text-sm">Pending Requests</p>
                    <p className="text-2xl font-bold text-amber-600">{stats.pending_count}</p>
                  </div>
                  <div className="w-12 h-12 bg-amber-100 dark:bg-amber-500/20 rounded-xl flex items-center justify-center">
                    <Clock size={22} className="text-amber-500" />
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Overall Progress Bar */}
          <div className="bg-white dark:bg-white/5 rounded-2xl p-6 border border-gray-100 dark:border-white/10 shadow-sm">
            <div className="flex justify-between items-center mb-3">
              <h3 className="font-semibold text-gray-900 dark:text-white">Overall Savings Progress</h3>
              <span className="text-sm text-gray-500">{stats.total_saved.toLocaleString()} / {stats.total_targets.toLocaleString()} ETB</span>
            </div>
            <div className="h-3 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden">
              <div 
                className="h-full bg-gradient-to-r from-emerald-500 to-teal-500 rounded-full transition-all duration-500"
                style={{ width: `${Math.min(stats.overall_progress, 100)}%` }}
              />
            </div>
            <p className="text-xs text-gray-500 mt-2">{stats.overall_progress.toFixed(1)}% complete</p>
          </div>

          {/* Active Goals Preview */}
          <div className="bg-white dark:bg-white/5 rounded-2xl p-6 border border-gray-100 dark:border-white/10 shadow-sm">
            <div className="flex items-center gap-2 mb-4">
              <Target size={18} className="text-emerald-500" />
              <h3 className="font-semibold text-gray-900 dark:text-white">Active Savings Goals</h3>
              <span className="text-xs px-2 py-0.5 bg-gray-100 dark:bg-white/10 rounded-full">{activeGoals.length}</span>
            </div>
            {activeGoals.length === 0 ? (
              <div className="text-center py-8 text-gray-500">
                <PiggyBank size={48} className="mx-auto mb-3 opacity-30" />
                <p>No active savings goals</p>
                <p className="text-sm mt-1">Create your first savings goal to get started</p>
              </div>
            ) : (
              <div className="space-y-4">
                {activeGoals.slice(0, 3).map(saving => {
                  const progress = calculateProgress(saving.current_amount, saving.target_amount);
                  return (
                    <div key={saving.id} className="p-4 bg-gray-50 dark:bg-white/5 rounded-xl hover:shadow-md transition-all cursor-pointer" onClick={() => openDetailModal(saving)}>
                      <div className="flex justify-between items-start mb-2">
                        <div>
                          <h4 className="font-semibold text-gray-900 dark:text-white">{saving.name}</h4>
                          {saving.target_date && <p className="text-xs text-gray-500 mt-0.5">Target: {new Date(saving.target_date).toLocaleDateString()}</p>}
                        </div>
                        <span className="text-sm font-bold text-emerald-600">{saving.current_amount.toLocaleString()} / {saving.target_amount.toLocaleString()} ETB</span>
                      </div>
                      <div className="h-2 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden">
                        <div className={`h-full ${getProgressColor(progress)} rounded-full transition-all duration-500`} style={{ width: `${Math.min(progress, 100)}%` }} />
                      </div>
                      <p className="text-xs text-gray-500 mt-1">{progress.toFixed(1)}% complete</p>
                    </div>
                  );
                })}
                {activeGoals.length > 3 && (
                  <button onClick={() => setActiveTab('goals')} className="w-full text-center text-sm text-primary-500 hover:text-primary-600 mt-2">
                    View all {activeGoals.length} active goals →
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Completed Goals Preview */}
          {completedGoals.length > 0 && (
            <div className="bg-gradient-to-r from-emerald-50 to-teal-50 dark:from-emerald-500/10 dark:to-teal-500/10 rounded-2xl p-6 border border-emerald-100 dark:border-emerald-500/20 shadow-sm">
              <div className="flex items-center gap-2 mb-4">
                <Trophy size={18} className="text-emerald-600" />
                <h3 className="font-semibold text-emerald-700 dark:text-emerald-400">Completed Goals</h3>
                <span className="text-xs px-2 py-0.5 bg-emerald-200 dark:bg-emerald-500/30 text-emerald-800 dark:text-emerald-300 rounded-full">{completedGoals.length}</span>
              </div>
              <div className="space-y-3">
                {completedGoals.slice(0, 3).map(saving => (
                  <div key={saving.id} className="p-3 bg-white dark:bg-white/5 rounded-xl flex justify-between items-center cursor-pointer hover:shadow-md transition-all" onClick={() => openDetailModal(saving)}>
                    <div>
                      <p className="font-medium text-gray-900 dark:text-white">{saving.name}</p>
                      <p className="text-xs text-gray-500">Target: {saving.target_amount.toLocaleString()} ETB</p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-bold text-emerald-600">Completed!</p>
                      <p className="text-xs text-gray-500">{new Date(saving.updated_at).toLocaleDateString()}</p>
                    </div>
                  </div>
                ))}
                {completedGoals.length > 3 && (
                  <button onClick={() => setActiveTab('goals')} className="w-full text-center text-sm text-primary-500 hover:text-primary-600 mt-2">
                    View all {completedGoals.length} completed goals →
                  </button>
                )}
              </div>
            </div>
          )}
        </>
      )}

      {/* Goals Tab */}
      {activeTab === 'goals' && (
        <>
          {/* Search and Filters */}
          <div className="bg-white dark:bg-white/5 rounded-2xl p-5 border border-gray-100 dark:border-white/10 shadow-sm">
            <div className="flex flex-col lg:flex-row gap-3">
              <div className="flex-1 relative">
                <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
                <input type="text" placeholder="Search savings goals..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} className="w-full pl-11 pr-4 py-2.5 rounded-xl border border-gray-200 dark:border-white/10 bg-white dark:bg-white/5 focus:ring-2 focus:ring-emerald-500" />
              </div>
              <div className="flex flex-wrap gap-2">
                <button onClick={() => setShowFilters(!showFilters)} className={`px-4 py-2.5 rounded-xl border transition-all flex items-center gap-2 ${showFilters ? 'bg-emerald-500 text-white border-emerald-500' : 'border-gray-200 dark:border-white/10 hover:bg-gray-100 dark:hover:bg-white/10'}`}>
                  <Filter size={16} /><span className="text-sm">Filters</span>
                  {activeFilterCount > 0 && <span className="ml-1 w-5 h-5 rounded-full bg-emerald-500 text-white text-xs flex items-center justify-center">{activeFilterCount}</span>}
                </button>
                {canExportData() && (<button onClick={handleExportCSV} className="px-4 py-2.5 rounded-xl border border-gray-200 dark:border-white/10 hover:bg-gray-100 dark:hover:bg-white/10 transition-all flex items-center gap-2"><Download size={16} /><span className="text-sm">Export</span></button>)}
                <button onClick={fetchSavings} className="px-4 py-2.5 rounded-xl border border-gray-200 dark:border-white/10 hover:bg-gray-100 dark:hover:bg-white/10 transition-all flex items-center gap-2"><RefreshCw size={16} className={loading ? 'animate-spin' : ''} /><span className="text-sm">Refresh</span></button>
                <div className="flex rounded-xl overflow-hidden border border-gray-200 dark:border-white/10">
                  <button onClick={() => setViewMode('list')} className={`p-2.5 px-4 transition-all ${viewMode === 'list' ? 'bg-emerald-500 text-white' : 'hover:bg-gray-100 dark:hover:bg-white/10'}`}><List size={16} /></button>
                  <button onClick={() => setViewMode('grid')} className={`p-2.5 px-4 transition-all ${viewMode === 'grid' ? 'bg-emerald-500 text-white' : 'hover:bg-gray-100 dark:hover:bg-white/10'}`}><Grid size={16} /></button>
                </div>
              </div>
            </div>

            {showFilters && (
              <div className="mt-4 pt-4 border-t border-gray-200 dark:border-white/10">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="space-y-1"><label className="text-xs text-gray-500 font-medium">Status</label><select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="w-full px-4 py-2 rounded-xl border border-gray-200 dark:border-white/10 bg-white dark:bg-white/5 focus:ring-2 focus:ring-emerald-500 text-sm"><option value="all">All Status</option><option value="approved">Approved</option><option value="pending">Pending</option><option value="rejected">Rejected</option></select></div>
                  <div className="space-y-1"><label className="text-xs text-gray-500 font-medium">Period</label><select value={periodFilter} onChange={(e) => setPeriodFilter(e.target.value)} className="w-full px-4 py-2 rounded-xl border border-gray-200 dark:border-white/10 bg-white dark:bg-white/5 focus:ring-2 focus:ring-emerald-500 text-sm"><option value="all">All Time</option><option value="year">This Year</option><option value="month">This Month</option></select></div>
                  <div className="space-y-1"><label className="text-xs text-gray-500 font-medium">Sort By</label><select value={sortBy} onChange={(e) => setSortBy(e.target.value)} className="w-full px-4 py-2 rounded-xl border border-gray-200 dark:border-white/10 bg-white dark:bg-white/5 focus:ring-2 focus:ring-emerald-500 text-sm"><option value="newest">Newest First</option><option value="oldest">Oldest First</option><option value="target_highest">Highest Target</option><option value="target_lowest">Lowest Target</option><option value="progress_highest">Highest Progress</option></select></div>
                </div>
              </div>
            )}
          </div>

          {/* Active Goals Section */}
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <Target size={18} className="text-emerald-500" />
              <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Active Goals</h2>
              <span className="text-xs px-2 py-0.5 bg-gray-100 dark:bg-white/10 rounded-full">{activeGoals.length}</span>
            </div>
            
            {activeGoals.length === 0 ? (
              <div className="bg-white dark:bg-white/5 rounded-2xl p-12 text-center border border-gray-100 dark:border-white/10">
                <PiggyBank size={56} className="mx-auto text-gray-300 dark:text-gray-600 mb-4" />
                <h3 className="text-lg font-medium mb-2">No Active Savings Goals</h3>
                <p className="text-gray-500">Create your first savings goal to get started</p>
              </div>
            ) : viewMode === 'list' ? (
              <div className="bg-white dark:bg-white/5 rounded-2xl overflow-hidden border border-gray-100 dark:border-white/10 shadow-sm">
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[800px]">
                    <thead className="bg-gray-50 dark:bg-white/5">
                      <tr className="border-b border-gray-200 dark:border-white/10">
                        <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">Name</th>
                        <th className="px-4 py-3 text-right text-xs font-semibold text-gray-500 uppercase tracking-wider">Target</th>
                        <th className="px-4 py-3 text-right text-xs font-semibold text-gray-500 uppercase tracking-wider">Saved</th>
                        <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">Progress</th>
                        <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">Target Date</th>
                        <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">Status</th>
                        <th className="px-4 py-3 text-center text-xs font-semibold text-gray-500 uppercase tracking-wider">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100 dark:divide-white/5">
                      {activeGoals.map(saving => {
                        const progress = calculateProgress(saving.current_amount, saving.target_amount);
                        return (
                          <tr key={saving.id} className="hover:bg-gray-50 dark:hover:bg-white/5 transition-colors cursor-pointer group" onClick={() => openDetailModal(saving)}>
                            <td className="px-4 py-3"><p className="font-medium">{saving.name}</p></td>
                            <td className="px-4 py-3 text-right font-medium">{saving.target_amount.toLocaleString()} ETB</td>
                            <td className="px-4 py-3 text-right text-emerald-600 font-medium">{saving.current_amount.toLocaleString()} ETB</td>
                            <td className="px-4 py-3 min-w-[150px]">
                              <div className="flex items-center gap-2">
                                <div className="flex-1 h-2 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden">
                                  <div className={`h-full ${getProgressColor(progress)} rounded-full transition-all`} style={{ width: `${Math.min(progress, 100)}%` }} />
                                </div>
                                <span className="text-xs text-gray-500">{progress.toFixed(1)}%</span>
                              </div>
                             </td>
                            <td className="px-4 py-3 text-sm">{saving.target_date ? new Date(saving.target_date).toLocaleDateString() : '—'}</td>
                            <td className="px-4 py-3">{getStatusBadge(saving)}</td>
                            <td className="px-4 py-3">
                              <div className="flex items-center justify-center gap-1 opacity-70 group-hover:opacity-100 transition-opacity" onClick={(e) => e.stopPropagation()}>
                                <button onClick={() => openDetailModal(saving)} className="p-1.5 rounded-lg hover:bg-gray-100" title="View"><Eye size={16} /></button>
                                {canEdit(saving) && <button onClick={() => openEditModal(saving)} className="p-1.5 rounded-lg hover:bg-gray-100" title="Edit"><Edit2 size={16} /></button>}
                                {saving.status === 'approved' && <button onClick={() => openContributionModal(saving)} className="p-1.5 rounded-lg hover:bg-gray-100" title="Add Contribution"><Plus size={14} /></button>}
                                {canDelete(saving) && <button onClick={() => openDeleteModal(saving)} className="p-1.5 rounded-lg hover:bg-red-100 text-red-500" title="Delete"><Trash2 size={16} /></button>}
                                {canToggle(saving) && <button onClick={() => handleToggleActive(saving)} className="p-1.5 rounded-lg hover:bg-gray-100" title={saving.active ? 'Deactivate' : 'Activate'}>{saving.active ? <Pause size={14} /> : <Play size={14} />}</button>}
                                {canApprove(saving) && <><button onClick={() => openApprovalModal(saving, 'reject')} className="p-1.5 rounded-lg hover:bg-red-100 text-red-500" title="Reject"><XCircle size={14} /></button><button onClick={() => openApprovalModal(saving, 'approve')} className="p-1.5 rounded-lg hover:bg-emerald-100 text-emerald-500" title="Approve"><CheckCircle size={14} /></button></>}
                              </div>
                             </td>
                           </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {activeGoals.map(saving => {
                  const progress = calculateProgress(saving.current_amount, saving.target_amount);
                  return (
                    <div key={saving.id} className="bg-white dark:bg-white/5 rounded-2xl p-5 hover:shadow-lg transition-all cursor-pointer border border-gray-100 dark:border-white/5 group" onClick={() => openDetailModal(saving)}>
                      <div className="flex justify-between items-start mb-3">
                        <h3 className="font-semibold text-lg">{saving.name}</h3>
                        {getStatusBadge(saving)}
                      </div>
                      <div className="flex justify-between text-sm mb-2">
                        <span className="text-gray-500">Target:</span>
                        <span className="font-medium">{saving.target_amount.toLocaleString()} ETB</span>
                      </div>
                      <div className="flex justify-between text-sm mb-2">
                        <span className="text-gray-500">Saved:</span>
                        <span className="font-medium text-emerald-600">{saving.current_amount.toLocaleString()} ETB</span>
                      </div>
                      <div className="mb-3">
                        <div className="flex justify-between text-xs mb-1">
                          <span>Progress</span>
                          <span>{progress.toFixed(1)}%</span>
                        </div>
                        <div className="h-2 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden">
                          <div className={`h-full ${getProgressColor(progress)} rounded-full transition-all`} style={{ width: `${Math.min(progress, 100)}%` }} />
                        </div>
                      </div>
                      {saving.target_date && (
                        <p className="text-xs text-gray-500">Target date: {new Date(saving.target_date).toLocaleDateString()}</p>
                      )}
                      <div className="flex gap-2 mt-3 pt-3 border-t border-gray-100 dark:border-white/10" onClick={(e) => e.stopPropagation()}>
                        <button onClick={() => openDetailModal(saving)} className="flex-1 py-2 rounded-xl bg-gray-100 dark:bg-white/10 hover:bg-gray-200 text-sm font-medium">View</button>
                        {canEdit(saving) && <button onClick={() => openEditModal(saving)} className="flex-1 py-2 rounded-xl bg-gray-100 dark:bg-white/10 hover:bg-gray-200 text-sm font-medium">Edit</button>}
                        {saving.status === 'approved' && <button onClick={() => openContributionModal(saving)} className="flex-1 py-2 rounded-xl bg-emerald-100 text-emerald-600 hover:bg-emerald-200 text-sm font-medium">Add</button>}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Completed Goals Section */}
          {completedGoals.length > 0 && (
            <div className="space-y-4 mt-8">
              <div className="flex items-center gap-2">
                <Trophy size={18} className="text-emerald-500" />
                <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Completed Goals</h2>
                <span className="text-xs px-2 py-0.5 bg-gray-100 dark:bg-white/10 rounded-full">{completedGoals.length}</span>
              </div>
              
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {completedGoals.map(saving => (
                  <div key={saving.id} className="bg-gradient-to-r from-emerald-50 to-teal-50 dark:from-emerald-500/10 dark:to-teal-500/10 rounded-2xl p-5 hover:shadow-lg transition-all cursor-pointer border border-emerald-100 dark:border-emerald-500/20 group" onClick={() => openDetailModal(saving)}>
                    <div className="flex justify-between items-start mb-3">
                      <div>
                        <h3 className="font-semibold text-lg">{saving.name}</h3>
                        <div className="flex items-center gap-2 mt-1">
                          <span className="inline-flex items-center gap-1 text-xs px-2 py-0.5 bg-emerald-100 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-400 rounded-full"><Trophy size={10} /> Completed</span>
                        </div>
                      </div>
                      <span className="text-sm font-bold text-emerald-600">✓ Goal Achieved!</span>
                    </div>
                    <div className="flex justify-between text-sm mb-2">
                      <span className="text-gray-500">Target:</span>
                      <span className="font-medium">{saving.target_amount.toLocaleString()} ETB</span>
                    </div>
                    <div className="flex justify-between text-sm mb-2">
                      <span className="text-gray-500">Final Saved:</span>
                      <span className="font-medium text-emerald-600">{saving.current_amount.toLocaleString()} ETB</span>
                    </div>
                    {saving.target_date && (
                      <p className="text-xs text-gray-500 mt-2">Target date: {new Date(saving.target_date).toLocaleDateString()}</p>
                    )}
                    <div className="flex gap-2 mt-3 pt-3 border-t border-emerald-100 dark:border-emerald-500/20" onClick={(e) => e.stopPropagation()}>
                      <button onClick={() => openDetailModal(saving)} className="flex-1 py-2 rounded-xl bg-white dark:bg-white/10 hover:bg-gray-100 text-sm font-medium">View</button>
                      {canEdit(saving) && <button onClick={() => openEditModal(saving)} className="flex-1 py-2 rounded-xl bg-white dark:bg-white/10 hover:bg-gray-100 text-sm font-medium">Edit</button>}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Pending Goals Section */}
          {pendingGoals.length > 0 && (
            <div className="space-y-4 mt-8">
              <div className="flex items-center gap-2">
                <Clock size={18} className="text-amber-500" />
                <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Pending Approval</h2>
                <span className="text-xs px-2 py-0.5 bg-gray-100 dark:bg-white/10 rounded-full">{pendingGoals.length}</span>
              </div>
              
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {pendingGoals.map(saving => (
                  <div key={saving.id} className="bg-white dark:bg-white/5 rounded-2xl p-5 hover:shadow-lg transition-all cursor-pointer border border-gray-100 dark:border-white/5 group" onClick={() => openDetailModal(saving)}>
                    <div className="flex justify-between items-start mb-3">
                      <h3 className="font-semibold text-lg">{saving.name}</h3>
                      <span className="inline-flex items-center gap-1 text-xs px-2 py-1 bg-amber-100 dark:bg-amber-500/20 text-amber-700 dark:text-amber-400 rounded-full"><Clock size={12} /> Pending</span>
                    </div>
                    <div className="flex justify-between text-sm mb-2">
                      <span className="text-gray-500">Target:</span>
                      <span className="font-medium">{saving.target_amount.toLocaleString()} ETB</span>
                    </div>
                    <div className="flex gap-2 mt-3 pt-3 border-t border-gray-100 dark:border-white/10" onClick={(e) => e.stopPropagation()}>
                      <button onClick={() => openDetailModal(saving)} className="flex-1 py-2 rounded-xl bg-gray-100 dark:bg-white/10 hover:bg-gray-200 text-sm font-medium">View</button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}

      {/* Allocation Tab - Admin Only */}
      {activeTab === 'allocation' && isAdmin && (
        <div className="space-y-6">
          {/* Monthly Savings Card */}
          <div className="bg-gradient-to-r from-purple-500 to-pink-500 rounded-2xl p-6 text-white shadow-lg">
            <div className="flex justify-between items-center">
              <div>
                <p className="text-sm text-white/80">Available Monthly Savings</p>
                <p className="text-3xl font-bold mt-1">{monthlySavings.toLocaleString()} ETB</p>
                <p className="text-xs text-white/70 mt-2">Income - Expenses = Available for Savings</p>
              </div>
              <div className="w-16 h-16 bg-white/20 rounded-2xl flex items-center justify-center">
                <Wallet size={32} className="text-white" />
              </div>
            </div>
          </div>

          {/* Allocation Method Toggle */}
          <div className="bg-white dark:bg-white/5 rounded-2xl p-6 border border-gray-100 dark:border-white/10 shadow-sm">
            <div className="flex flex-wrap gap-6 mb-6">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="radio"
                  value="percentage"
                  checked={allocationMethod === 'percentage'}
                  onChange={(e) => {
                    setAllocationMethod(e.target.value);
                    if (e.target.value === 'percentage') {
                      const newTemp = {};
                      allocationData.forEach(item => {
                        newTemp[item.id] = tempManualValues[item.id] && monthlySavings > 0 
                          ? (tempManualValues[item.id] / monthlySavings) * 100 
                          : (tempPercentageValues[item.id] || 0);
                      });
                      setTempPercentageValues(newTemp);
                    } else {
                      const newTemp = {};
                      allocationData.forEach(item => {
                        newTemp[item.id] = tempPercentageValues[item.id] && monthlySavings > 0 
                          ? (tempPercentageValues[item.id] / 100) * monthlySavings 
                          : (tempManualValues[item.id] || 0);
                      });
                      setTempManualValues(newTemp);
                    }
                  }}
                  className="w-4 h-4 text-purple-500 focus:ring-purple-500"
                />
                <span className="text-gray-700 dark:text-gray-300">Percentage Allocation (%)</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="radio"
                  value="manual"
                  checked={allocationMethod === 'manual'}
                  onChange={(e) => {
                    setAllocationMethod(e.target.value);
                    if (e.target.value === 'manual') {
                      const newTemp = {};
                      allocationData.forEach(item => {
                        newTemp[item.id] = tempPercentageValues[item.id] && monthlySavings > 0 
                          ? (tempPercentageValues[item.id] / 100) * monthlySavings 
                          : (tempManualValues[item.id] || 0);
                      });
                      setTempManualValues(newTemp);
                    } else {
                      const newTemp = {};
                      allocationData.forEach(item => {
                        newTemp[item.id] = tempManualValues[item.id] && monthlySavings > 0 
                          ? (tempManualValues[item.id] / monthlySavings) * 100 
                          : (tempPercentageValues[item.id] || 0);
                      });
                      setTempPercentageValues(newTemp);
                    }
                  }}
                  className="w-4 h-4 text-purple-500 focus:ring-purple-500"
                />
                <span className="text-gray-700 dark:text-gray-300">Manual Entry (ETB)</span>
              </label>
            </div>

            {/* Goals Allocation List */}
            <div className="space-y-4 mb-6 max-h-96 overflow-y-auto pr-2">
              {allocationData.length === 0 ? (
                <div className="text-center py-8 text-gray-500">
                  <PiggyBank size={48} className="mx-auto mb-3 opacity-30" />
                  <p>No active savings goals available for allocation</p>
                  <p className="text-sm mt-1">Create a savings goal first</p>
                </div>
              ) : (
                allocationData.map((item) => {
                  const progress = calculateProgress(item.current_amount, item.target_amount);
                  const currentPercentage = tempPercentageValues[item.id] || 0;
                  const currentManual = tempManualValues[item.id] || 0;
                  const currentAllocatedAmount = allocationMethod === 'percentage' 
                    ? (currentPercentage / 100) * monthlySavings
                    : currentManual;
                  
                  return (
                    <div key={item.id} className="bg-gray-50 dark:bg-white/5 rounded-xl p-4 border border-gray-200 dark:border-white/10">
                      <div className="flex justify-between items-start mb-3">
                        <div>
                          <h4 className="font-semibold text-gray-900 dark:text-white">{item.name}</h4>
                          <p className="text-xs text-gray-500 mt-0.5">
                            Current: {item.current_amount.toLocaleString()} / {item.target_amount.toLocaleString()} ETB
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="text-sm font-medium text-purple-600 dark:text-purple-400">
                            {currentAllocatedAmount.toLocaleString()} ETB
                          </p>
                          <p className="text-xs text-gray-500">
                            {allocationMethod === 'percentage' ? `${currentPercentage.toFixed(1)}%` : `${currentManual.toLocaleString()} ETB`}
                          </p>
                        </div>
                      </div>

                      {/* Progress Bar */}
                      <div className="mb-3">
                        <div className="h-1.5 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden">
                          <div 
                            className={`h-full ${getProgressColor(progress)} rounded-full transition-all`} 
                            style={{ width: `${Math.min(progress, 100)}%` }} 
                          />
                        </div>
                        <p className="text-xs text-gray-500 mt-1">{progress.toFixed(1)}% complete</p>
                      </div>

                      {/* Allocation Input */}
                      <div className="relative">
                        <input
                          type="number"
                          step={allocationMethod === 'percentage' ? 1 : 100}
                          value={allocationMethod === 'percentage' 
                            ? (currentPercentage === 0 ? '' : currentPercentage)
                            : (currentManual === 0 ? '' : currentManual)
                          }
                          onChange={(e) => {
                            const value = e.target.value === '' ? 0 : parseFloat(e.target.value);
                            if (isNaN(value)) return;
                            
                            if (allocationMethod === 'percentage') {
                              const percentage = Math.min(Math.max(value, 0), 100);
                              setTempPercentageValues(prev => ({ ...prev, [item.id]: percentage }));
                            } else {
                              const allocated = Math.min(Math.max(value, 0), monthlySavings);
                              setTempManualValues(prev => ({ ...prev, [item.id]: allocated }));
                            }
                          }}
                          placeholder={allocationMethod === 'percentage' ? 'Enter percentage' : 'Enter amount'}
                          className="w-full px-4 py-2.5 rounded-lg border border-gray-300 dark:border-white/10 bg-white dark:bg-white/5 focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-all text-gray-900 dark:text-white"
                        />
                        <span className="absolute right-4 top-1/2 -translate-y-1/2 text-sm text-gray-400">
                          {allocationMethod === 'percentage' ? '%' : 'ETB'}
                        </span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Summary Cards */}
            {allocationData.length > 0 && (
              <div className="grid grid-cols-3 gap-4 mb-6">
                <div className="bg-blue-50 dark:bg-blue-500/10 rounded-xl p-4 text-center">
                  <p className="text-xs text-gray-500 mb-1">Total Allocated</p>
                  <p className="text-xl font-bold text-blue-600 dark:text-blue-400">
                    {totalAllocatedDisplay.toLocaleString()} ETB
                  </p>
                </div>
                <div className="bg-emerald-50 dark:bg-emerald-500/10 rounded-xl p-4 text-center">
                  <p className="text-xs text-gray-500 mb-1">Available</p>
                  <p className="text-xl font-bold text-emerald-600 dark:text-emerald-400">
                    {monthlySavings.toLocaleString()} ETB
                  </p>
                </div>
                <div className={`${remainingDisplay >= 0 ? 'bg-green-50 dark:bg-green-500/10' : 'bg-red-50 dark:bg-red-500/10'} rounded-xl p-4 text-center`}>
                  <p className="text-xs text-gray-500 mb-1">Remaining</p>
                  <p className={`text-xl font-bold ${remainingDisplay >= 0 ? 'text-green-600 dark:text-green-400' : 'text-red-600 dark:text-red-400'}`}>
                    {remainingDisplay.toLocaleString()} ETB
                  </p>
                </div>
              </div>
            )}

            {/* Warning for exceeding */}
            {allocationData.length > 0 && monthlySavings > 0 && totalAllocatedDisplay > monthlySavings && (
              <div className="bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-500/20 rounded-lg p-4 mb-6">
                <p className="text-sm text-red-700 dark:text-red-400 flex items-center gap-2">
                  <AlertCircle size={16} />
                  Total allocation exceeds available savings by {(totalAllocatedDisplay - monthlySavings).toFixed(2)} ETB
                </p>
              </div>
            )}

            {/* Save Preferences Option */}
            <div className="flex items-center gap-3 mb-6">
              <input
                type="checkbox"
                id="saveAllocationPrefs"
                checked={saveAllocationPrefs}
                onChange={(e) => setSaveAllocationPrefs(e.target.checked)}
                className="w-4 h-4 text-purple-500 rounded focus:ring-purple-500"
              />
              <label htmlFor="saveAllocationPrefs" className="text-sm text-gray-700 dark:text-gray-300 cursor-pointer">
                Save these allocation percentages for next month (auto-apply)
              </label>
            </div>

            {/* Action Buttons */}
            <div className="flex justify-end gap-3 pt-4 border-t border-gray-200 dark:border-white/10">
              <button
                onClick={() => {
                  const resetTemp = {};
                  allocationData.forEach(item => {
                    resetTemp[item.id] = 0;
                  });
                  setTempPercentageValues(resetTemp);
                  setTempManualValues(resetTemp);
                }}
                className="px-4 py-2 rounded-lg border border-gray-300 dark:border-white/10 hover:bg-gray-50 dark:hover:bg-white/5 transition-colors text-gray-700 dark:text-gray-300"
              >
                Reset All
              </button>
              <button
                onClick={applyAllocation}
                disabled={allocating || allocationData.length === 0 || monthlySavings === 0}
                className="px-6 py-2 rounded-lg bg-gradient-to-r from-purple-500 to-pink-500 hover:from-purple-600 hover:to-pink-600 text-white font-medium shadow-md hover:shadow-lg transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
              >
                {allocating ? <><RefreshCw size={16} className="animate-spin" />Applying...</> : 'Apply Allocation'}
              </button>
            </div>
          </div>

          {/* Allocation History */}
          {allocationHistory.length > 0 && (
            <div className="bg-white dark:bg-white/5 rounded-2xl p-6 border border-gray-100 dark:border-white/10 shadow-sm">
              <h3 className="font-semibold text-gray-900 dark:text-white mb-4">Recent Allocations</h3>
              <div className="space-y-3">
                {allocationHistory.slice(0, 5).map((history, idx) => (
                  <div key={idx} className="flex justify-between items-center p-3 bg-gray-50 dark:bg-white/5 rounded-lg">
                    <div>
                      <p className="font-medium text-gray-900 dark:text-white">{history.month}</p>
                      <p className="text-xs text-gray-500">{history.goals} goals allocated</p>
                    </div>
                    <div className="text-right">
                      <p className="font-semibold text-emerald-600">{history.total.toLocaleString()} ETB</p>
                      <p className="text-xs text-gray-500">{new Date(history.date).toLocaleDateString()}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Add Savings Modal */}
      {showAddModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4 overflow-y-auto">
          <div className="bg-white dark:bg-[#1a1a1a] rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto shadow-xl border border-gray-200 dark:border-white/10">
            <div className="sticky top-0 bg-gradient-to-r from-emerald-500 to-teal-600 px-6 py-4 rounded-t-2xl flex justify-between items-center">
              <h2 className="text-xl font-bold text-white">{canCreateSavingsDirect() || user?.is_admin ? 'Create Savings Goal' : 'Request Savings Goal'}</h2>
              <button onClick={() => setShowAddModal(false)} className="p-1.5 rounded-lg hover:bg-white/20 transition-colors"><X size={18} className="text-white" /></button>
            </div>
            <form onSubmit={handleAddSavings} className="p-6 space-y-4">
              <div><label className="block text-sm font-medium mb-1.5 text-gray-700 dark:text-gray-300">Goal Name *</label><input type="text" value={formData.name} onChange={(e) => setFormData({ ...formData, name: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-white/10 bg-white dark:bg-white/5 focus:ring-2 focus:ring-emerald-500" placeholder="e.g., New Car, Emergency Fund" required /></div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div><label className="block text-sm font-medium mb-1.5">Target Amount (ETB) *</label><input type="number" step="0.01" value={formData.target_amount} onChange={(e) => setFormData({ ...formData, target_amount: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-white/10 bg-white dark:bg-white/5 focus:ring-2 focus:ring-emerald-500" required /></div>
                <div><label className="block text-sm font-medium mb-1.5">Target Date <span className="text-gray-400">(Optional)</span></label><input type="date" min={new Date().toISOString().split('T')[0]} value={formData.target_date} onChange={(e) => setFormData({ ...formData, target_date: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-white/10 bg-white dark:bg-white/5 focus:ring-2 focus:ring-emerald-500" /></div>
              </div>
              <div><label className="block text-sm font-medium mb-1.5">Strategy / Notes</label><textarea value={formData.strategy} onChange={(e) => setFormData({ ...formData, strategy: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-white/10 bg-white dark:bg-white/5 focus:ring-2 focus:ring-emerald-500" rows="3" placeholder="How do you plan to achieve this goal?" /></div>
              <div className="flex justify-end gap-3 pt-4 border-t"><button type="button" onClick={() => setShowAddModal(false)} className="px-4 py-2 rounded-lg border border-gray-300 dark:border-white/10 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors">Cancel</button><button type="submit" className="px-4 py-2 rounded-lg bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700 text-white flex items-center gap-2"><Check size={16} />{canCreateSavingsDirect() || user?.is_admin ? 'Create Goal' : 'Submit Request'}</button></div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Savings Modal */}
      {showEditModal && selectedSavings && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4 overflow-y-auto">
          <div className="bg-white dark:bg-[#1a1a1a] rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto shadow-xl border border-gray-200 dark:border-white/10">
            <div className="sticky top-0 bg-gradient-to-r from-amber-500 to-orange-500 px-6 py-4 rounded-t-2xl flex justify-between items-center">
              <h2 className="text-xl font-bold text-white">Edit Savings Goal</h2>
              <button onClick={() => setShowEditModal(false)} className="p-1.5 rounded-lg hover:bg-white/20 transition-colors"><X size={18} className="text-white" /></button>
            </div>
            <form onSubmit={handleEditSavings} className="p-6 space-y-4">
              <div><label className="block text-sm font-medium mb-1.5">Goal Name *</label><input type="text" value={formData.name} onChange={(e) => setFormData({ ...formData, name: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-white/10 bg-white dark:bg-white/5 focus:ring-2 focus:ring-emerald-500" required /></div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4"><div><label className="block text-sm font-medium mb-1.5">Target Amount (ETB) *</label><input type="number" step="0.01" value={formData.target_amount} onChange={(e) => setFormData({ ...formData, target_amount: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-white/10 bg-white dark:bg-white/5 focus:ring-2 focus:ring-emerald-500" required /></div><div><label className="block text-sm font-medium mb-1.5">Target Date <span className="text-gray-400">(Optional)</span></label><input type="date" min={new Date().toISOString().split('T')[0]} value={formData.target_date} onChange={(e) => setFormData({ ...formData, target_date: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-white/10 bg-white dark:bg-white/5 focus:ring-2 focus:ring-emerald-500" /></div></div>
              <div><label className="block text-sm font-medium mb-1.5">Strategy / Notes</label><textarea value={formData.strategy} onChange={(e) => setFormData({ ...formData, strategy: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-white/10 bg-white dark:bg-white/5 focus:ring-2 focus:ring-emerald-500" rows="3" /></div>
              <div className="flex justify-end gap-3 pt-4 border-t"><button type="button" onClick={() => setShowEditModal(false)} className="px-4 py-2 rounded-lg border border-gray-300 dark:border-white/10 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors">Cancel</button><button type="submit" className="px-4 py-2 rounded-lg bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700 text-white flex items-center gap-2"><Check size={16} />Save Changes</button></div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Modal */}
      {showDeleteModal && selectedSavings && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-[#1a1a1a] rounded-2xl max-w-md w-full shadow-xl border border-gray-200 dark:border-white/10">
            <div className="p-6 text-center">
              <div className="mx-auto w-12 h-12 rounded-full bg-red-100 dark:bg-red-500/20 flex items-center justify-center mb-4"><AlertCircle size={24} className="text-red-500" /></div>
              <h2 className="text-xl font-semibold mb-2">Delete Savings Goal</h2>
              <p className="text-gray-500 mb-6">Are you sure you want to delete <strong className="text-red-500">{selectedSavings.name}</strong>? This action cannot be undone.</p>
              <div className="flex gap-3"><button onClick={() => setShowDeleteModal(false)} className="flex-1 px-4 py-2 rounded-lg border border-gray-300 dark:border-white/10 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors">Cancel</button><button onClick={handleDeleteSavings} className="flex-1 px-4 py-2 rounded-lg bg-red-500 hover:bg-red-600 text-white">Delete</button></div>
            </div>
          </div>
        </div>
      )}

      {/* Detail Modal */}
      {showDetailModal && selectedSavings && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4 overflow-y-auto">
          <div className="bg-white dark:bg-[#1a1a1a] rounded-2xl max-w-lg w-full shadow-xl border border-gray-200 dark:border-white/10">
            <div className="px-6 py-4 border-b border-gray-200 dark:border-white/10 flex justify-between items-center">
              <div className="flex items-center gap-3"><h2 className="text-xl font-semibold">Savings Goal Details</h2>{getStatusBadge(selectedSavings)}</div>
              <button onClick={() => setShowDetailModal(false)} className="p-1.5 rounded-lg hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors"><X size={18} className="text-gray-500 dark:text-gray-400" /></button>
            </div>
            <div className="p-6 space-y-4">
              <div className="text-center pb-3 border-b border-gray-100 dark:border-white/5">
                <p className="text-2xl font-bold text-emerald-600 dark:text-emerald-400">{selectedSavings.name}</p>
                <p className="text-sm text-gray-500 mt-1">{selectedSavings.current_amount.toLocaleString()} / {selectedSavings.target_amount.toLocaleString()} ETB</p>
              </div>
              <div className="h-2 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden">
                <div className={`h-full ${getProgressColor(calculateProgress(selectedSavings.current_amount, selectedSavings.target_amount))} rounded-full transition-all`} style={{ width: `${Math.min(calculateProgress(selectedSavings.current_amount, selectedSavings.target_amount), 100)}%` }} />
              </div>
              <div className="grid grid-cols-2 gap-4"><div><p className="text-xs text-gray-500">Target Date</p><p className="font-medium mt-1">{selectedSavings.target_date ? new Date(selectedSavings.target_date).toLocaleDateString() : 'No target date'}</p></div><div><p className="text-xs text-gray-500">Progress</p><p className="font-medium mt-1">{calculateProgress(selectedSavings.current_amount, selectedSavings.target_amount).toFixed(1)}%</p></div></div>
              
              {selectedSavings.status === 'rejected' && selectedSavings.rejection_reason && (
                <div className="border-t border-red-200 dark:border-red-500/20 pt-4">
                  <p className="text-xs text-red-500 font-medium mb-2">Rejection Reason</p>
                  <div className="bg-red-50 dark:bg-red-500/10 p-3 rounded-lg">
                    <p className="text-sm text-red-700 dark:text-red-400">{selectedSavings.rejection_reason}</p>
                  </div>
                </div>
              )}
              
              <div className="border-t pt-4"><p className="text-xs text-gray-500 mb-2">Created by</p><div className="flex items-center gap-3"><div className="w-8 h-8 rounded-full bg-emerald-100 dark:bg-emerald-500/20 flex items-center justify-center text-emerald-600 dark:text-emerald-400 font-semibold">{getAddedByDisplay(selectedSavings).text.charAt(0)}</div><div><p className="font-medium">{getAddedByDisplay(selectedSavings).text}</p>{getAddedByDisplay(selectedSavings).showEmail && <p className="text-xs text-gray-500">{getAddedByDisplay(selectedSavings).email}</p>}</div></div></div>
              {selectedSavings.strategy && (<div className="border-t pt-4"><p className="text-xs text-gray-500 mb-1">Strategy</p><p className="text-sm">{selectedSavings.strategy}</p></div>)}
            </div>
            <div className="px-6 py-4 border-t border-gray-200 dark:border-white/10 flex justify-end gap-3 bg-gray-50 dark:bg-white/5 rounded-b-2xl">
              {canApprove(selectedSavings) && (<><button onClick={() => openApprovalModal(selectedSavings, 'reject')} className="px-4 py-2 rounded-lg border border-red-400 text-red-500 hover:bg-red-50">Reject</button><button onClick={() => openApprovalModal(selectedSavings, 'approve')} className="px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-600 text-white">Approve</button></>)}
              <button onClick={() => setShowDetailModal(false)} className="px-4 py-2 rounded-lg bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700 text-white">Close</button>
            </div>
          </div>
        </div>
      )}

      {/* Contribution Modal */}
      {showContributionModal && selectedSavings && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-[#1a1a1a] rounded-2xl max-w-md w-full shadow-xl border border-gray-200 dark:border-white/10">
            <div className="px-6 py-4 border-b border-gray-200 dark:border-white/10 flex justify-between items-center">
              <h2 className="text-xl font-semibold">Add Contribution</h2>
              <button onClick={() => setShowContributionModal(false)} className="p-1.5 rounded-lg hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors"><X size={18} className="text-gray-500 dark:text-gray-400" /></button>
            </div>
            <div className="p-6 space-y-4">
              <div className="text-center"><p className="text-sm text-gray-500">Adding to</p><p className="text-lg font-semibold">{selectedSavings.name}</p><p className="text-xs text-gray-400 mt-1">Current: {selectedSavings.current_amount.toLocaleString()} / {selectedSavings.target_amount.toLocaleString()} ETB</p></div>
              <div><label className="block text-sm font-medium mb-2">Amount (ETB)</label><input type="number" step="0.01" value={contributionAmount} onChange={(e) => setContributionAmount(e.target.value)} className="w-full px-4 py-2 rounded-lg border border-gray-300 dark:border-white/10 bg-white dark:bg-white/5 focus:ring-2 focus:ring-emerald-500" placeholder="0.00" autoFocus /></div>
            </div>
            <div className="px-6 py-4 border-t border-gray-200 dark:border-white/10 flex justify-end gap-3 bg-gray-50 dark:bg-white/5 rounded-b-2xl">
              <button onClick={() => setShowContributionModal(false)} className="px-4 py-2 rounded-lg border border-gray-300 dark:border-white/10 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors">Cancel</button>
              <button onClick={handleAddContribution} className="px-4 py-2 rounded-lg bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700 text-white flex items-center gap-2"><Check size={16} />Add</button>
            </div>
          </div>
        </div>
      )}

      {/* Approval Modal */}
      {showApprovalModal && selectedSavings && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-[#1a1a1a] rounded-2xl max-w-md w-full shadow-xl border border-gray-200 dark:border-white/10">
            <div className="p-6 text-center">
              <div className="mx-auto w-12 h-12 rounded-full bg-emerald-100 dark:bg-emerald-500/20 flex items-center justify-center mb-4"><CheckCircle size={24} className="text-emerald-500" /></div>
              <h2 className="text-xl font-semibold mb-2">Approve Savings Goal</h2>
              <p className="text-gray-500 mb-4">Are you sure you want to approve this savings goal?</p>
              <div className="bg-gray-50 dark:bg-white/5 rounded-lg p-3 mb-5"><p className="text-lg font-bold text-emerald-600">{selectedSavings.name}</p><p className="text-sm text-gray-500">Target: {selectedSavings.target_amount.toLocaleString()} ETB</p></div>
              <div className="flex gap-3"><button onClick={() => setShowApprovalModal(false)} className="flex-1 px-4 py-2 rounded-lg border border-gray-300 dark:border-white/10 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors">Cancel</button><button onClick={handleApproveSavings} className="flex-1 px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-600 text-white">Approve</button></div>
            </div>
          </div>
        </div>
      )}

      {/* Reject Modal */}
      {showRejectModal && selectedSavings && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-[#1a1a1a] rounded-2xl max-w-md w-full shadow-xl border border-gray-200 dark:border-white/10">
            <div className="p-6">
              <div className="text-center mb-4"><div className="mx-auto w-12 h-12 rounded-full bg-red-100 dark:bg-red-500/20 flex items-center justify-center mb-4"><XCircle size={24} className="text-red-500" /></div><h2 className="text-xl font-semibold mb-2">Reject Savings Goal</h2><p className="text-gray-500">Please provide a reason:</p></div>
              <textarea value={rejectReason} onChange={(e) => setRejectReason(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-white/10 bg-white dark:bg-white/5 focus:ring-2 focus:ring-emerald-500" rows="3" placeholder="Enter reason for rejection..." autoFocus />
              <div className="flex gap-3 mt-5"><button onClick={() => setShowRejectModal(false)} className="flex-1 px-4 py-2 rounded-lg border border-gray-300 dark:border-white/10 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors">Cancel</button><button onClick={handleRejectSavings} className="flex-1 px-4 py-2 rounded-lg bg-red-500 hover:bg-red-600 text-white">Reject</button></div>
            </div>
          </div>
        </div>
      )}

      {/* Bulk Delete Modal */}
      {showBulkDeleteModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-[#1a1a1a] rounded-2xl max-w-md w-full shadow-xl border border-gray-200 dark:border-white/10">
            <div className="p-6 text-center">
              <div className="mx-auto w-12 h-12 rounded-full bg-red-100 dark:bg-red-500/20 flex items-center justify-center mb-4"><AlertCircle size={24} className="text-red-500" /></div>
              <h2 className="text-xl font-semibold mb-2">Delete Multiple Goals</h2>
              <p className="text-gray-500 mb-6">Are you sure you want to delete <strong className="text-red-500">{selectedItems.length}</strong> selected savings goals? This action cannot be undone.</p>
              <div className="flex gap-3"><button onClick={() => setShowBulkDeleteModal(false)} className="flex-1 px-4 py-2 rounded-lg border border-gray-300 dark:border-white/10 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors">Cancel</button><button onClick={confirmBulkDelete} className="flex-1 px-4 py-2 rounded-lg bg-red-500 hover:bg-red-600 text-white">Delete All</button></div>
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
              <h2 className="text-xl font-semibold mb-2">{bulkAction === 'activate' ? 'Activate Goals' : 'Deactivate Goals'}</h2>
              <p className="text-gray-500 mb-6">Are you sure you want to {bulkAction} <strong>{selectedItems.length}</strong> selected savings goals?</p>
              <div className="flex gap-3"><button onClick={() => setShowBulkStatusModal(false)} className="flex-1 px-4 py-2 rounded-lg border border-gray-300 dark:border-white/10 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors">Cancel</button><button onClick={handleBulkStatusChange} className={`flex-1 px-4 py-2 rounded-lg text-white transition-colors ${bulkAction === 'activate' ? 'bg-emerald-500 hover:bg-emerald-600' : 'bg-amber-500 hover:bg-amber-600'}`}>{bulkAction === 'activate' ? 'Activate' : 'Deactivate'}</button></div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Savings;