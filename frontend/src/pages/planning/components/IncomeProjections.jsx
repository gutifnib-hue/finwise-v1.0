import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  TrendingUp,
  Calendar,
  Wallet,
  Zap,
  ChevronLeft,
  ChevronRight,
  X,
  Target,
  Clock,
  Plus,
  ChevronDown,
  ChevronUp,
  Edit,
  Trash2,
  CheckCircle,
  PlayCircle,
  AlertCircle,
  RefreshCw,
  PauseCircle
} from "lucide-react";
import {
  LineChart,
  Line,
  AreaChart,
  Area,
  ResponsiveContainer,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts";
import { useAuth } from "../../../contexts/AuthContext";
import usePermission from "../../../hooks/usePermission";
import toast from "react-hot-toast";
import { Toaster } from 'react-hot-toast';
import ConfirmationModal from "../../components/ConfirmationModal";
// import "./Income.css";

const IncomeProjections = () => {
  const { user, token } = useAuth();
  const {
    canCreateIncomeProjection,
    canViewOwnIncomeProjections,
    canViewAllIncomeProjections
  } = usePermission();

  const isAdmin = user?.is_admin;
  const canCreate = canCreateIncomeProjection() || isAdmin;
  const canViewAll = canViewAllIncomeProjections() || isAdmin;

  const [loading, setLoading] = useState(true);
  const [incomeData, setIncomeData] = useState([]);
  const [incomeGoals, setIncomeGoals] = useState([]);
  const [monthlyStats, setMonthlyStats] = useState([]);
  const [categories, setCategories] = useState([]);
  
  const [showApplyModal, setShowApplyModal] = useState(false);
  const [activeStep, setActiveStep] = useState(1);
  const [selectedGoals, setSelectedGoals] = useState([]);
  const [showAddGoalModal, setShowAddGoalModal] = useState(false);
  const [editingGoal, setEditingGoal] = useState(null);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [goalToDelete, setGoalToDelete] = useState(null);
  
  const [newGoal, setNewGoal] = useState({
    name: '',
    target_amount: '',
    target_date: new Date().toISOString().split('T')[0],
    strategy: '',
    category_id: '',
    status: 'active'
  });

  // Current stats
  const [currentStats, setCurrentStats] = useState({
    monthlyIncome: 0,
    avgMonthly: 0,
    ytdIncome: 0,
    projectedYearly: 0,
    totalGoals: 0,
    goalsProgress: 0
  });

  // Colors
  const COLORS = {
    income: "#10b981",
    projection: "#6366f1",
    target: "#8b5cf6",
    completed: "#6b7280",
    paused: "#f59e0b"
  };

  // Fetch data on mount
  useEffect(() => {
    fetchAllData();
  }, []);

  const fetchAllData = async () => {
    setLoading(true);
    try {
      await Promise.all([
        fetchIncomeData(),
        fetchIncomeGoals(),
        fetchCategories()
      ]);
    } catch (error) {
      console.error('Error fetching data:', error);
      toast.error('Failed to load data');
    } finally {
      setLoading(false);
    }
  };

  const fetchIncomeData = async () => {
  try {
    const token = localStorage.getItem("token");
    if (!token) return;

    const response = await fetch("http://localhost:5000/api/incomes", {
      headers: { Authorization: `Bearer ${token}` },
    });

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    const data = await response.json();
    // The response structure is { success: true, incomes: [...] }
    const incomes = data.incomes || [];
    setIncomeData(incomes);
    calculateStats(incomes);
    calculateMonthlyStats(incomes);
  } catch (error) {
    console.error("Error fetching income:", error);
    toast.error("Failed to load income data");
  }
};
  const fetchIncomeGoals = async () => {
  try {
    const token = localStorage.getItem("token");
    if (!token) return;

    const response = await fetch("http://localhost:5000/api/income-goals", {
      headers: { Authorization: `Bearer ${token}` },
    });

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    const data = await response.json();
    // If the response has a data wrapper
    const goals = Array.isArray(data) ? data : (data.goals || []);
    
    // Rest of the function remains the same...
  } catch (error) {
    console.error("Error fetching income goals:", error);
    setIncomeGoals([]);
  }
};

  const autoCompleteGoal = async (goalId) => {
    try {
      await fetch(`http://localhost:5000/api/income-goals/${goalId}`, {
        method: 'PUT',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ status: 'completed' })
      });
    } catch (error) {
      console.error('Error auto-completing goal:', error);
    }
  };

  const fetchCategories = async () => {
    try {
      const response = await fetch("http://localhost:5000/api/categories?type=income", {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await response.json();
      if (response.ok) {
        setCategories(Array.isArray(data) ? data : []);
      }
    } catch (error) {
      console.error("Error fetching categories:", error);
      setCategories([]);
    }
  };

  const calculateStats = (income) => {
    const now = new Date();
    const currentMonth = now.getMonth();
    const currentYear = now.getFullYear();

    const monthlyIncome = income
      .filter((t) => t.status === 'active' && new Date(t.date).getMonth() === currentMonth && new Date(t.date).getFullYear() === currentYear)
      .reduce((sum, t) => sum + (parseFloat(t.amount) || 0), 0);

    // Calculate average monthly (last 6 months)
    let totalLast6Months = 0;
    let monthsCount = 0;
    for (let i = 0; i < 6; i++) {
      const date = new Date(currentYear, currentMonth - i, 1);
      const monthTotal = income
        .filter((t) => t.status === 'active' && new Date(t.date).getMonth() === date.getMonth() && new Date(t.date).getFullYear() === date.getFullYear())
        .reduce((sum, t) => sum + (parseFloat(t.amount) || 0), 0);
      totalLast6Months += monthTotal;
      monthsCount++;
    }
    const avgMonthly = monthsCount > 0 ? totalLast6Months / monthsCount : 0;

    // Year to date
    const ytdIncome = income
      .filter((t) => t.status === 'active' && new Date(t.date).getFullYear() === currentYear)
      .reduce((sum, t) => sum + (parseFloat(t.amount) || 0), 0);

    setCurrentStats(prev => ({
      ...prev,
      monthlyIncome,
      avgMonthly,
      ytdIncome,
      projectedYearly: monthlyIncome * 12
    }));
  };

  const calculateMonthlyStats = (income) => {
    const stats = [];
    const now = new Date();

    for (let i = 11; i >= 0; i--) {
      const date = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const monthStr = date.toLocaleDateString("en-US", { month: "short" });
      const year = date.getFullYear();
      const month = date.getMonth();

      const monthIncome = income
        .filter((t) => t.status === 'active' && new Date(t.date).getMonth() === month && new Date(t.date).getFullYear() === year)
        .reduce((sum, t) => sum + (parseFloat(t.amount) || 0), 0);

      stats.push({
        month: monthStr,
        income: monthIncome,
      });
    }

    setMonthlyStats(stats);
  };

  const handleAddGoal = async () => {
    if (!newGoal.name || !newGoal.target_amount || !newGoal.target_date) {
      toast.error("Please fill in all required fields");
      return;
    }

    try {
      const response = await fetch('http://localhost:5000/api/income-goals', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          ...newGoal,
          target_amount: parseFloat(newGoal.target_amount),
          current_amount: 0,
          progress: 0,
          status: 'active'
        })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Failed to create goal');
      }

      toast.success('Income goal added successfully!');
      setShowAddGoalModal(false);
      setNewGoal({
        name: '',
        target_amount: '',
        target_date: new Date().toISOString().split('T')[0],
        strategy: '',
        category_id: '',
        status: 'active'
      });
      
      await fetchIncomeGoals();
    } catch (error) {
      console.error('Error adding goal:', error);
      toast.error(error.message || 'Failed to add goal');
    }
  };

  const handleUpdateGoal = async () => {
    if (!editingGoal) return;

    try {
      const progress = (parseFloat(editingGoal.current_amount) / parseFloat(editingGoal.target_amount)) * 100;
      const status = progress >= 100 ? 'completed' : editingGoal.status;
      
      const updatedGoal = {
        ...editingGoal,
        progress: progress > 100 ? 100 : progress,
        status: status
      };

      const response = await fetch(`http://localhost:5000/api/income-goals/${editingGoal.id}`, {
        method: 'PUT',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(updatedGoal)
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Failed to update goal');
      }

      if (status === 'completed') {
        toast.success('Goal completed! 🎉');
      } else if (editingGoal.status === 'paused') {
        toast.success('Goal paused');
      } else {
        toast.success('Goal updated successfully');
      }
      
      setEditingGoal(null);
      await fetchIncomeGoals();
    } catch (error) {
      console.error('Error updating goal:', error);
      toast.error(error.message || 'Failed to update goal');
    }
  };

  const handleDeleteGoal = async () => {
    if (!goalToDelete) return;

    try {
      const response = await fetch(`http://localhost:5000/api/income-goals/${goalToDelete.id}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || 'Failed to delete goal');
      }

      toast.success('Goal deleted successfully');
      setShowDeleteModal(false);
      setGoalToDelete(null);
      await fetchIncomeGoals();
    } catch (error) {
      console.error('Error deleting goal:', error);
      toast.error(error.message || 'Failed to delete goal');
    }
  };

  const handleApplySelectedGoals = async () => {
    if (selectedGoals.length === 0) {
      toast.error('Please select at least one goal to apply');
      return;
    }
    setShowApplyModal(true);
  };

  const confirmApplyGoals = async () => {
    try {
      let appliedCount = 0;

      for (const goalId of selectedGoals) {
        const goal = incomeGoals.find(g => g.id === goalId);
        
        const response = await fetch(`http://localhost:5000/api/income-goals/${goalId}/apply`, {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            amount: goal.target_amount,
            date: new Date().toISOString().split('T')[0]
          })
        });

        if (response.ok) {
          appliedCount++;
        }
      }

      toast.success(`${appliedCount} goals applied successfully!`);
      setShowApplyModal(false);
      setSelectedGoals([]);
      await Promise.all([
        fetchIncomeData(),
        fetchIncomeGoals()
      ]);
    } catch (error) {
      console.error('Error applying goals:', error);
      toast.error('Failed to apply goals');
    }
  };

  const toggleGoalSelection = (goalId) => {
    const goal = incomeGoals.find(g => g.id === goalId);
    
    if (goal.status === 'completed') {
      toast.error('This goal is already completed and cannot be selected');
      return;
    }
    if (goal.status === 'paused') {
      toast.error('This goal is paused. Activate it first to select');
      return;
    }
    
    setSelectedGoals(prev => 
      prev.includes(goalId) 
        ? prev.filter(id => id !== goalId)
        : [...prev, goalId]
    );
  };

  const selectAllGoals = () => {
    const activeGoalIds = incomeGoals
      .filter(g => g.status === 'active')
      .map(g => g.id);
    setSelectedGoals(activeGoalIds);
    
    if (activeGoalIds.length === 0) {
      toast.info('No active goals available to select');
    } else {
      toast.success(`${activeGoalIds.length} goals selected`);
    }
  };

  const deselectAllGoals = () => {
    setSelectedGoals([]);
    toast.success('All goals deselected');
  };

  const formatCurrency = (amount) => {
    const num = parseFloat(amount) || 0;
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "ETB",
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(num);
  };

  const formatDate = (dateStr) => {
    const date = new Date(dateStr);
    return date.toLocaleDateString('en-US', { 
      month: 'short', 
      day: 'numeric', 
      year: 'numeric' 
    });
  };

  const getStatusBadge = (goal) => {
    if (goal.status === 'completed') {
      return (
        <span style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '0.25rem',
          padding: '0.25rem 0.75rem',
          background: '#10b98120',
          color: '#10b981',
          borderRadius: '40px',
          fontSize: '0.75rem',
          fontWeight: '600'
        }}>
          <CheckCircle size={12} />
          Completed
        </span>
      );
    }
    if (goal.status === 'paused') {
      return (
        <span style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '0.25rem',
          padding: '0.25rem 0.75rem',
          background: '#f59e0b20',
          color: '#f59e0b',
          borderRadius: '40px',
          fontSize: '0.75rem',
          fontWeight: '600'
        }}>
          <PauseCircle size={12} />
          Paused
        </span>
      );
    }
    return (
      <span style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '0.25rem',
        padding: '0.25rem 0.75rem',
        background: '#6366f120',
        color: '#6366f1',
        borderRadius: '40px',
        fontSize: '0.75rem',
        fontWeight: '600'
      }}>
        <PlayCircle size={12} />
        Active
      </span>
    );
  };

  if (loading) {
    return (
      <div className="optimizer-loading">
        <div className="optimizer-loading-spinner"></div>
        <p>Loading your income data...</p>
      </div>
    );
  }

  const activeGoals = incomeGoals.filter(g => g.status === 'active');
  const pausedGoals = incomeGoals.filter(g => g.status === 'paused');
  const completedGoals = incomeGoals.filter(g => g.status === 'completed');
  
  const selectedGoalsTotal = incomeGoals
    .filter(g => selectedGoals.includes(g.id))
    .reduce((sum, g) => sum + parseFloat(g.target_amount), 0);
  
  const projectedMonthlyWithSelectedGoals = currentStats.monthlyIncome + selectedGoalsTotal;

  return (
    <div className="optimizer-container">
      <Toaster position="bottom-right" />
      {/* Header */}
      <div className="optimizer-header">
        <div className="optimizer-title-section" style={{ width: '100%', textAlign: 'center' }}>
          <h1>Income Projections</h1>
          <p>Set and track your income goals</p>
        </div>
        <div className="optimizer-badge" style={{ marginLeft: 'auto' }}>
          <Target size={16} />
          <span>{activeGoals.length} Active Goals</span>
        </div>
      </div>

      {/* Step Progress */}
      <div className="optimizer-steps">
        <div
          className={`optimizer-step ${activeStep >= 1 ? "active" : ""}`}
          onClick={() => setActiveStep(1)}
        >
          <div className="optimizer-step-number">1</div>
          <div className="optimizer-step-info">
            <span className="optimizer-step-label">ANALYZE</span>
            <span className="optimizer-step-desc">Current income</span>
          </div>
        </div>
        <div className="optimizer-step-connector"></div>
        <div
          className={`optimizer-step ${activeStep >= 2 ? "active" : ""}`}
          onClick={() => setActiveStep(2)}
        >
          <div className="optimizer-step-number">2</div>
          <div className="optimizer-step-info">
            <span className="optimizer-step-label">GOALS</span>
            <span className="optimizer-step-desc">Manage targets</span>
          </div>
        </div>
        <div className="optimizer-step-connector"></div>
        <div
          className={`optimizer-step ${activeStep >= 3 ? "active" : ""}`}
          onClick={() => setActiveStep(3)}
        >
          <div className="optimizer-step-number">3</div>
          <div className="optimizer-step-info">
            <span className="optimizer-step-label">APPLY</span>
            <span className="optimizer-step-desc">Add to income</span>
          </div>
        </div>
      </div>

      {/* Step 1: Analyze */}
      {activeStep === 1 && (
        <motion.div
          className="optimizer-step-content"
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: 20 }}
        >
          <div className="optimizer-stats-grid">
            <div className="optimizer-stat-card">
              <div
                className="optimizer-stat-icon"
                style={{ background: "#10b98120", color: "#10b981" }}
              >
                <TrendingUp size={24} />
              </div>
              <div className="optimizer-stat-content">
                <span className="optimizer-stat-label">Monthly Income</span>
                <span className="optimizer-stat-value">
                  {formatCurrency(currentStats.monthlyIncome)}
                </span>
              </div>
            </div>

            <div className="optimizer-stat-card">
              <div
                className="optimizer-stat-icon"
                style={{ background: "#6366f120", color: "#6366f1" }}
              >
                <Wallet size={24} />
              </div>
              <div className="optimizer-stat-content">
                <span className="optimizer-stat-label">Average Monthly</span>
                <span className="optimizer-stat-value">
                  {formatCurrency(currentStats.avgMonthly)}
                </span>
              </div>
            </div>

            <div className="optimizer-stat-card highlight">
              <div
                className="optimizer-stat-icon"
                style={{ background: "#8b5cf620", color: "#8b5cf6" }}
              >
                <Target size={24} />
              </div>
              <div className="optimizer-stat-content">
                <span className="optimizer-stat-label">Active Goals</span>
                <span className="optimizer-stat-value">
                  {activeGoals.length}
                </span>
                <span className="optimizer-stat-trend">
                  Total: {formatCurrency(activeGoals.reduce((sum, g) => sum + parseFloat(g.target_amount), 0))}
                </span>
              </div>
            </div>
          </div>

          {/* Income Trend Chart */}
          <div className="optimizer-chart-card">
            <h3>Income Trend (Last 12 Months)</h3>
            <div className="optimizer-chart-container">
              <ResponsiveContainer width="100%" height={250}>
                <AreaChart data={monthlyStats}>
                  <defs>
                    <linearGradient id="incomeGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#10b981" stopOpacity={0.3}/>
                      <stop offset="95%" stopColor="#10b981" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" />
                  <XAxis dataKey="month" stroke="var(--text-tertiary)" />
                  <YAxis stroke="var(--text-tertiary)" />
                  <Tooltip formatter={(value) => formatCurrency(value)} />
                  <Area
                    type="monotone"
                    dataKey="income"
                    stroke="#10b981"
                    fill="url(#incomeGradient)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="optimizer-action">
            <button
              className="optimizer-btn-primary"
              onClick={() => setActiveStep(2)}
            >
              Manage Goals <ChevronRight size={16} />
            </button>
          </div>
        </motion.div>
      )}

      {/* Step 2: Goals */}
      {activeStep === 2 && (
        <motion.div 
          className="optimizer-step-content"
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: 20 }}
        >
          {/* Header with actions */}
          <div className="optimizer-categories-header">
            <h3>Your Income Goals</h3>
            <div className="optimizer-categories-actions">
              <button onClick={selectAllGoals}>Select All Active</button>
              <button onClick={deselectAllGoals}>Deselect All</button>
              {canCreate && (
                <button 
                  className="btn-primary" 
                  style={{ padding: '0.4rem 1rem' }}
                  onClick={() => setShowAddGoalModal(true)}
                >
                  <Plus size={14} /> New Goal
                </button>
              )}
            </div>
          </div>

          {/* Active Goals Section */}
          {activeGoals.length > 0 && (
            <>
              <h4 style={{ margin: '1rem 0 0.5rem', color: 'var(--text-secondary)' }}>Active Goals</h4>
              <div className="optimizer-goals-preview" style={{ marginBottom: '2rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                {activeGoals.map(goal => (
                  <div key={goal.id} className="optimizer-goal-preview-item" style={{ marginBottom: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'flex-start', gap: '1rem' }}>
                      <input
                        type="checkbox"
                        checked={selectedGoals.includes(goal.id)}
                        onChange={() => toggleGoalSelection(goal.id)}
                        style={{ 
                          width: '18px', 
                          height: '18px', 
                          cursor: 'pointer',
                          marginTop: '4px'
                        }}
                      />
                      <div style={{ flex: 1 }}>
                        <div className="optimizer-goal-preview-header">
                          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
                            <h4>{goal.name}</h4>
                            {getStatusBadge(goal)}
                          </div>
                          <span className="optimizer-goal-target">
                            Target: {formatCurrency(goal.target_amount)}
                            {goal.target_date && ` by ${formatDate(goal.target_date)}`}
                          </span>
                        </div>
                        
                        {goal.strategy && (
                          <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginTop: '0.5rem' }}>
                            📝 {goal.strategy}
                          </p>
                        )}
                        
                        {/* Progress Bar */}
                        <div style={{ marginTop: '0.75rem' }}>
                          <div className="progress-bar-container">
                            <div 
                              className="progress-bar-fill"
                              style={{ 
                                width: `${goal.progress || 0}%`,
                                background: '#6366f1'
                              }}
                            ></div>
                          </div>
                          <div style={{ 
                            display: 'flex', 
                            justifyContent: 'space-between', 
                            marginTop: '0.25rem', 
                            fontSize: '0.8rem' 
                          }}>
                            <span>Progress: {formatCurrency(goal.current_amount || 0)}</span>
                            <span>{goal.progress?.toFixed(1)}%</span>
                          </div>
                        </div>
                      </div>
                      <div style={{ display: 'flex', gap: '0.5rem' }}>
                        <button
                          className="icon-btn edit"
                          onClick={() => setEditingGoal(goal)}
                          title="Edit"
                        >
                          <Edit size={14} />
                        </button>
                        <button
                          className="icon-btn delete"
                          onClick={() => {
                            setGoalToDelete(goal);
                            setShowDeleteModal(true);
                          }}
                          title="Delete"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}

          {/* Paused Goals Section */}
          {pausedGoals.length > 0 && (
            <>
              <h4 style={{ margin: '1rem 0 0.5rem', color: 'var(--text-secondary)' }}>Paused Goals</h4>
              <div className="optimizer-goals-preview" style={{ marginBottom: '2rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                {pausedGoals.map(goal => (
                  <div 
                    key={goal.id} 
                    className="optimizer-goal-preview-item" 
                    style={{ 
                      marginBottom: 0,
                      opacity: 0.8,
                      background: 'var(--hover-bg)'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'flex-start', gap: '1rem' }}>
                      {/* No checkbox for paused goals */}
                      <div style={{ width: '18px', marginTop: '4px' }}></div>
                      <div style={{ flex: 1 }}>
                        <div className="optimizer-goal-preview-header">
                          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
                            <h4 style={{ color: 'var(--text-secondary)' }}>{goal.name}</h4>
                            {getStatusBadge(goal)}
                          </div>
                          <span className="optimizer-goal-target">
                            Target: {formatCurrency(goal.target_amount)}
                            {goal.target_date && ` by ${formatDate(goal.target_date)}`}
                          </span>
                        </div>
                        
                        {goal.strategy && (
                          <p style={{ fontSize: '0.85rem', color: 'var(--text-tertiary)', marginTop: '0.5rem' }}>
                            📝 {goal.strategy}
                          </p>
                        )}
                        
                        {/* Progress Bar - Paused style */}
                        <div style={{ marginTop: '0.75rem' }}>
                          <div className="progress-bar-container">
                            <div 
                              className="progress-bar-fill"
                              style={{ 
                                width: `${goal.progress || 0}%`,
                                background: '#f59e0b',
                                opacity: 0.7
                              }}
                            ></div>
                          </div>
                          <div style={{ 
                            display: 'flex', 
                            justifyContent: 'space-between', 
                            marginTop: '0.25rem', 
                            fontSize: '0.8rem',
                            color: 'var(--text-tertiary)'
                          }}>
                            <span>Progress: {formatCurrency(goal.current_amount || 0)}</span>
                            <span>{goal.progress?.toFixed(1)}%</span>
                          </div>
                        </div>
                      </div>
                      <div style={{ display: 'flex', gap: '0.5rem' }}>
                        <button
                          className="icon-btn edit"
                          onClick={() => setEditingGoal(goal)}
                          title="Edit"
                        >
                          <Edit size={14} />
                        </button>
                        <button
                          className="icon-btn delete"
                          onClick={() => {
                            setGoalToDelete(goal);
                            setShowDeleteModal(true);
                          }}
                          title="Delete"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}

          {/* Completed Goals Section */}
          {completedGoals.length > 0 && (
            <>
              <h4 style={{ margin: '1rem 0 0.5rem', color: 'var(--text-secondary)' }}>Completed Goals</h4>
              <div className="optimizer-goals-preview" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                {completedGoals.map(goal => (
                  <div 
                    key={goal.id} 
                    className="optimizer-goal-preview-item"
                    style={{ 
                      marginBottom: 0,
                      opacity: 0.8,
                      background: 'var(--hover-bg)'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'flex-start', gap: '1rem' }}>
                      {/* No checkbox for completed goals */}
                      <div style={{ width: '18px', marginTop: '4px' }}></div>
                      <div style={{ flex: 1 }}>
                        <div className="optimizer-goal-preview-header">
                          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
                            <h4 style={{ textDecoration: 'line-through', color: 'var(--text-secondary)' }}>
                              {goal.name}
                            </h4>
                            {getStatusBadge(goal)}
                          </div>
                          <span className="optimizer-goal-target" style={{ color: 'var(--text-tertiary)' }}>
                            Achieved: {formatCurrency(goal.current_amount || goal.target_amount)}
                            {goal.target_date && ` by ${formatDate(goal.target_date)}`}
                          </span>
                        </div>
                        
                        {goal.strategy && (
                          <p style={{ fontSize: '0.85rem', color: 'var(--text-tertiary)', marginTop: '0.5rem' }}>
                            📝 {goal.strategy}
                          </p>
                        )}
                        
                        {/* Progress Bar - Full */}
                        <div style={{ marginTop: '0.75rem' }}>
                          <div className="progress-bar-container">
                            <div 
                              className="progress-bar-fill"
                              style={{ 
                                width: '100%',
                                background: '#10b981'
                              }}
                            ></div>
                          </div>
                          <div style={{ 
                            display: 'flex', 
                            justifyContent: 'space-between', 
                            marginTop: '0.25rem', 
                            fontSize: '0.8rem',
                            color: '#10b981'
                          }}>
                            <span>✓ Completed</span>
                            <span>100%</span>
                          </div>
                        </div>
                      </div>
                      <div style={{ display: 'flex', gap: '0.5rem' }}>
                        {/* No edit button for completed goals */}
                        <button
                          className="icon-btn delete"
                          onClick={() => {
                            setGoalToDelete(goal);
                            setShowDeleteModal(true);
                          }}
                          title="Delete"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}

          {incomeGoals.length === 0 && (
            <div className="optimizer-categories-empty">
              <Target size={48} />
              <h3>No income goals yet</h3>
              <p>Click "New Goal" to create your first income target</p>
            </div>
          )}

          {/* Live Impact Preview */}
          <div className="optimizer-impact-preview">
            <h3>
              <Zap size={18} />
              Projected Impact
            </h3>
            
            <div className="optimizer-impact-stats">
              <div className="optimizer-impact-stat">
                <span className="optimizer-impact-label">Monthly Income</span>
                <div className="optimizer-impact-value">
                  <span className="optimizer-impact-old">{formatCurrency(currentStats.monthlyIncome)}</span>
                  <span className="optimizer-impact-arrow">→</span>
                  <span className="optimizer-impact-new highlight">{formatCurrency(projectedMonthlyWithSelectedGoals)}</span>
                </div>
                <span className="optimizer-impact-diff positive">+{formatCurrency(selectedGoalsTotal)} with selected</span>
              </div>

              <div className="optimizer-impact-stat">
                <span className="optimizer-impact-label">Selected Goals</span>
                <div className="optimizer-impact-value">
                  <span className="optimizer-impact-new highlight">
                    {selectedGoals.length} of {activeGoals.length} active
                  </span>
                </div>
              </div>

              <div className="optimizer-impact-stat">
                <span className="optimizer-impact-label">Yearly Potential</span>
                <span className="optimizer-impact-new highlight">{formatCurrency(projectedMonthlyWithSelectedGoals * 12)}</span>
              </div>
            </div>
          </div>

          <div className="optimizer-action">
            <button 
              className="optimizer-btn-secondary"
              onClick={() => setActiveStep(1)}
            >
              Back
            </button>
            <button 
              className="optimizer-btn-primary"
              onClick={() => setActiveStep(3)}
              disabled={selectedGoals.length === 0}
            >
              Review Selected ({selectedGoals.length}) <ChevronRight size={16} />
            </button>
          </div>
        </motion.div>
      )}

      {/* Step 3: Apply */}
      {activeStep === 3 && (
        <motion.div
          className="optimizer-step-content"
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: 20 }}
        >
          <div className="optimizer-summary">
            <h2>Your Selected Goals</h2>

            <div className="optimizer-summary-cards">
              <div className="optimizer-summary-card highlight">
                <div className="optimizer-summary-icon">
                  <Zap size={24} />
                </div>
                <div className="optimizer-summary-content">
                  <span className="optimizer-summary-label">Selected Goals</span>
                  <span className="optimizer-summary-value">
                    {selectedGoals.length}
                  </span>
                  <span className="optimizer-summary-trend">
                    Total value: {formatCurrency(selectedGoalsTotal)}
                  </span>
                </div>
              </div>

              <div className="optimizer-summary-card">
                <div className="optimizer-summary-icon" style={{ background: "#10b98120", color: "#10b981" }}>
                  <TrendingUp size={24} />
                </div>
                <div className="optimizer-summary-content">
                  <span className="optimizer-summary-label">New Monthly</span>
                  <span className="optimizer-summary-value">
                    {formatCurrency(projectedMonthlyWithSelectedGoals)}
                  </span>
                </div>
              </div>

              <div className="optimizer-summary-card">
                <div className="optimizer-summary-icon" style={{ background: "#8b5cf620", color: "#8b5cf6" }}>
                  <Calendar size={24} />
                </div>
                <div className="optimizer-summary-content">
                  <span className="optimizer-summary-label">Yearly Projection</span>
                  <span className="optimizer-summary-value">
                    {formatCurrency(projectedMonthlyWithSelectedGoals * 12)}
                  </span>
                </div>
              </div>
            </div>

            {/* Goals to Apply */}
            <div className="optimizer-changes">
              <h3>Goals to Apply</h3>
              <div className="optimizer-changes-list">
                {incomeGoals
                  .filter(g => selectedGoals.includes(g.id))
                  .map((goal) => (
                    <div key={goal.id} className="optimizer-change-item">
                      <div className="optimizer-change-info">
                        <span className="optimizer-change-category" style={{ color: '#8b5cf6' }}>
                          Income Goal
                        </span>
                        <span className="optimizer-change-description">
                          {goal.name}
                        </span>
                        {goal.strategy && (
                          <span style={{ fontSize: '0.8rem', color: 'var(--text-tertiary)', display: 'block', marginTop: '0.25rem' }}>
                            📝 {goal.strategy}
                          </span>
                        )}
                      </div>
                      <div className="optimizer-change-amounts">
                        <span className="optimizer-change-new">
                          {formatCurrency(goal.target_amount)}
                        </span>
                        <span className="optimizer-change-savings positive">
                          New income
                        </span>
                      </div>
                    </div>
                  ))}
              </div>
            </div>

            {/* Projection Chart */}
            <div className="optimizer-projection-chart">
              <h3>Income Projection (Next 12 Months)</h3>
              <div className="optimizer-chart-container">
                <ResponsiveContainer width="100%" height={200}>
                  <LineChart
                    data={Array.from({ length: 12 }, (_, i) => ({
                      month: `M${i + 1}`,
                      current: currentStats.monthlyIncome * (i + 1),
                      projected: projectedMonthlyWithSelectedGoals * (i + 1),
                    }))}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" />
                    <XAxis dataKey="month" stroke="var(--text-tertiary)" />
                    <YAxis stroke="var(--text-tertiary)" />
                    <Tooltip formatter={(value) => formatCurrency(value)} />
                    <Legend />
                    <Line
                      type="monotone"
                      dataKey="current"
                      stroke="#ef4444"
                      name="Current Path"
                      strokeDasharray="5 5"
                    />
                    <Line
                      type="monotone"
                      dataKey="projected"
                      stroke="#10b981"
                      name="With Selected Goals"
                      strokeWidth={2}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="optimizer-action">
              <button
                className="optimizer-btn-secondary"
                onClick={() => setActiveStep(2)}
              >
                Back
              </button>
              <button
                className="optimizer-btn-primary large"
                onClick={handleApplySelectedGoals}
              >
                <Target size={18} />
                Apply {selectedGoals.length} Goals
              </button>
            </div>
          </div>
        </motion.div>
      )}

      {/* Add Goal Modal */}
      <AnimatePresence>
        {showAddGoalModal && (
          <motion.div
            className="modal-overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setShowAddGoalModal(false)}
          >
            <motion.div
              className="modal-content"
              initial={{ scale: 0.9, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.9, y: 20 }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="modal-header">
                <h2>Add Income Goal</h2>
                <button
                  className="close-btn"
                  onClick={() => setShowAddGoalModal(false)}
                >
                  <X size={20} />
                </button>
              </div>

              <div className="form-group">
                <label>Goal Name <span className="required">*</span></label>
                <input
                  type="text"
                  value={newGoal.name}
                  onChange={(e) => setNewGoal({ ...newGoal, name: e.target.value })}
                  placeholder="e.g., Freelance Target, Side Business"
                  className="form-input"
                />
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label>Target Amount (ETB) <span className="required">*</span></label>
                  <input
                    type="number"
                    value={newGoal.target_amount}
                    onChange={(e) => setNewGoal({ ...newGoal, target_amount: e.target.value })}
                    min="0"
                    step="100"
                    placeholder="0"
                    className="form-input"
                  />
                </div>

                <div className="form-group">
                  <label>Target Date <span className="required">*</span></label>
                  <input
                    type="date"
                    value={newGoal.target_date}
                    onChange={(e) => setNewGoal({ ...newGoal, target_date: e.target.value })}
                    className="form-input date-input"
                  />
                </div>
              </div>

              <div className="form-group">
                <label>Category (optional)</label>
                <select
                  value={newGoal.category_id}
                  onChange={(e) => setNewGoal({ ...newGoal, category_id: e.target.value })}
                  className="form-select"
                >
                  <option value="">Select category</option>
                  {categories.map(cat => (
                    <option key={cat.id} value={cat.id}>{cat.name}</option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label>Strategy (optional)</label>
                <textarea
                  value={newGoal.strategy}
                  onChange={(e) => setNewGoal({ ...newGoal, strategy: e.target.value })}
                  rows="3"
                  placeholder="How will you achieve this goal?"
                  className="form-textarea"
                />
              </div>

              <div className="modal-actions">
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => setShowAddGoalModal(false)}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="btn-primary"
                  onClick={handleAddGoal}
                >
                  Create Goal
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Edit Goal Modal */}
      <AnimatePresence>
        {editingGoal && editingGoal.status !== 'completed' && (
          <motion.div
            className="modal-overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setEditingGoal(null)}
          >
            <motion.div
              className="modal-content"
              initial={{ scale: 0.9, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.9, y: 20 }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="modal-header">
                <h2>Edit Goal</h2>
                <button
                  className="close-btn"
                  onClick={() => setEditingGoal(null)}
                >
                  <X size={20} />
                </button>
              </div>

              <div className="form-group">
                <label>Goal Name</label>
                <input
                  type="text"
                  value={editingGoal.name}
                  onChange={(e) => setEditingGoal({ ...editingGoal, name: e.target.value })}
                  className="form-input"
                />
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label>Target Amount</label>
                  <input
                    type="number"
                    value={editingGoal.target_amount}
                    onChange={(e) => setEditingGoal({ ...editingGoal, target_amount: e.target.value })}
                    className="form-input"
                  />
                </div>

                <div className="form-group">
                  <label>Current Amount</label>
                  <input
                    type="number"
                    value={editingGoal.current_amount || 0}
                    onChange={(e) => setEditingGoal({ ...editingGoal, current_amount: e.target.value })}
                    className="form-input"
                  />
                </div>
              </div>

              <div className="form-group">
                <label>Target Date</label>
                <input
                  type="date"
                  value={editingGoal.target_date}
                  onChange={(e) => setEditingGoal({ ...editingGoal, target_date: e.target.value })}
                  className="form-input date-input"
                />
              </div>

              <div className="form-group">
                <label>Strategy</label>
                <textarea
                  value={editingGoal.strategy || ''}
                  onChange={(e) => setEditingGoal({ ...editingGoal, strategy: e.target.value })}
                  rows="3"
                  className="form-textarea"
                />
              </div>

              <div className="form-group">
                <label>Status</label>
                <select
                  value={editingGoal.status}
                  onChange={(e) => setEditingGoal({ ...editingGoal, status: e.target.value })}
                  className="form-select"
                >
                  <option value="active">Active</option>
                  <option value="paused">Paused</option>
                </select>
              </div>

              <div className="modal-actions">
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => setEditingGoal(null)}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="btn-primary"
                  onClick={handleUpdateGoal}
                >
                  Update Goal
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Delete Confirmation Modal */}
      <ConfirmationModal
        isOpen={showDeleteModal}
        onClose={() => {
          setShowDeleteModal(false);
          setGoalToDelete(null);
        }}
        onConfirm={handleDeleteGoal}
        title="Delete Goal"
        message={`Are you sure you want to delete "${goalToDelete?.name}"? This action cannot be undone.`}
        confirmText="Delete"
        cancelText="Cancel"
        type="danger"
      />

      {/* Apply Confirmation Modal */}
      <ConfirmationModal
        isOpen={showApplyModal}
        onClose={() => setShowApplyModal(false)}
        onConfirm={confirmApplyGoals}
        title="Apply Selected Goals"
        message={`This will create income entries for ${selectedGoals.length} selected goal(s). Continue?`}
        confirmText="Apply Goals"
        cancelText="Cancel"
        type="success"
      />
    </div>
  );
};

export default IncomeProjections;