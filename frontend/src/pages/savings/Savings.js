import React, { useState, useEffect, useRef } from 'react';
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
  AlertTriangle,
  Target,
  Wallet,
  Percent,
  Trophy,
  BarChart3,
  LayoutDashboard,
  Save,
  AlertOctagon
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import usePermission from '../../hooks/usePermission';
import axios from 'axios';
import toast from 'react-hot-toast';

const API_URL = 'http://localhost:5000/api';

const Savings = () => {
  const { user, token, loading: authLoading } = useAuth();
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

  const [permissionsLoaded, setPermissionsLoaded] = useState(false);
  
  useEffect(() => {
    const timer = setTimeout(() => {
      setPermissionsLoaded(true);
    }, 500);
    return () => clearTimeout(timer);
  }, []);

  const canAccessPage = (canViewOwnSavings() || canViewAllSavings() || user?.is_admin) && permissionsLoaded;
  const canCreate = (canCreateSavingsDirect() || canCreateSavingsRequest() || user?.is_admin) && permissionsLoaded;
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
    active_count: 0,
    paused_count: 0
  });

  // Modal states
  const [showAddModal, setShowAddModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [showApprovalModal, setShowApprovalModal] = useState(false);
  const [showRejectModal, setShowRejectModal] = useState(false);
  const [showContributionModal, setShowContributionModal] = useState(false);
  const [showAllocationModal, setShowAllocationModal] = useState(false);
  const [showResetConfirmModal, setShowResetConfirmModal] = useState(false);
  const [selectedSavings, setSelectedSavings] = useState(null);
  const [rejectReason, setRejectReason] = useState('');
  const [contributionAmount, setContributionAmount] = useState('');

  // Allocation state (only for admins)
  const [allocationMethod, setAllocationMethod] = useState('percentage');
  const [allocationData, setAllocationData] = useState([]);
  const [monthlySavings, setMonthlySavings] = useState(0);
  const [allocating, setAllocating] = useState(false);
  const [tempPercentageValues, setTempPercentageValues] = useState({});
  const [tempManualValues, setTempManualValues] = useState({});
  const [autoSaveSettings, setAutoSaveSettings] = useState({});

  // Bulk selection
  const [selectedItems, setSelectedItems] = useState([]);
  const [selectAll, setSelectAll] = useState(false);

  // Modal ref for clicking outside
  const modalRef = useRef(null);

  // Calculate progress
  const calculateProgress = (current, target) => {
    return target > 0 ? (current / target) * 100 : 0;
  };

  const getProgressColor = (percentage) => {
    if (percentage >= 100) return 'bg-primary-500';
    if (percentage >= 75) return 'bg-primary-500';
    if (percentage >= 50) return 'bg-primary-500/80';
    if (percentage >= 25) return 'bg-primary-500/60';
    return 'bg-primary-500/40';
  };

  // Load saved auto-save settings from localStorage (only for admins)
  const loadAutoSaveSettings = () => {
    if (!isAdmin) return {};
    const saved = localStorage.getItem('savings_auto_save_settings');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        return {};
      }
    }
    return {};
  };

  // Save auto-save settings to localStorage (only for admins)
  const saveAutoSaveSettingsToLocal = (settings) => {
    if (!isAdmin) return;
    localStorage.setItem('savings_auto_save_settings', JSON.stringify(settings));
  };

  // Save percentage for a specific goal if auto-save is enabled (only for admins)
  const savePercentageForGoal = (goalId, percentage) => {
    if (!isAdmin) return;
    if (autoSaveSettings[goalId]) {
      const savedPercentages = localStorage.getItem('savings_saved_percentages');
      let savedData = {};
      if (savedPercentages) {
        try {
          savedData = JSON.parse(savedPercentages);
        } catch (e) {}
      }
      savedData[goalId] = (percentage === null || percentage === undefined) ? 0 : percentage;
      localStorage.setItem('savings_saved_percentages', JSON.stringify(savedData));
    }
  };

  // Calculate monthly savings directly from income and expenses
  const loadMonthlySavings = async () => {
    try {
      // Fetch incomes and expenses in parallel
      const [incomesRes, expensesRes] = await Promise.all([
        axios.get(`${API_URL}/incomes`, {
          headers: { Authorization: `Bearer ${token}` }
        }),
        axios.get(`${API_URL}/expenses`, {
          headers: { Authorization: `Bearer ${token}` }
        })
      ]);
      
      const currentDate = new Date();
      const currentYear = currentDate.getFullYear();
      const currentMonth = currentDate.getMonth();
      
      // Calculate total income for current month
      const monthlyIncome = incomesRes.data.incomes
        .filter(income => {
          const incomeDate = new Date(income.date);
          return income.status === 'approved' && 
                 income.active && 
                 incomeDate.getMonth() === currentMonth && 
                 incomeDate.getFullYear() === currentYear;
        })
        .reduce((sum, income) => sum + income.amount, 0);
      
      // Calculate total expenses for current month
      const monthlyExpenses = expensesRes.data.expenses
        .filter(expense => {
          const expenseDate = new Date(expense.date);
          return expense.status === 'approved' && 
                 expense.active && 
                 expenseDate.getMonth() === currentMonth && 
                 expenseDate.getFullYear() === currentYear;
        })
        .reduce((sum, expense) => sum + expense.amount, 0);
      
      const calculatedMonthlySavings = Math.max(0, monthlyIncome - monthlyExpenses);
      
      setMonthlySavings(calculatedMonthlySavings);
      
      // Update stats with the calculated value
      setStats(prev => ({
        ...prev,
        monthly_savings: calculatedMonthlySavings
      }));
      
      // Only process allocation data for admins
      if (isAdmin) {
        try {
          const response = await axios.get(`${API_URL}/savings/available`, {
            headers: { Authorization: `Bearer ${token}` }
          });
          
          const allGoals = response.data.goals || [];
          const activeGoalsOnly = allGoals.filter(goal => {
            return goal.current_amount < goal.target_amount;
          });
          
          const savedAutoSettings = loadAutoSaveSettings();
          
          const savedPercentages = localStorage.getItem('savings_saved_percentages');
          let savedPercentagesData = {};
          if (savedPercentages) {
            try {
              savedPercentagesData = JSON.parse(savedPercentages);
            } catch (e) {}
          }
          
          const initialData = activeGoalsOnly.map(goal => {
            const hasAutoSave = savedAutoSettings[goal.id] === true;
            let savedPercentage = savedPercentagesData[goal.id] || 0;
            
            let percentage = 0;
            if (hasAutoSave && savedPercentage > 0) {
              percentage = savedPercentage;
            } else {
              percentage = goal.percentage || 0;
            }
            
            return {
              id: goal.id,
              name: goal.name,
              target_amount: goal.target_amount,
              current_amount: goal.current_amount || 0,
              allocated: goal.allocated || 0,
              percentage: percentage,
              auto_save: hasAutoSave
            };
          });
          
          setAllocationData(initialData);
          
          const initialTemp = {};
          const initialManualTemp = {};
          initialData.forEach(goal => {
            initialTemp[goal.id] = goal.percentage;
            initialManualTemp[goal.id] = (goal.percentage / 100) * calculatedMonthlySavings;
          });
          setTempPercentageValues(initialTemp);
          setTempManualValues(initialManualTemp);
          setAutoSaveSettings(savedAutoSettings);
          
        } catch (error) {
          console.error('Error loading allocation data:', error);
        }
      }
      
    } catch (error) {
      console.error('Error calculating monthly savings:', error);
      setMonthlySavings(0);
    }
  };

  // Toggle auto-save for a goal (only for admins)
  const toggleAutoSave = (goalId) => {
    if (!isAdmin) return;
    const newSettings = { ...autoSaveSettings, [goalId]: !autoSaveSettings[goalId] };
    setAutoSaveSettings(newSettings);
    saveAutoSaveSettingsToLocal(newSettings);
    
    if (!autoSaveSettings[goalId]) {
      const currentPercentage = tempPercentageValues[goalId] || 0;
      savePercentageForGoal(goalId, currentPercentage);
      toast.success(`Auto-save enabled for this goal. ${currentPercentage}% will be remembered.`);
    } else {
      toast.success('Auto-save disabled for this goal');
    }
  };

  // Fetch data
  useEffect(() => {
    if (canAccessPage && permissionsLoaded) {
      fetchSavings();
      loadMonthlySavings();
    }
  }, [canAccessPage, permissionsLoaded]);

  // Recalculate stats when monthlySavings or savings changes
  useEffect(() => {
    if (savings.length > 0) {
      calculateStats(savings);
    }
  }, [savings, monthlySavings]);

  // Handle click outside modal
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (modalRef.current && !modalRef.current.contains(event.target)) {
        closeAllModals();
      }
    };
    
    if (showAllocationModal || showAddModal || showEditModal || showDeleteModal || showDetailModal || showApprovalModal || showRejectModal || showContributionModal || showResetConfirmModal) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [showAllocationModal, showAddModal, showEditModal, showDeleteModal, showDetailModal, showApprovalModal, showRejectModal, showContributionModal, showResetConfirmModal]);

  const closeAllModals = () => {
    setShowAllocationModal(false);
    setShowAddModal(false);
    setShowEditModal(false);
    setShowDeleteModal(false);
    setShowDetailModal(false);
    setShowApprovalModal(false);
    setShowRejectModal(false);
    setShowContributionModal(false);
    setShowResetConfirmModal(false);
  };

  const fetchSavings = async () => {
    try {
      setLoading(true);
      const response = await axios.get(`${API_URL}/savings`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setSavings(response.data.savings || []);
      calculateStats(response.data.savings || []);
    } catch (error) {
      console.error('Error fetching savings:', error);
      toast.error('Failed to load savings goals');
    } finally {
      setLoading(false);
    }
  };

  const calculateStats = (data) => {
    const approved = data.filter(s => s.status === 'approved');
    const completed = approved.filter(s => s.current_amount >= s.target_amount);
    const active = approved.filter(s => s.current_amount < s.target_amount && s.active);
    const paused = approved.filter(s => s.current_amount < s.target_amount && !s.active);
    const totalSaved = approved.reduce((sum, s) => sum + (s.current_amount || 0), 0);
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
      active_count: active.length,
      paused_count: paused.length
    });
  };

  const getStatusBadge = (saving) => {
    if (!saving) return null;
    if (saving.status === 'pending') {
      return <span className="inline-flex items-center gap-1.5 text-xs px-2.5 py-1 bg-yellow-100 dark:bg-yellow-500/20 text-yellow-700 dark:text-yellow-400 rounded-full font-medium"><Clock size={12} /> Pending</span>;
    }
    if (saving.status === 'rejected') {
      return <span className="inline-flex items-center gap-1.5 text-xs px-2.5 py-1 bg-red-100 dark:bg-red-500/20 text-red-700 dark:text-red-400 rounded-full font-medium"><XCircle size={12} /> Rejected</span>;
    }
    if (saving.status === 'approved') {
      if (saving.current_amount >= saving.target_amount) {
        return <span className="inline-flex items-center gap-1.5 text-xs px-2.5 py-1 bg-green-100 dark:bg-green-500/20 text-green-700 dark:text-green-400 rounded-full font-medium"><Trophy size={12} /> Completed</span>;
      }
      if (saving.active) {
        return <span className="inline-flex items-center gap-1.5 text-xs px-2.5 py-1 bg-blue-100 dark:bg-blue-500/20 text-blue-700 dark:text-blue-400 rounded-full font-medium"><CheckCircle size={12} /> Active</span>;
      } else {
        return <span className="inline-flex items-center gap-1.5 text-xs px-2.5 py-1 bg-gray-100 dark:bg-gray-500/20 text-gray-600 dark:text-gray-400 rounded-full font-medium"><Pause size={12} /> Paused</span>;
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
      loadMonthlySavings();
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
      loadMonthlySavings();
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
      toast.success(saving.active ? 'Savings goal paused' : 'Savings goal activated');
      fetchSavings();
      loadMonthlySavings();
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

  const resetAllAllocations = () => {
    if (!isAdmin) return;
    const resetTemp = {};
    allocationData.forEach(item => {
      resetTemp[item.id] = null;
    });
    setTempPercentageValues(resetTemp);
    setTempManualValues(resetTemp);
    setShowResetConfirmModal(false);
    toast.success('All allocations cleared');
  };

  const applyAllocation = async () => {
    if (!isAdmin) return;
    
    if (allocationData.length === 0) {
      toast.error('No active savings goals to allocate');
      return;
    }

    if (monthlySavings === 0) {
      toast.error('No savings available to allocate this month');
      return;
    }

    const allocations = allocationData.map(item => {
      let amount, percentage;
      if (allocationMethod === 'percentage') {
        const rawPercentage = tempPercentageValues[item.id];
        percentage = (rawPercentage === null || rawPercentage === undefined) ? 0 : rawPercentage;
        amount = (percentage / 100) * monthlySavings;
      } else {
        const rawAmount = tempManualValues[item.id];
        amount = (rawAmount === null || rawAmount === undefined) ? 0 : rawAmount;
        percentage = monthlySavings > 0 ? (amount / monthlySavings) * 100 : 0;
      }
      return {
        goal_id: item.id,
        percentage: percentage,
        amount: amount
      };
    });

    let totalAllocated = allocations.reduce((sum, item) => sum + item.amount, 0);
    
    if (totalAllocated > monthlySavings + 0.01) {
      toast.error(`Total allocation exceeds available savings by ${(totalAllocated - monthlySavings).toFixed(2)} ETB`);
      return;
    }

    setAllocating(true);
    try {
      await axios.post(`${API_URL}/savings/allocate`, {
        allocations,
        method: allocationMethod
      }, {
        headers: { Authorization: `Bearer ${token}` }
      });

      for (const item of allocationData) {
        if (autoSaveSettings[item.id]) {
          let percentage;
          if (allocationMethod === 'percentage') {
            const rawPercentage = tempPercentageValues[item.id];
            percentage = (rawPercentage === null || rawPercentage === undefined) ? 0 : rawPercentage;
          } else {
            const rawAmount = tempManualValues[item.id];
            const amount = (rawAmount === null || rawAmount === undefined) ? 0 : rawAmount;
            percentage = monthlySavings > 0 ? (amount / monthlySavings) * 100 : 0;
          }
          savePercentageForGoal(item.id, percentage);
        }
      }

      toast.success(`Successfully allocated ${totalAllocated.toLocaleString()} ETB to savings goals`);
      setShowAllocationModal(false);
      fetchSavings();
      loadMonthlySavings();
      
    } catch (error) {
      console.error('Allocation error:', error);
      toast.error(error.response?.data?.error || 'Failed to allocate savings');
    } finally {
      setAllocating(false);
    }
  };

  const [formData, setFormData] = useState({
    name: '',
    target_amount: '',
    target_date: '',
    strategy: ''
  });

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
    const isAdminUser = user?.is_admin;
    const isOwner = saving.user_id === user?.id;
    if (isOwner) return { text: 'You', showEmail: false, label: 'Created by' };
    if (isAdminUser) return { text: saving.user?.full_name || 'Unknown', email: saving.user?.email, showEmail: true, label: 'Created by' };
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

  const filteredSavings = getFilteredSavings();
  const activeFilterCount = [statusFilter !== 'all', periodFilter !== 'all'].filter(Boolean).length;

  const activeGoals = savings.filter(s => s.status === 'approved' && s.current_amount < s.target_amount && s.active);
  const pausedGoals = savings.filter(s => s.status === 'approved' && s.current_amount < s.target_amount && !s.active);
  const completedGoals = savings.filter(s => s.status === 'approved' && s.current_amount >= s.target_amount);
  const pendingGoals = savings.filter(s => s.status === 'pending');

  const totalAllocatedDisplay = allocationMethod === 'percentage'
    ? allocationData.reduce((sum, item) => {
        const percentage = tempPercentageValues[item.id];
        const validPercentage = (percentage === null || percentage === undefined) ? 0 : percentage;
        return sum + (validPercentage / 100) * monthlySavings;
      }, 0)
    : allocationData.reduce((sum, item) => {
        const amount = tempManualValues[item.id];
        const validAmount = (amount === null || amount === undefined) ? 0 : amount;
        return sum + validAmount;
      }, 0);

  const remainingDisplay = monthlySavings - totalAllocatedDisplay;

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
  if (authLoading || !permissionsLoaded || loading) {
    return (
      <div className="flex justify-center items-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-500"></div>
      </div>
    );
  }

  // Access denied state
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
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Savings Goals</h1>
          <p className="text-gray-500 dark:text-gray-400 text-sm mt-1">Track and manage your savings goals</p>
        </div>
        <div className="flex gap-3">
          {isAdmin && monthlySavings > 0 && allocationData.length > 0 && (
            <button 
              onClick={() => setShowAllocationModal(true)} 
              className="px-4 py-2 rounded-xl bg-primary-500 hover:bg-primary-600 text-white font-medium transition-all flex items-center gap-2 shadow-sm"
            >
              <Wallet size={18} />
              Allocate Savings
            </button>
          )}
          {canCreate && (
            <button onClick={() => setShowAddModal(true)} className="px-4 py-2 rounded-xl bg-primary-500 hover:bg-primary-600 text-white font-medium transition-all flex items-center gap-2 shadow-sm">
              <Plus size={18} />
              {canCreateSavingsDirect() || user?.is_admin ? 'Create Goal' : 'Request Goal'}
            </button>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="border-b border-gray-200 dark:border-white/10">
        <div className="flex gap-6 overflow-x-auto pb-0.5">
          <button onClick={() => setActiveTab('dashboard')} className={`pb-3 px-1 text-sm font-medium transition-all relative whitespace-nowrap ${activeTab === 'dashboard' ? 'text-primary-600 border-b-2 border-primary-600' : 'text-gray-500 hover:text-gray-700 dark:hover:text-gray-300'}`}>
            <div className="flex items-center gap-2"><LayoutDashboard size={16} />Dashboard</div>
          </button>
          <button onClick={() => setActiveTab('goals')} className={`pb-3 px-1 text-sm font-medium transition-all relative whitespace-nowrap ${activeTab === 'goals' ? 'text-primary-600 border-b-2 border-primary-600' : 'text-gray-500 hover:text-gray-700 dark:hover:text-gray-300'}`}>
            <div className="flex items-center gap-2"><Target size={16} />Goals</div>
          </button>
        </div>
      </div>

      {/* Dashboard Tab */}
      {activeTab === 'dashboard' && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white dark:bg-white/5 rounded-xl p-5 border border-gray-200 dark:border-white/10 shadow-sm hover:shadow-md transition-all">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-gray-500 text-sm">Total Saved</p>
                  <p className="text-2xl font-bold text-gray-900 dark:text-white">{stats.total_saved.toLocaleString()} ETB</p>
                </div>
                <div className="w-10 h-10 bg-primary-100 dark:bg-primary-500/20 rounded-xl flex items-center justify-center">
                  <PiggyBank size={20} className="text-primary-600" />
                </div>
              </div>
            </div>

            <div className="bg-white dark:bg-white/5 rounded-xl p-5 border border-gray-200 dark:border-white/10 shadow-sm hover:shadow-md transition-all">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-gray-500 text-sm">Monthly Savings</p>
                  <p className="text-2xl font-bold text-gray-900 dark:text-white">{stats.monthly_savings.toLocaleString()} ETB</p>
                </div>
                <div className="w-10 h-10 bg-primary-100 dark:bg-primary-500/20 rounded-xl flex items-center justify-center">
                  <TrendingUp size={20} className="text-primary-600" />
                </div>
              </div>
            </div>

            <div className="bg-white dark:bg-white/5 rounded-xl p-5 border border-gray-200 dark:border-white/10 shadow-sm hover:shadow-md transition-all">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-gray-500 text-sm">Total Targets</p>
                  <p className="text-2xl font-bold text-gray-900 dark:text-white">{stats.total_targets.toLocaleString()} ETB</p>
                </div>
                <div className="w-10 h-10 bg-primary-100 dark:bg-primary-500/20 rounded-xl flex items-center justify-center">
                  <Target size={20} className="text-primary-600" />
                </div>
              </div>
            </div>

            <div className="bg-white dark:bg-white/5 rounded-xl p-5 border border-gray-200 dark:border-white/10 shadow-sm hover:shadow-md transition-all">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-gray-500 text-sm">Overall Progress</p>
                  <p className="text-2xl font-bold text-gray-900 dark:text-white">{stats.overall_progress.toFixed(1)}%</p>
                </div>
                <div className="w-10 h-10 bg-primary-100 dark:bg-primary-500/20 rounded-xl flex items-center justify-center">
                  <Percent size={20} className="text-primary-600" />
                </div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="bg-white dark:bg-white/5 rounded-xl p-4 border border-gray-200 dark:border-white/10">
              <p className="text-gray-500 text-xs">Active Goals</p>
              <p className="text-xl font-bold text-primary-600">{stats.active_count}</p>
            </div>
            <div className="bg-white dark:bg-white/5 rounded-xl p-4 border border-gray-200 dark:border-white/10">
              <p className="text-gray-500 text-xs">Paused Goals</p>
              <p className="text-xl font-bold text-gray-500">{stats.paused_count}</p>
            </div>
            <div className="bg-white dark:bg-white/5 rounded-xl p-4 border border-gray-200 dark:border-white/10">
              <p className="text-gray-500 text-xs">Completed</p>
              <p className="text-xl font-bold text-green-600">{stats.completed_count}</p>
            </div>
            {canViewPendingApprovals() && (
              <div className="bg-white dark:bg-white/5 rounded-xl p-4 border border-gray-200 dark:border-white/10">
                <p className="text-gray-500 text-xs">Pending</p>
                <p className="text-xl font-bold text-yellow-600">{stats.pending_count}</p>
              </div>
            )}
          </div>

          <div className="bg-white dark:bg-white/5 rounded-xl p-5 border border-gray-200 dark:border-white/10">
            <div className="flex justify-between items-center mb-2">
              <h3 className="font-medium text-gray-900 dark:text-white">Overall Progress</h3>
              <span className="text-sm text-gray-500">{stats.total_saved.toLocaleString()} / {stats.total_targets.toLocaleString()} ETB</span>
            </div>
            <div className="h-2 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden">
              <div 
                className="h-full bg-primary-500 rounded-full transition-all duration-700 ease-out"
                style={{ width: `${Math.min(stats.overall_progress, 100)}%` }}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Active Goals Section */}
            <div className="bg-white dark:bg-white/5 rounded-xl border border-gray-200 dark:border-white/10 overflow-hidden">
              <div className="px-5 py-4 border-b border-gray-200 dark:border-white/10 bg-gray-50 dark:bg-white/5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Target size={18} className="text-primary-600" />
                    <h3 className="font-semibold text-gray-900 dark:text-white">Active Goals</h3>
                  </div>
                  <span className="text-xs px-2 py-1 bg-primary-100 dark:bg-primary-500/20 text-primary-700 rounded-full">{activeGoals.length}</span>
                </div>
              </div>
              <div className="divide-y divide-gray-100 dark:divide-white/10 max-h-[400px] overflow-y-auto">
                {activeGoals.length === 0 ? (
                  <div className="p-8 text-center text-gray-500">
                    <PiggyBank size={40} className="mx-auto mb-3 opacity-30" />
                    <p className="text-sm">No active goals</p>
                  </div>
                ) : (
                  activeGoals.map(saving => {
                    const progress = calculateProgress(saving.current_amount, saving.target_amount);
                    return (
                      <div key={saving.id} className="p-4 hover:bg-gray-50 dark:hover:bg-white/5 transition-all cursor-pointer" onClick={() => openDetailModal(saving)}>
                        <div className="flex justify-between items-start mb-2">
                          <div>
                            <h4 className="font-medium text-gray-900 dark:text-white">{saving.name}</h4>
                            {saving.target_date && <p className="text-xs text-gray-500 mt-0.5">Due: {new Date(saving.target_date).toLocaleDateString()}</p>}
                          </div>
                          <span className="text-sm font-semibold text-primary-600">{saving.current_amount.toLocaleString()} / {saving.target_amount.toLocaleString()} ETB</span>
                        </div>
                        <div className="h-1.5 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden">
                          <div 
                            className={`h-full ${getProgressColor(progress)} rounded-full transition-all duration-500 ease-out`} 
                            style={{ width: `${Math.min(progress, 100)}%` }}
                          />
                        </div>
                        <div className="flex justify-between items-center mt-2">
                          <p className="text-xs text-gray-500">{progress.toFixed(1)}% complete</p>
                          <div className="flex gap-1" onClick={(e) => e.stopPropagation()}>
                            <button onClick={() => openContributionModal(saving)} className="p-1 text-primary-600 hover:bg-primary-50 rounded-lg transition-colors" title="Add Contribution"><Plus size={14} /></button>
                            {canToggle(saving) && (
                              <button onClick={() => handleToggleActive(saving)} className="p-1 text-gray-500 hover:bg-gray-100 rounded-lg transition-colors" title="Pause"><Pause size={14} /></button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            {/* Paused Goals Section */}
            <div className="bg-white dark:bg-white/5 rounded-xl border border-gray-200 dark:border-white/10 overflow-hidden">
              <div className="px-5 py-4 border-b border-gray-200 dark:border-white/10 bg-gray-50 dark:bg-white/5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Pause size={18} className="text-gray-500" />
                    <h3 className="font-semibold text-gray-900 dark:text-white">Paused Goals</h3>
                  </div>
                  <span className="text-xs px-2 py-1 bg-gray-100 dark:bg-gray-500/20 text-gray-600 rounded-full">{pausedGoals.length}</span>
                </div>
              </div>
              <div className="divide-y divide-gray-100 dark:divide-white/10 max-h-[400px] overflow-y-auto">
                {pausedGoals.length === 0 ? (
                  <div className="p-8 text-center text-gray-500">
                    <Pause size={40} className="mx-auto mb-3 opacity-30" />
                    <p className="text-sm">No paused goals</p>
                  </div>
                ) : (
                  pausedGoals.map(saving => {
                    const progress = calculateProgress(saving.current_amount, saving.target_amount);
                    return (
                      <div key={saving.id} className="p-4 hover:bg-gray-50 dark:hover:bg-white/5 transition-all cursor-pointer opacity-75" onClick={() => openDetailModal(saving)}>
                        <div className="flex justify-between items-start mb-2">
                          <div>
                            <h4 className="font-medium text-gray-900 dark:text-white">{saving.name}</h4>
                            {saving.target_date && <p className="text-xs text-gray-500 mt-0.5">Due: {new Date(saving.target_date).toLocaleDateString()}</p>}
                          </div>
                          <span className="text-sm font-semibold text-gray-500">{saving.current_amount.toLocaleString()} / {saving.target_amount.toLocaleString()} ETB</span>
                        </div>
                        <div className="h-1.5 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden">
                          <div 
                            className="h-full bg-gray-400 rounded-full transition-all duration-500 ease-out" 
                            style={{ width: `${Math.min(progress, 100)}%` }}
                          />
                        </div>
                        <div className="flex justify-between items-center mt-2">
                          <p className="text-xs text-gray-500">{progress.toFixed(1)}% complete</p>
                          <div className="flex gap-1" onClick={(e) => e.stopPropagation()}>
                            {canToggle(saving) && (
                              <button onClick={() => handleToggleActive(saving)} className="p-1 text-primary-600 hover:bg-primary-50 rounded-lg transition-colors" title="Activate"><Play size={14} /></button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>

          {completedGoals.length > 0 && (
            <div className="bg-white dark:bg-white/5 rounded-xl border border-gray-200 dark:border-white/10 overflow-hidden">
              <div className="px-5 py-4 border-b border-gray-200 dark:border-white/10 bg-gray-50 dark:bg-white/5">
                <div className="flex items-center gap-2">
                  <Trophy size={18} className="text-green-600" />
                  <h3 className="font-semibold text-gray-900 dark:text-white">Completed Goals</h3>
                  <span className="text-xs px-2 py-1 bg-green-100 dark:bg-green-500/20 text-green-700 rounded-full">{completedGoals.length}</span>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-4">
                {completedGoals.slice(0, 4).map(saving => (
                  <div key={saving.id} className="p-3 bg-green-50 dark:bg-green-500/5 rounded-lg cursor-pointer hover:shadow-md transition-all" onClick={() => openDetailModal(saving)}>
                    <p className="font-medium text-gray-900 dark:text-white text-sm">{saving.name}</p>
                    <p className="text-xs text-green-600 mt-1">✓ Completed {new Date(saving.updated_at).toLocaleDateString()}</p>
                  </div>
                ))}
                {completedGoals.length > 4 && (
                  <button onClick={() => setActiveTab('goals')} className="text-center text-sm text-primary-600 hover:text-primary-700 p-2">
                    +{completedGoals.length - 4} more completed goals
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
          <div className="bg-white dark:bg-white/5 rounded-xl p-4 border border-gray-200 dark:border-white/10">
            <div className="flex flex-col lg:flex-row gap-3">
              <div className="flex-1 relative">
                <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                <input type="text" placeholder="Search savings goals..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} className="w-full pl-10 pr-4 py-2 rounded-lg border border-gray-200 dark:border-white/10 bg-white dark:bg-white/5 focus:ring-2 focus:ring-primary-500" />
              </div>
              <div className="flex flex-wrap gap-2">
                <button onClick={() => setShowFilters(!showFilters)} className={`px-3 py-2 rounded-lg border transition-all flex items-center gap-2 text-sm ${showFilters ? 'bg-primary-500 text-white border-primary-500' : 'border-gray-200 dark:border-white/10 hover:bg-gray-100 dark:hover:bg-white/10'}`}>
                  <Filter size={14} />Filters
                  {activeFilterCount > 0 && <span className="ml-1 w-4 h-4 rounded-full bg-primary-500 text-white text-xs flex items-center justify-center">{activeFilterCount}</span>}
                </button>
                {canExportData() && (<button onClick={handleExportCSV} className="px-3 py-2 rounded-lg border border-gray-200 dark:border-white/10 hover:bg-gray-100 dark:hover:bg-white/10 transition-all flex items-center gap-2 text-sm"><Download size={14} />Export</button>)}
                <button onClick={fetchSavings} className="px-3 py-2 rounded-lg border border-gray-200 dark:border-white/10 hover:bg-gray-100 dark:hover:bg-white/10 transition-all"><RefreshCw size={14} className={loading ? 'animate-spin' : ''} /></button>
                <div className="flex rounded-lg overflow-hidden border border-gray-200 dark:border-white/10">
                  <button onClick={() => setViewMode('list')} className={`p-2 px-3 transition-all ${viewMode === 'list' ? 'bg-primary-500 text-white' : 'hover:bg-gray-100 dark:hover:bg-white/10'}`}><List size={14} /></button>
                  <button onClick={() => setViewMode('grid')} className={`p-2 px-3 transition-all ${viewMode === 'grid' ? 'bg-primary-500 text-white' : 'hover:bg-gray-100 dark:hover:bg-white/10'}`}><Grid size={14} /></button>
                </div>
              </div>
            </div>

            {showFilters && (
              <div className="mt-3 pt-3 border-t border-gray-200 dark:border-white/10">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="px-3 py-2 rounded-lg border border-gray-200 dark:border-white/10 bg-white dark:bg-white/5 text-sm">
                    <option value="all">All Status</option>
                    <option value="approved">Approved</option>
                    <option value="pending">Pending</option>
                    <option value="rejected">Rejected</option>
                  </select>
                  <select value={periodFilter} onChange={(e) => setPeriodFilter(e.target.value)} className="px-3 py-2 rounded-lg border border-gray-200 dark:border-white/10 bg-white dark:bg-white/5 text-sm">
                    <option value="all">All Time</option>
                    <option value="year">This Year</option>
                    <option value="month">This Month</option>
                  </select>
                  <select value={sortBy} onChange={(e) => setSortBy(e.target.value)} className="px-3 py-2 rounded-lg border border-gray-200 dark:border-white/10 bg-white dark:bg-white/5 text-sm">
                    <option value="newest">Newest First</option>
                    <option value="oldest">Oldest First</option>
                    <option value="target_highest">Highest Target</option>
                    <option value="target_lowest">Lowest Target</option>
                    <option value="progress_highest">Highest Progress</option>
                  </select>
                </div>
              </div>
            )}
          </div>

          {filteredSavings.length === 0 ? (
            <div className="bg-white dark:bg-white/5 rounded-xl p-12 text-center border border-gray-200 dark:border-white/10">
              <PiggyBank size={48} className="mx-auto text-gray-300 mb-4" />
              <h3 className="text-lg font-medium mb-2">No Savings Goals Found</h3>
              <p className="text-gray-500">Create your first savings goal to get started</p>
            </div>
          ) : viewMode === 'list' ? (
            <div className="bg-white dark:bg-white/5 rounded-xl overflow-hidden border border-gray-200 dark:border-white/10">
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-gray-50 dark:bg-white/5 border-b border-gray-200 dark:border-white/10">
                    <tr>
                      <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500">Name</th>
                      <th className="px-4 py-3 text-right text-xs font-semibold text-gray-500">Target</th>
                      <th className="px-4 py-3 text-right text-xs font-semibold text-gray-500">Saved</th>
                      <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500">Progress</th>
                      <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500">Due Date</th>
                      <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500">Status</th>
                      <th className="px-4 py-3 text-center text-xs font-semibold text-gray-500">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 dark:divide-white/5">
                    {filteredSavings.map(saving => {
                      const progress = calculateProgress(saving.current_amount, saving.target_amount);
                      return (
                        <tr key={saving.id} className="hover:bg-gray-50 dark:hover:bg-white/5 transition-colors cursor-pointer" onClick={() => openDetailModal(saving)}>
                          <td className="px-4 py-3"><p className="font-medium text-gray-900 dark:text-white">{saving.name}</p></td>
                          <td className="px-4 py-3 text-right">{saving.target_amount.toLocaleString()} ETB</td>
                          <td className="px-4 py-3 text-right text-primary-600 font-medium">{saving.current_amount.toLocaleString()} ETB</td>
                          <td className="px-4 py-3 w-32">
                            <div className="flex items-center gap-2">
                              <div className="flex-1 h-1.5 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden">
                                <div className={`h-full ${getProgressColor(progress)} rounded-full transition-all duration-500`} style={{ width: `${Math.min(progress, 100)}%` }} />
                              </div>
                              <span className="text-xs text-gray-500">{progress.toFixed(0)}%</span>
                            </div>
                          </td>
                          <td className="px-4 py-3 text-sm">{saving.target_date ? new Date(saving.target_date).toLocaleDateString() : '—'}</td>
                          <td className="px-4 py-3">{getStatusBadge(saving)}</td>
                          <td className="px-4 py-3">
                            <div className="flex items-center justify-center gap-1" onClick={(e) => e.stopPropagation()}>
                              <button onClick={() => openDetailModal(saving)} className="p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-white/10 transition-colors" title="View"><Eye size={14} /></button>
                              {canEdit(saving) && <button onClick={() => openEditModal(saving)} className="p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-white/10 transition-colors" title="Edit"><Edit2 size={14} /></button>}
                              {saving.status === 'approved' && saving.active && <button onClick={() => openContributionModal(saving)} className="p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-white/10 transition-colors" title="Add"><Plus size={14} /></button>}
                              {canDelete(saving) && <button onClick={() => openDeleteModal(saving)} className="p-1.5 rounded-lg hover:bg-red-100 dark:hover:bg-red-500/20 text-red-500 transition-colors" title="Delete"><Trash2 size={14} /></button>}
                              {canToggle(saving) && (
                                <button onClick={() => handleToggleActive(saving)} className="p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-white/10 transition-colors" title={saving.active ? 'Pause' : 'Activate'}>
                                  {saving.active ? <Pause size={14} /> : <Play size={14} />}
                                </button>
                              )}
                              {canApprove(saving) && (
                                <>
                                  <button onClick={() => openApprovalModal(saving, 'reject')} className="p-1.5 rounded-lg hover:bg-red-100 dark:hover:bg-red-500/20 text-red-500 transition-colors" title="Reject"><XCircle size={14} /></button>
                                  <button onClick={() => openApprovalModal(saving, 'approve')} className="p-1.5 rounded-lg hover:bg-green-100 dark:hover:bg-green-500/20 text-green-500 transition-colors" title="Approve"><CheckCircle size={14} /></button>
                                </>
                              )}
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
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredSavings.map(saving => {
                const progress = calculateProgress(saving.current_amount, saving.target_amount);
                return (
                  <div key={saving.id} className="bg-white dark:bg-white/5 rounded-xl p-4 hover:shadow-md transition-all cursor-pointer border border-gray-200 dark:border-white/10" onClick={() => openDetailModal(saving)}>
                    <div className="flex justify-between items-start mb-2">
                      <h3 className="font-semibold text-gray-900 dark:text-white">{saving.name}</h3>
                      {getStatusBadge(saving)}
                    </div>
                    <div className="flex justify-between text-sm mb-2">
                      <span className="text-gray-500">Target:</span>
                      <span className="font-medium">{saving.target_amount.toLocaleString()} ETB</span>
                    </div>
                    <div className="flex justify-between text-sm mb-2">
                      <span className="text-gray-500">Saved:</span>
                      <span className="font-medium text-primary-600">{saving.current_amount.toLocaleString()} ETB</span>
                    </div>
                    <div className="mb-2">
                      <div className="flex justify-between text-xs mb-1">
                        <span>Progress</span>
                        <span>{progress.toFixed(1)}%</span>
                      </div>
                      <div className="h-1.5 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden">
                        <div className={`h-full ${getProgressColor(progress)} rounded-full transition-all duration-500`} style={{ width: `${Math.min(progress, 100)}%` }} />
                      </div>
                    </div>
                    {saving.target_date && <p className="text-xs text-gray-500">Due: {new Date(saving.target_date).toLocaleDateString()}</p>}
                    <div className="flex gap-2 mt-3 pt-3 border-t border-gray-100 dark:border-white/10" onClick={(e) => e.stopPropagation()}>
                      <button onClick={() => openDetailModal(saving)} className="flex-1 py-1.5 rounded-lg bg-gray-100 dark:bg-white/10 hover:bg-gray-200 dark:hover:bg-white/20 transition-colors text-sm">View</button>
                      {canEdit(saving) && <button onClick={() => openEditModal(saving)} className="flex-1 py-1.5 rounded-lg bg-gray-100 dark:bg-white/10 hover:bg-gray-200 dark:hover:bg-white/20 transition-colors text-sm">Edit</button>}
                      {saving.status === 'approved' && saving.active && <button onClick={() => openContributionModal(saving)} className="flex-1 py-1.5 rounded-lg bg-primary-100 dark:bg-primary-500/20 text-primary-600 hover:bg-primary-200 dark:hover:bg-primary-500/30 transition-colors text-sm">Add</button>}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* ALLOCATION MODAL - Only for Admins */}
      {showAllocationModal && isAdmin && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4 transition-all duration-200">
          <div ref={modalRef} className="bg-white dark:bg-[#1a1a1a] rounded-2xl max-w-6xl w-full max-h-[90vh] overflow-hidden shadow-xl transition-all duration-300 animate-fadeIn">
            <div className="sticky top-0 bg-white dark:bg-[#1a1a1a] border-b border-gray-200 dark:border-white/10 px-6 py-4 flex justify-between items-center">
              <div>
                <h2 className="text-xl font-semibold text-gray-900 dark:text-white">Allocate Monthly Savings</h2>
                <p className="text-sm text-gray-500 mt-0.5">Distribute {monthlySavings.toLocaleString()} ETB across your active goals</p>
              </div>
              <button onClick={() => setShowAllocationModal(false)} className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-white/10 transition-colors">
                <X size={20} className="text-gray-500" />
              </button>
            </div>

            <div className="flex flex-col lg:flex-row h-full">
              {/* LEFT SIDE - Summary Section */}
              <div className="lg:w-80 bg-gray-50 dark:bg-white/5 border-r border-gray-200 dark:border-white/10 p-6">
                <div className="space-y-6 sticky top-20">
                  <div className="text-center">
                    <p className="text-sm text-gray-500 mb-1">Total Available</p>
                    <p className="text-3xl font-bold text-primary-600">{monthlySavings.toLocaleString()} ETB</p>
                  </div>

                  <div className="space-y-2">
                    <p className="text-xs text-gray-500 font-medium">ALLOCATION METHOD</p>
                    <div className="flex gap-2 p-1 bg-gray-200 dark:bg-white/10 rounded-lg">
                      <button
                        onClick={() => setAllocationMethod('percentage')}
                        className={`flex-1 px-3 py-2 rounded-md text-sm font-medium transition-all ${allocationMethod === 'percentage' ? 'bg-white dark:bg-[#1a1a1a] text-primary-600 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}
                      >
                        <Percent size={14} className="inline mr-1" />
                        Percentage
                      </button>
                      <button
                        onClick={() => setAllocationMethod('manual')}
                        className={`flex-1 px-3 py-2 rounded-md text-sm font-medium transition-all ${allocationMethod === 'manual' ? 'bg-white dark:bg-[#1a1a1a] text-primary-600 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}
                      >
                        <Wallet size={14} className="inline mr-1" />
                        Manual (ETB)
                      </button>
                    </div>
                  </div>

                  <div className="space-y-3 pt-4 border-t border-gray-200 dark:border-white/10">
                    <div className="bg-blue-50 dark:bg-blue-500/10 rounded-xl p-3">
                      <p className="text-xs text-gray-500 mb-1">Total Allocated</p>
                      <p className="text-xl font-bold text-blue-600">{totalAllocatedDisplay.toLocaleString()} ETB</p>
                    </div>
                    <div className="bg-gray-100 dark:bg-white/5 rounded-xl p-3">
                      <p className="text-xs text-gray-500 mb-1">Remaining</p>
                      <p className={`text-xl font-bold ${remainingDisplay >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                        {remainingDisplay.toLocaleString()} ETB
                      </p>
                    </div>
                  </div>

                  {totalAllocatedDisplay > monthlySavings && (
                    <div className="bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-500/20 rounded-xl p-3">
                      <p className="text-sm text-red-700 dark:text-red-400 flex items-center gap-2">
                        <AlertCircle size={16} />
                        Exceeds by {(totalAllocatedDisplay - monthlySavings).toFixed(2)} ETB
                      </p>
                    </div>
                  )}

                  <div className="bg-gray-100 dark:bg-white/5 rounded-xl p-3">
                    <p className="text-xs text-gray-500 text-center">
                      💡 Leave allocation empty for goals you don't want to fund this month
                    </p>
                  </div>

                  <div className="space-y-2 pt-4 border-t border-gray-200 dark:border-white/10">
                    <button
                      onClick={() => setShowResetConfirmModal(true)}
                      className="w-full px-4 py-2.5 rounded-xl border border-gray-300 dark:border-white/10 hover:bg-gray-100 dark:hover:bg-white/5 transition-colors text-gray-700 dark:text-gray-300 text-sm font-medium"
                    >
                      Reset All Allocations
                    </button>
                    <button
                      onClick={applyAllocation}
                      disabled={allocating || allocationData.length === 0 || monthlySavings === 0}
                      className="w-full px-4 py-2.5 rounded-xl bg-primary-500 hover:bg-primary-600 text-white font-medium transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                    >
                      {allocating ? <RefreshCw size={16} className="animate-spin" /> : <Check size={16} />}
                      Apply Allocation
                    </button>
                  </div>
                </div>
              </div>

              {/* RIGHT SIDE - Active Goals Grid */}
              <div className="flex-1 p-6 overflow-y-auto max-h-[calc(90vh-80px)]">
                {allocationData.length === 0 ? (
                  <div className="text-center py-16 text-gray-500">
                    <Target size={48} className="mx-auto mb-3 opacity-30" />
                    <p>No active savings goals available</p>
                    <p className="text-sm mt-1">Create a goal first to allocate savings</p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {allocationData.map((item) => {
                      const currentPercentage = tempPercentageValues[item.id];
                      const currentManual = tempManualValues[item.id];
                      const currentAllocatedAmount = allocationMethod === 'percentage' 
                        ? ((currentPercentage === null || currentPercentage === undefined ? 0 : currentPercentage) / 100) * monthlySavings
                        : (currentManual === null || currentManual === undefined ? 0 : currentManual);
                      const progress = calculateProgress(item.current_amount, item.target_amount);
                      const hasAutoSave = autoSaveSettings[item.id] || false;
                      const isEmpty = allocationMethod === 'percentage' 
                        ? (currentPercentage === null || currentPercentage === undefined || currentPercentage === 0)
                        : (currentManual === null || currentManual === undefined || currentManual === 0);
                      
                      return (
                        <div key={item.id} className={`border rounded-xl p-4 transition-all ${isEmpty ? 'border-gray-200 dark:border-white/10 opacity-70' : 'border-primary-200 dark:border-primary-500/30 bg-white dark:bg-white/5 shadow-sm'}`}>
                          <div className="flex justify-between items-start mb-3">
                            <div className="flex-1">
                              <h4 className="font-semibold text-gray-900 dark:text-white">{item.name}</h4>
                              <p className="text-xs text-gray-500 mt-0.5">
                                {item.current_amount.toLocaleString()} / {item.target_amount.toLocaleString()} ETB
                              </p>
                            </div>
                            <div className="text-right">
                              {!isEmpty ? (
                                <>
                                  <p className="text-sm font-semibold text-primary-600">
                                    {currentAllocatedAmount.toLocaleString()} ETB
                                  </p>
                                  {allocationMethod === 'percentage' && (currentPercentage !== null && currentPercentage !== undefined && currentPercentage > 0) && (
                                    <p className="text-xs text-gray-400">{currentPercentage.toFixed(1)}%</p>
                                  )}
                                </>
                              ) : (
                                <p className="text-xs text-gray-400 italic">Not allocated</p>
                              )}
                            </div>
                          </div>

                          <div className="mb-3">
                            <div className="h-1.5 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden">
                              <div 
                                className="h-full bg-primary-500 rounded-full transition-all duration-500" 
                                style={{ width: `${Math.min(progress, 100)}%` }} 
                              />
                            </div>
                          </div>

                          <div className="relative mb-3">
                            <input
                              type="number"
                              step={allocationMethod === 'percentage' ? 1 : 100}
                              value={(() => {
                                const value = allocationMethod === 'percentage' 
                                  ? tempPercentageValues[item.id]
                                  : tempManualValues[item.id];
                                return (value === null || value === undefined || value === 0) ? '' : value;
                              })()}
                              onChange={(e) => {
                                const rawValue = e.target.value;
                                
                                if (rawValue === '') {
                                  if (allocationMethod === 'percentage') {
                                    setTempPercentageValues(prev => ({ ...prev, [item.id]: null }));
                                    if (hasAutoSave) savePercentageForGoal(item.id, null);
                                  } else {
                                    setTempManualValues(prev => ({ ...prev, [item.id]: null }));
                                    if (hasAutoSave && monthlySavings > 0) savePercentageForGoal(item.id, null);
                                  }
                                  return;
                                }
                                
                                const value = parseFloat(rawValue);
                                if (isNaN(value)) return;
                                
                                if (allocationMethod === 'percentage') {
                                  const percentage = Math.min(Math.max(value, 0), 100);
                                  setTempPercentageValues(prev => ({ ...prev, [item.id]: percentage }));
                                  if (hasAutoSave) savePercentageForGoal(item.id, percentage);
                                } else {
                                  const allocated = Math.min(Math.max(value, 0), monthlySavings);
                                  setTempManualValues(prev => ({ ...prev, [item.id]: allocated }));
                                  if (hasAutoSave && monthlySavings > 0) {
                                    const percentage = (allocated / monthlySavings) * 100;
                                    savePercentageForGoal(item.id, percentage);
                                  }
                                }
                              }}
                              placeholder={allocationMethod === 'percentage' ? 'Enter % (or leave empty)' : 'Enter amount (or leave empty)'}
                              className={`w-full px-3 py-2 pr-16 rounded-lg border transition-all text-sm ${
                                isEmpty 
                                  ? 'border-gray-300 dark:border-white/10 bg-white dark:bg-white/5' 
                                  : 'border-primary-300 dark:border-primary-500/50 bg-white dark:bg-white/5 focus:ring-2 focus:ring-primary-500'
                              }`}
                            />
                            <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-gray-400">
                              {allocationMethod === 'percentage' ? '%' : 'ETB'}
                            </span>
                          </div>

                          <div className="flex items-center justify-between pt-2 border-t border-gray-100 dark:border-white/10">
                            <label className="flex items-center gap-2 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={hasAutoSave}
                                onChange={() => toggleAutoSave(item.id)}
                                className="w-3.5 h-3.5 text-primary-500 rounded focus:ring-primary-500"
                              />
                              <span className="text-xs text-gray-600 dark:text-gray-400">Auto-save %</span>
                            </label>
                            <div className="flex gap-2">
                              {!isEmpty && (
                                <button
                                  onClick={() => {
                                    if (allocationMethod === 'percentage') {
                                      setTempPercentageValues(prev => ({ ...prev, [item.id]: null }));
                                      if (hasAutoSave) savePercentageForGoal(item.id, null);
                                    } else {
                                      setTempManualValues(prev => ({ ...prev, [item.id]: null }));
                                      if (hasAutoSave && monthlySavings > 0) savePercentageForGoal(item.id, null);
                                    }
                                  }}
                                  className="text-xs text-gray-400 hover:text-red-500 transition-colors"
                                >
                                  Clear
                                </button>
                              )}
                              {hasAutoSave && !isEmpty && (
                                <span className="text-xs text-green-600 dark:text-green-400 flex items-center gap-1">
                                  <Save size={10} />
                                  Saved
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Reset All Confirmation Modal - Only for Admins */}
      {showResetConfirmModal && isAdmin && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4 transition-all duration-200">
          <div ref={modalRef} className="bg-white dark:bg-[#1a1a1a] rounded-2xl max-w-md w-full shadow-xl transition-all duration-300 animate-fadeIn">
            <div className="p-6 text-center">
              <div className="mx-auto w-12 h-12 rounded-full bg-amber-100 dark:bg-amber-500/20 flex items-center justify-center mb-4">
                <AlertOctagon size={24} className="text-amber-500" />
              </div>
              <h2 className="text-xl font-semibold mb-2 text-gray-900 dark:text-white">Reset All Allocations?</h2>
              <p className="text-gray-500 mb-6">
                This will clear all allocation values. You can set them again later.
              </p>
              <div className="flex gap-3">
                <button 
                  onClick={() => setShowResetConfirmModal(false)} 
                  className="flex-1 px-4 py-2 rounded-lg border border-gray-300 dark:border-white/10 hover:bg-gray-50 dark:hover:bg-white/5 transition-colors"
                >
                  Cancel
                </button>
                <button 
                  onClick={resetAllAllocations} 
                  className="flex-1 px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-600 text-white transition-colors"
                >
                  Reset All
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <style jsx>{`
        @keyframes fadeIn {
          from {
            opacity: 0;
            transform: scale(0.95);
          }
          to {
            opacity: 1;
            transform: scale(1);
          }
        }
        .animate-fadeIn {
          animation: fadeIn 0.2s ease-out;
        }
      `}</style>

      {/* Add Savings Modal */}
      {showAddModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4 transition-all duration-200">
          <div ref={modalRef} className="bg-white dark:bg-[#1a1a1a] rounded-2xl max-w-md w-full shadow-xl transition-all duration-300 animate-fadeIn">
            <div className="px-6 py-4 border-b border-gray-200 dark:border-white/10 flex justify-between items-center">
              <h2 className="text-xl font-semibold text-gray-900 dark:text-white">{canCreateSavingsDirect() || user?.is_admin ? 'Create Goal' : 'Request Goal'}</h2>
              <button onClick={() => setShowAddModal(false)} className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-white/10 transition-colors"><X size={20} className="text-gray-500" /></button>
            </div>
            <form onSubmit={handleAddSavings} className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium mb-1.5">Goal Name *</label>
                <input type="text" value={formData.name} onChange={(e) => setFormData({ ...formData, name: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-white/10 bg-white dark:bg-white/5 focus:ring-2 focus:ring-primary-500" required />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1.5">Target Amount (ETB) *</label>
                <input type="number" step="0.01" value={formData.target_amount} onChange={(e) => setFormData({ ...formData, target_amount: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-white/10 bg-white dark:bg-white/5 focus:ring-2 focus:ring-primary-500" required />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1.5">Target Date (Optional)</label>
                <input type="date" min={new Date().toISOString().split('T')[0]} value={formData.target_date} onChange={(e) => setFormData({ ...formData, target_date: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-white/10 bg-white dark:bg-white/5 focus:ring-2 focus:ring-primary-500" />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1.5">Strategy / Notes</label>
                <textarea value={formData.strategy} onChange={(e) => setFormData({ ...formData, strategy: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-white/10 bg-white dark:bg-white/5 focus:ring-2 focus:ring-primary-500" rows="3" />
              </div>
              <div className="flex justify-end gap-3 pt-2">
                <button type="button" onClick={() => setShowAddModal(false)} className="px-4 py-2 rounded-lg border border-gray-300 dark:border-white/10 hover:bg-gray-50 dark:hover:bg-white/5 transition-colors">Cancel</button>
                <button type="submit" className="px-4 py-2 rounded-lg bg-primary-500 hover:bg-primary-600 text-white font-medium transition-colors flex items-center gap-2"><Check size={16} />{canCreateSavingsDirect() || user?.is_admin ? 'Create' : 'Submit'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Modal */}
      {showEditModal && selectedSavings && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4 transition-all duration-200">
          <div ref={modalRef} className="bg-white dark:bg-[#1a1a1a] rounded-2xl max-w-md w-full shadow-xl transition-all duration-300 animate-fadeIn">
            <div className="px-6 py-4 border-b border-gray-200 dark:border-white/10 flex justify-between items-center">
              <h2 className="text-xl font-semibold text-gray-900 dark:text-white">Edit Goal</h2>
              <button onClick={() => setShowEditModal(false)} className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-white/10 transition-colors"><X size={20} className="text-gray-500" /></button>
            </div>
            <form onSubmit={handleEditSavings} className="p-6 space-y-4">
              <div><label className="block text-sm font-medium mb-1.5">Goal Name *</label><input type="text" value={formData.name} onChange={(e) => setFormData({ ...formData, name: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-white/10 bg-white dark:bg-white/5 focus:ring-2 focus:ring-primary-500" required /></div>
              <div><label className="block text-sm font-medium mb-1.5">Target Amount (ETB) *</label><input type="number" step="0.01" value={formData.target_amount} onChange={(e) => setFormData({ ...formData, target_amount: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-white/10 bg-white dark:bg-white/5 focus:ring-2 focus:ring-primary-500" required /></div>
              <div><label className="block text-sm font-medium mb-1.5">Target Date (Optional)</label><input type="date" min={new Date().toISOString().split('T')[0]} value={formData.target_date} onChange={(e) => setFormData({ ...formData, target_date: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-white/10 bg-white dark:bg-white/5 focus:ring-2 focus:ring-primary-500" /></div>
              <div><label className="block text-sm font-medium mb-1.5">Strategy / Notes</label><textarea value={formData.strategy} onChange={(e) => setFormData({ ...formData, strategy: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-white/10 bg-white dark:bg-white/5 focus:ring-2 focus:ring-primary-500" rows="3" /></div>
              <div className="flex justify-end gap-3 pt-2"><button type="button" onClick={() => setShowEditModal(false)} className="px-4 py-2 rounded-lg border border-gray-300 dark:border-white/10 hover:bg-gray-50 dark:hover:bg-white/5 transition-colors">Cancel</button><button type="submit" className="px-4 py-2 rounded-lg bg-primary-500 hover:bg-primary-600 text-white font-medium transition-colors flex items-center gap-2"><Check size={16} />Save</button></div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Modal */}
      {showDeleteModal && selectedSavings && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4 transition-all duration-200">
          <div ref={modalRef} className="bg-white dark:bg-[#1a1a1a] rounded-2xl max-w-md w-full shadow-xl transition-all duration-300 animate-fadeIn">
            <div className="p-6 text-center">
              <div className="mx-auto w-12 h-12 rounded-full bg-red-100 dark:bg-red-500/20 flex items-center justify-center mb-4"><AlertCircle size={24} className="text-red-500" /></div>
              <h2 className="text-xl font-semibold mb-2">Delete Goal</h2>
              <p className="text-gray-500 mb-6">Delete "{selectedSavings.name}"? This cannot be undone.</p>
              <div className="flex gap-3"><button onClick={() => setShowDeleteModal(false)} className="flex-1 px-4 py-2 rounded-lg border border-gray-300 dark:border-white/10 hover:bg-gray-50 dark:hover:bg-white/5 transition-colors">Cancel</button><button onClick={handleDeleteSavings} className="flex-1 px-4 py-2 rounded-lg bg-red-500 hover:bg-red-600 text-white transition-colors">Delete</button></div>
            </div>
          </div>
        </div>
      )}

      {/* Detail Modal */}
      {showDetailModal && selectedSavings && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4 transition-all duration-200">
          <div ref={modalRef} className="bg-white dark:bg-[#1a1a1a] rounded-2xl max-w-md w-full max-h-[90vh] overflow-y-auto shadow-xl transition-all duration-300 animate-fadeIn">
            <div className="px-6 py-4 border-b border-gray-200 dark:border-white/10 flex justify-between items-center sticky top-0 bg-white dark:bg-[#1a1a1a]">
              <div className="flex items-center gap-2"><h2 className="text-xl font-semibold">{selectedSavings.name}</h2>{getStatusBadge(selectedSavings)}</div>
              <button onClick={() => setShowDetailModal(false)} className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-white/10 transition-colors"><X size={20} /></button>
            </div>
            <div className="p-6 space-y-4">
              <div className="text-center"><p className="text-2xl font-bold text-primary-600">{selectedSavings.current_amount.toLocaleString()} / {selectedSavings.target_amount.toLocaleString()} ETB</p></div>
              <div className="h-2 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden"><div className="h-full bg-primary-500 rounded-full transition-all duration-500" style={{ width: `${calculateProgress(selectedSavings.current_amount, selectedSavings.target_amount)}%` }} /></div>
              <div className="grid grid-cols-2 gap-4"><div><p className="text-xs text-gray-500">Target Date</p><p className="font-medium">{selectedSavings.target_date ? new Date(selectedSavings.target_date).toLocaleDateString() : 'Not set'}</p></div><div><p className="text-xs text-gray-500">Progress</p><p className="font-medium">{calculateProgress(selectedSavings.current_amount, selectedSavings.target_amount).toFixed(1)}%</p></div></div>
              {selectedSavings.strategy && (<div><p className="text-xs text-gray-500 mb-1">Strategy</p><p className="text-sm">{selectedSavings.strategy}</p></div>)}
              <div><p className="text-xs text-gray-500">Created by</p><p className="font-medium">{getAddedByDisplay(selectedSavings).text}</p></div>
            </div>
            <div className="px-6 py-4 border-t border-gray-200 dark:border-white/10 flex justify-end gap-3 bg-gray-50 dark:bg-white/5 rounded-b-2xl">
              {canApprove(selectedSavings) && (<><button onClick={() => openApprovalModal(selectedSavings, 'reject')} className="px-4 py-2 rounded-lg border border-red-400 text-red-500 hover:bg-red-50">Reject</button><button onClick={() => openApprovalModal(selectedSavings, 'approve')} className="px-4 py-2 rounded-lg bg-green-500 hover:bg-green-600 text-white">Approve</button></>)}
              <button onClick={() => setShowDetailModal(false)} className="px-4 py-2 rounded-lg bg-primary-500 hover:bg-primary-600 text-white">Close</button>
            </div>
          </div>
        </div>
      )}

      {/* Contribution Modal */}
      {showContributionModal && selectedSavings && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4 transition-all duration-200">
          <div ref={modalRef} className="bg-white dark:bg-[#1a1a1a] rounded-2xl max-w-md w-full shadow-xl transition-all duration-300 animate-fadeIn">
            <div className="px-6 py-4 border-b border-gray-200 dark:border-white/10 flex justify-between items-center">
              <h2 className="text-xl font-semibold">Add Contribution</h2>
              <button onClick={() => setShowContributionModal(false)} className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-white/10 transition-colors"><X size={20} /></button>
            </div>
            <div className="p-6 space-y-4">
              <div className="text-center"><p className="text-sm text-gray-500">Adding to</p><p className="text-lg font-semibold">{selectedSavings.name}</p><p className="text-xs text-gray-400">Current: {selectedSavings.current_amount.toLocaleString()} / {selectedSavings.target_amount.toLocaleString()} ETB</p></div>
              <div><label className="block text-sm font-medium mb-2">Amount (ETB)</label><input type="number" step="0.01" value={contributionAmount} onChange={(e) => setContributionAmount(e.target.value)} className="w-full px-4 py-2 rounded-lg border border-gray-300 focus:ring-2 focus:ring-primary-500" autoFocus /></div>
            </div>
            <div className="px-6 py-4 border-t border-gray-200 flex justify-end gap-3 bg-gray-50 dark:bg-white/5 rounded-b-2xl"><button onClick={() => setShowContributionModal(false)} className="px-4 py-2 rounded-lg border hover:bg-gray-100 transition-colors">Cancel</button><button onClick={handleAddContribution} className="px-4 py-2 rounded-lg bg-primary-500 hover:bg-primary-600 text-white transition-colors"><Check size={16} className="inline mr-1" />Add</button></div>
          </div>
        </div>
      )}

      {/* Approval Modal */}
      {showApprovalModal && selectedSavings && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div ref={modalRef} className="bg-white dark:bg-[#1a1a1a] rounded-2xl max-w-md w-full shadow-xl transition-all duration-300 animate-fadeIn">
            <div className="p-6 text-center">
              <div className="mx-auto w-12 h-12 rounded-full bg-green-100 dark:bg-green-500/20 flex items-center justify-center mb-4"><CheckCircle size={24} className="text-green-500" /></div>
              <h2 className="text-xl font-semibold mb-2">Approve Goal</h2>
              <p className="text-gray-500 mb-4">Approve "{selectedSavings.name}"?</p>
              <div className="flex gap-3"><button onClick={() => setShowApprovalModal(false)} className="flex-1 px-4 py-2 rounded-lg border border-gray-300 dark:border-white/10 hover:bg-gray-50 dark:hover:bg-white/5 transition-colors">Cancel</button><button onClick={handleApproveSavings} className="flex-1 px-4 py-2 rounded-lg bg-green-500 hover:bg-green-600 text-white">Approve</button></div>
            </div>
          </div>
        </div>
      )}

      {/* Reject Modal */}
      {showRejectModal && selectedSavings && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div ref={modalRef} className="bg-white dark:bg-[#1a1a1a] rounded-2xl max-w-md w-full shadow-xl transition-all duration-300 animate-fadeIn">
            <div className="p-6">
              <div className="text-center mb-4"><div className="mx-auto w-12 h-12 rounded-full bg-red-100 dark:bg-red-500/20 flex items-center justify-center mb-4"><XCircle size={24} className="text-red-500" /></div><h2 className="text-xl font-semibold mb-2">Reject Goal</h2><p className="text-gray-500">Provide a reason:</p></div>
              <textarea value={rejectReason} onChange={(e) => setRejectReason(e.target.value)} className="w-full px-3 py-2 rounded-lg border focus:ring-2 focus:ring-primary-500" rows="3" autoFocus />
              <div className="flex gap-3 mt-5"><button onClick={() => setShowRejectModal(false)} className="flex-1 px-4 py-2 rounded-lg border border-gray-300 dark:border-white/10 hover:bg-gray-50 dark:hover:bg-white/5 transition-colors">Cancel</button><button onClick={handleRejectSavings} className="flex-1 px-4 py-2 rounded-lg bg-red-500 hover:bg-red-600 text-white">Reject</button></div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Savings;