import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  TrendingDown,
  Calendar,
  Wallet,
  Zap,
  X,
  Plus,
  ChevronDown,
  ChevronUp,
  Edit,
  Trash2,
  CheckCircle,
  AlertCircle,
  RefreshCw,
  PiggyBank,
  TrendingUp,
  Save,
  ChevronRight,
  Clock
} from "lucide-react";
import {
  AreaChart,
  Area,
  ResponsiveContainer,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  LineChart,
  Line,
  Legend
} from "recharts";
import { useAuth } from "../../../contexts/AuthContext";
import usePermission from "../../../hooks/usePermission";
import toast from "react-hot-toast";
import ConfirmationModal from "../../components/ConfirmationModal";
const ExpenseProjections = () => {
  const { user, token } = useAuth();
  const {
    canCreateExpenseProjection,
    canViewOwnExpenseProjections,
    canViewAllExpenseProjections
  } = usePermission();

  const isAdmin = user?.is_admin;
  const canCreate = canCreateExpenseProjection() || isAdmin;

  const [loading, setLoading] = useState(true);
  const [expenseData, setExpenseData] = useState([]);
  const [monthlyStats, setMonthlyStats] = useState([]);
  const [categories, setCategories] = useState([]);
  
  const [showApplyModal, setShowApplyModal] = useState(false);
  const [activeStep, setActiveStep] = useState(1);
  const [adjustments, setAdjustments] = useState([]);
  const [totalSavings, setTotalSavings] = useState(0);
  const [newMonthlyExpenses, setNewMonthlyExpenses] = useState(0);
  const [expandedCategories, setExpandedCategories] = useState({});
  const [bulkPresetActive, setBulkPresetActive] = useState(null);
  const [selectedCount, setSelectedCount] = useState(0);

  const [currentStats, setCurrentStats] = useState({
    monthlyExpenses: 0,
    avgMonthly: 0,
    ytdExpenses: 0,
    projectedYearly: 0
  });

  useEffect(() => {
    fetchAllData();
  }, []);

  const fetchAllData = async () => {
    setLoading(true);
    try {
      await Promise.all([fetchExpenseData(), fetchCategories()]);
    } catch (error) {
      console.error('Error fetching data:', error);
      toast.error('Failed to load data');
    } finally {
      setLoading(false);
    }
  };

 const fetchExpenseData = async () => {
  try {
    const token = localStorage.getItem("token");
    if (!token) return;

    const response = await fetch("http://localhost:5000/api/expenses", {
      headers: { Authorization: `Bearer ${token}` },
    });

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    const data = await response.json();
    // The response structure is { success: true, expenses: [...] }
    const expenses = data.expenses || [];
    setExpenseData(expenses);
    generateAdjustments(expenses);
    calculateStats(expenses);
    calculateMonthlyStats(expenses);
  } catch (error) {
    console.error("Error fetching expenses:", error);
    toast.error("Failed to load expense data");
  }
};

  const fetchCategories = async () => {
    try {
      const response = await fetch("http://localhost:5000/api/categories?type=expense", {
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

  const generateAdjustments = (expenses) => {
    const categoriesMap = {};
    
    expenses
      .filter(exp => exp.status === 'active')
      .forEach(exp => {
        if (!exp || !exp.category_name) return;
        
        if (!categoriesMap[exp.category_name]) {
          categoriesMap[exp.category_name] = {
            category: exp.category_name,
            color: exp.category_color || '#ef4444',
            items: [],
            total: 0
          };
        }
        
        categoriesMap[exp.category_name].items.push({
          id: exp.id,
          description: exp.description,
          amount: parseFloat(exp.amount) || 0,
          originalAmount: parseFloat(exp.amount) || 0,
          reducedAmount: parseFloat(exp.amount) || 0,
          selected: false,
          category: exp.category_name,
          color: exp.category_color || '#ef4444',
          date: exp.date,
          status: exp.status
        });
        
        categoriesMap[exp.category_name].total += parseFloat(exp.amount) || 0;
      });

    const allAdjustments = Object.values(categoriesMap)
      .flatMap(cat => cat.items)
      .sort((a, b) => b.amount - a.amount);

    setAdjustments(allAdjustments);
    calculateTotalSavings(allAdjustments);
  };

  const calculateStats = (expenses) => {
    const now = new Date();
    const currentMonth = now.getMonth();
    const currentYear = now.getFullYear();

    const monthlyExpenses = expenses
      .filter((t) => t.status === 'active' && new Date(t.date).getMonth() === currentMonth && new Date(t.date).getFullYear() === currentYear)
      .reduce((sum, t) => sum + (parseFloat(t.amount) || 0), 0);

    let totalLast6Months = 0;
    let monthsCount = 0;
    for (let i = 0; i < 6; i++) {
      const date = new Date(currentYear, currentMonth - i, 1);
      const monthTotal = expenses
        .filter((t) => t.status === 'active' && new Date(t.date).getMonth() === date.getMonth() && new Date(t.date).getFullYear() === date.getFullYear())
        .reduce((sum, t) => sum + (parseFloat(t.amount) || 0), 0);
      totalLast6Months += monthTotal;
      monthsCount++;
    }
    const avgMonthly = monthsCount > 0 ? totalLast6Months / monthsCount : 0;

    const ytdExpenses = expenses
      .filter((t) => t.status === 'active' && new Date(t.date).getFullYear() === currentYear)
      .reduce((sum, t) => sum + (parseFloat(t.amount) || 0), 0);

    setCurrentStats({
      monthlyExpenses,
      avgMonthly,
      ytdExpenses,
      projectedYearly: monthlyExpenses * 12
    });

    setNewMonthlyExpenses(monthlyExpenses);
  };

  const calculateMonthlyStats = (expenses) => {
    const stats = [];
    const now = new Date();

    for (let i = 11; i >= 0; i--) {
      const date = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const monthStr = date.toLocaleDateString("en-US", { month: "short" });
      const year = date.getFullYear();
      const month = date.getMonth();

      const monthExpenses = expenses
        .filter((t) => t.status === 'active' && new Date(t.date).getMonth() === month && new Date(t.date).getFullYear() === year)
        .reduce((sum, t) => sum + (parseFloat(t.amount) || 0), 0);

      stats.push({ month: monthStr, expenses: monthExpenses });
    }

    setMonthlyStats(stats);
  };

  const handleManualAdjustment = (id, newAmount) => {
    const updated = adjustments.map((a) =>
      a.id === id ? { ...a, reducedAmount: Math.max(0, Math.min(a.originalAmount, parseFloat(newAmount) || 0)) } : a
    );
    setAdjustments(updated);
    calculateTotalSavings(updated);
  };

  const toggleCategory = (category) => {
    setExpandedCategories((prev) => ({ ...prev, [category]: !prev[category] }));
  };

  const calculateTotalSavings = (adj) => {
    const selected = adj.filter((a) => a.selected);
    const totalOriginal = selected.reduce((sum, a) => sum + a.originalAmount, 0);
    const totalReduced = selected.reduce((sum, a) => sum + a.reducedAmount, 0);
    const savings = totalOriginal - totalReduced;

    setTotalSavings(savings);
    setNewMonthlyExpenses(currentStats.monthlyExpenses - savings);
    setSelectedCount(selected.length);
  };

  const handleToggleItem = (id) => {
    const updated = adjustments.map((a) => (a.id === id ? { ...a, selected: !a.selected } : a));
    setAdjustments(updated);
    calculateTotalSavings(updated);
  };

  const handleSelectAll = () => {
    const updated = adjustments.map((a) => ({ ...a, selected: true }));
    setAdjustments(updated);
    calculateTotalSavings(updated);
    toast.success(`All ${updated.length} expenses selected`);
  };

  const handleDeselectAll = () => {
    const updated = adjustments.map((a) => ({ ...a, selected: false }));
    setAdjustments(updated);
    calculateTotalSavings(updated);
    toast.success('All expenses deselected');
  };

  const applyPresetToItem = (id, reductionPercent) => {
    const item = adjustments.find((a) => a.id === id);
    if (!item) return;

    const reductionFactor = reductionPercent / 100;
    const newAmount = Math.round(item.originalAmount * (1 - reductionFactor));

    const updated = adjustments.map((a) => (a.id === id ? { ...a, reducedAmount: newAmount } : a));
    setAdjustments(updated);
    calculateTotalSavings(updated);

    toast.success(`${reductionPercent}% reduction applied: ${formatCurrency(item.originalAmount)} → ${formatCurrency(newAmount)}`);
  };

  const applyPresetToSelected = (reductionPercent) => {
    const selectedItems = adjustments.filter((a) => a.selected);

    if (selectedItems.length === 0) {
      toast.error("Please select at least one expense first");
      return;
    }

    const reductionFactor = reductionPercent / 100;
    const updated = adjustments.map((a) => {
      if (a.selected) {
        const newAmount = Math.round(a.originalAmount * (1 - reductionFactor));
        return { ...a, reducedAmount: newAmount };
      }
      return a;
    });

    setAdjustments(updated);
    calculateTotalSavings(updated);
    setBulkPresetActive(reductionPercent);

    const totalSelectedSavings = selectedItems.reduce((sum, item) => {
      const newAmount = Math.round(item.originalAmount * (1 - reductionFactor));
      return sum + (item.originalAmount - newAmount);
    }, 0);

    toast.success(`${reductionPercent}% applied to ${selectedItems.length} items. Total savings: ${formatCurrency(totalSelectedSavings)}/month`);
  };

  const handleApplyOptimization = async () => {
    const selectedItems = adjustments.filter(a => a.selected && a.reducedAmount < a.originalAmount);
    if (selectedItems.length === 0) {
      toast.error('No changes to apply');
      return;
    }
    setShowApplyModal(true);
  };

  const confirmApplyOptimization = async () => {
    try {
      let updatedCount = 0;

      for (const item of adjustments.filter(a => a.selected && a.reducedAmount < a.originalAmount)) {
        const response = await fetch(`http://localhost:5000/api/transactions/${item.id}`, {
          method: 'PUT',
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            amount: item.reducedAmount,
            description: item.description,
            date: item.date
          })
        });

        if (response.ok) updatedCount++;
      }

      toast.success(`✅ Successfully updated ${updatedCount} expenses!`);
      setShowApplyModal(false);
      await fetchExpenseData();
      handleDeselectAll();
      setActiveStep(1);
    } catch (error) {
      console.error('Error applying optimization:', error);
      toast.error('Failed to apply changes');
    }
  };

  const formatCurrency = (amount) => {
    const num = parseFloat(amount) || 0;
    return new Intl.NumberFormat("en-US", { style: "currency", currency: "ETB", minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(num);
  };

  const groupedAdjustments = adjustments.reduce((acc, item) => {
    if (!acc[item.category]) {
      acc[item.category] = { category: item.category, color: item.color, items: [], total: 0 };
    }
    acc[item.category].items.push(item);
    acc[item.category].total += item.originalAmount;
    return acc;
  }, {});

  if (loading) {
    return (
      <div className="optimizer-loading">
        <div className="optimizer-loading-spinner"></div>
        <p>Loading your expense data...</p>
      </div>
    );
  }

  const projectedMonthlySavings = currentStats.monthlyExpenses - newMonthlyExpenses;

  return (
    <div className="optimizer-container">
      <div className="optimizer-header">
        <div className="optimizer-title-section" style={{ width: '100%', textAlign: 'center' }}>
          <h1>Expense Optimizer</h1>
          <p>Reduce your expenses and save more money</p>
        </div>
        <div className="optimizer-badge" style={{ marginLeft: 'auto' }}>
          <PiggyBank size={16} />
          <span>Potential Savings: {formatCurrency(totalSavings)}</span>
        </div>
      </div>

      <div className="optimizer-steps">
        <div className={`optimizer-step ${activeStep >= 1 ? "active" : ""}`} onClick={() => setActiveStep(1)}>
          <div className="optimizer-step-number">1</div>
          <div className="optimizer-step-info"><span className="optimizer-step-label">ANALYZE</span><span className="optimizer-step-desc">Current spending</span></div>
        </div>
        <div className="optimizer-step-connector"></div>
        <div className={`optimizer-step ${activeStep >= 2 ? "active" : ""}`} onClick={() => setActiveStep(2)}>
          <div className="optimizer-step-number">2</div>
          <div className="optimizer-step-info"><span className="optimizer-step-label">OPTIMIZE</span><span className="optimizer-step-desc">Reduce expenses</span></div>
        </div>
        <div className="optimizer-step-connector"></div>
        <div className={`optimizer-step ${activeStep >= 3 ? "active" : ""}`} onClick={() => setActiveStep(3)}>
          <div className="optimizer-step-number">3</div>
          <div className="optimizer-step-info"><span className="optimizer-step-label">APPLY</span><span className="optimizer-step-desc">Save changes</span></div>
        </div>
      </div>

      {activeStep === 1 && (
        <motion.div className="optimizer-step-content" initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 20 }}>
          <div className="optimizer-stats-grid">
            <div className="optimizer-stat-card"><div className="optimizer-stat-icon" style={{ background: "#ef444420", color: "#ef4444" }}><TrendingDown size={24} /></div><div className="optimizer-stat-content"><span className="optimizer-stat-label">Monthly Expenses</span><span className="optimizer-stat-value">{formatCurrency(currentStats.monthlyExpenses)}</span></div></div>
            <div className="optimizer-stat-card"><div className="optimizer-stat-icon" style={{ background: "#f59e0b20", color: "#f59e0b" }}><Wallet size={24} /></div><div className="optimizer-stat-content"><span className="optimizer-stat-label">Average Monthly</span><span className="optimizer-stat-value">{formatCurrency(currentStats.avgMonthly)}</span></div></div>
            <div className="optimizer-stat-card highlight"><div className="optimizer-stat-icon" style={{ background: "#10b98120", color: "#10b981" }}><PiggyBank size={24} /></div><div className="optimizer-stat-content"><span className="optimizer-stat-label">Yearly Total</span><span className="optimizer-stat-value">{formatCurrency(currentStats.projectedYearly)}</span><span className="optimizer-stat-trend">{adjustments.length} expenses available</span></div></div>
          </div>

          <div className="optimizer-chart-card">
            <h3>Expense Trend (Last 12 Months)</h3>
            <div className="optimizer-chart-container">
              <ResponsiveContainer width="100%" height={250}>
                <AreaChart data={monthlyStats}>
                  <defs><linearGradient id="expenseGradient" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#ef4444" stopOpacity={0.3}/><stop offset="95%" stopColor="#ef4444" stopOpacity={0}/></linearGradient></defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" />
                  <XAxis dataKey="month" stroke="var(--text-tertiary)" />
                  <YAxis stroke="var(--text-tertiary)" />
                  <Tooltip formatter={(value) => formatCurrency(value)} />
                  <Area type="monotone" dataKey="expenses" stroke="#ef4444" fill="url(#expenseGradient)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="optimizer-action">
            <button className="optimizer-btn-primary" onClick={() => setActiveStep(2)}>Find Savings Opportunities <ChevronRight size={16} /></button>
          </div>
        </motion.div>
      )}

      {activeStep === 2 && (
        <motion.div className="optimizer-step-content" initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 20 }}>
          <div className="optimizer-presets">
            <div className="optimizer-presets-header">
              <span className="optimizer-presets-label">Quick presets:</span>
              {selectedCount > 0 && <span className="optimizer-selection-badge">{selectedCount} items selected</span>}
            </div>
            <div className="optimizer-presets-buttons">
              <button className={`optimizer-preset-btn ${bulkPresetActive === 10 ? 'active' : ''}`} onClick={() => applyPresetToSelected(10)} disabled={selectedCount === 0}>Minimal (10%)</button>
              <button className={`optimizer-preset-btn ${bulkPresetActive === 30 ? 'active' : ''}`} onClick={() => applyPresetToSelected(30)} disabled={selectedCount === 0}>Moderate (30%)</button>
              <button className={`optimizer-preset-btn ${bulkPresetActive === 50 ? 'active' : ''}`} onClick={() => applyPresetToSelected(50)} disabled={selectedCount === 0}>Aggressive (50%)</button>
            </div>
          </div>

          <div className="optimizer-categories-header">
            <h3>Adjust Your Expenses</h3>
            <div className="optimizer-categories-actions"><button onClick={handleSelectAll}>Select All</button><button onClick={handleDeselectAll}>Deselect All</button></div>
          </div>

          <div className="optimizer-categories">
            {Object.entries(groupedAdjustments).map(([category, group]) => (
              <div key={category} className="optimizer-category">
                <div className="optimizer-category-header" onClick={() => toggleCategory(category)}>
                  <div className="optimizer-category-title"><span className="optimizer-category-dot" style={{ background: group.color }}></span><span className="optimizer-category-name">{category}</span><span className="optimizer-category-total">{formatCurrency(group.total)}</span></div>
                  <button className="optimizer-category-toggle">{expandedCategories[category] ? <ChevronUp size={18} /> : <ChevronDown size={18} />}</button>
                </div>
                {expandedCategories[category] && (
                  <div className="optimizer-category-items">
                    {group.items.map(item => (
                      <div key={item.id} className="optimizer-item">
                        <div className="optimizer-item-check"><input type="checkbox" checked={item.selected} onChange={() => handleToggleItem(item.id)} /></div>
                        <div className="optimizer-item-info"><span className="optimizer-item-description">{item.description}</span><span className="optimizer-item-category">{item.date && new Date(item.date).toLocaleDateString()}</span></div>
                        <div className="optimizer-item-controls">
                          <div className="optimizer-item-amounts">
                            <span className="optimizer-item-original">{formatCurrency(item.originalAmount)}</span>
                            <span className="optimizer-item-arrow">→</span>
                            <input type="number" className="optimizer-item-input" value={item.reducedAmount} onChange={(e) => handleManualAdjustment(item.id, e.target.value)} min="0" max={item.originalAmount} step="10" disabled={!item.selected} />
                          </div>
                          {item.selected && (
                            <div className="optimizer-item-presets">
                              <button className="optimizer-item-preset-btn" onClick={() => applyPresetToItem(item.id, 10)}>-10%</button>
                              <button className="optimizer-item-preset-btn" onClick={() => applyPresetToItem(item.id, 30)}>-30%</button>
                              <button className="optimizer-item-preset-btn" onClick={() => applyPresetToItem(item.id, 50)}>-50%</button>
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>

          <div className="optimizer-impact-preview">
            <h3><Zap size={18} /> Live Impact Preview</h3>
            <div className="optimizer-impact-stats">
              <div className="optimizer-impact-stat"><span className="optimizer-impact-label">Monthly Expenses</span><div className="optimizer-impact-value"><span className="optimizer-impact-old">{formatCurrency(currentStats.monthlyExpenses)}</span><span className="optimizer-impact-arrow">→</span><span className="optimizer-impact-new highlight">{formatCurrency(newMonthlyExpenses)}</span></div><span className="optimizer-impact-diff positive">Save {formatCurrency(projectedMonthlySavings)}/month</span></div>
              <div className="optimizer-impact-stat"><span className="optimizer-impact-label">Selected Items</span><div className="optimizer-impact-value"><span className="optimizer-impact-new highlight">{selectedCount} of {adjustments.length}</span></div></div>
              <div className="optimizer-impact-stat"><span className="optimizer-impact-label">Yearly Savings</span><span className="optimizer-impact-new highlight">{formatCurrency(projectedMonthlySavings * 12)}</span></div>
            </div>
          </div>

          <div className="optimizer-action">
            <button className="optimizer-btn-secondary" onClick={() => setActiveStep(1)}>Back</button>
            <button className="optimizer-btn-primary" onClick={() => setActiveStep(3)} disabled={selectedCount === 0 || totalSavings <= 0}>Review Changes <ChevronRight size={16} /></button>
          </div>
        </motion.div>
      )}

      {activeStep === 3 && (
        <motion.div className="optimizer-step-content" initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 20 }}>
          <div className="optimizer-summary">
            <h2>Your Optimization Summary</h2>
            <div className="optimizer-summary-cards">
              <div className="optimizer-summary-card highlight"><div className="optimizer-summary-icon"><Zap size={24} /></div><div className="optimizer-summary-content"><span className="optimizer-summary-label">Monthly Savings</span><span className="optimizer-summary-value">{formatCurrency(totalSavings)}</span><span className="optimizer-summary-trend">{((totalSavings / currentStats.monthlyExpenses) * 100).toFixed(1)}% reduction</span></div></div>
              <div className="optimizer-summary-card"><div className="optimizer-summary-icon" style={{ background: "#10b98120", color: "#10b981" }}><Clock size={24} /></div><div className="optimizer-summary-content"><span className="optimizer-summary-label">6-Month Savings</span><span className="optimizer-summary-value">{formatCurrency(totalSavings * 6)}</span></div></div>
              <div className="optimizer-summary-card"><div className="optimizer-summary-icon" style={{ background: "#8b5cf620", color: "#8b5cf6" }}><Calendar size={24} /></div><div className="optimizer-summary-content"><span className="optimizer-summary-label">Yearly Savings</span><span className="optimizer-summary-value">{formatCurrency(totalSavings * 12)}</span></div></div>
            </div>

            <div className="optimizer-changes">
              <h3>Changes to Apply</h3>
              <div className="optimizer-changes-list">
                {adjustments.filter(a => a.selected && a.reducedAmount < a.originalAmount).map((item) => (
                  <div key={item.id} className="optimizer-change-item">
                    <div className="optimizer-change-info"><span className="optimizer-change-category" style={{ color: item.color }}>{item.category}</span><span className="optimizer-change-description">{item.description}</span></div>
                    <div className="optimizer-change-amounts"><span className="optimizer-change-old">{formatCurrency(item.originalAmount)}</span><span className="optimizer-change-arrow">→</span><span className="optimizer-change-new">{formatCurrency(item.reducedAmount)}</span><span className="optimizer-change-savings positive">-{formatCurrency(item.originalAmount - item.reducedAmount)}</span></div>
                  </div>
                ))}
              </div>
            </div>

            <div className="optimizer-projection-chart">
              <h3>Expense Projection (Next 12 Months)</h3>
              <div className="optimizer-chart-container">
                <ResponsiveContainer width="100%" height={200}>
                  <LineChart data={Array.from({ length: 12 }, (_, i) => ({ month: `M${i + 1}`, current: currentStats.monthlyExpenses * (i + 1), optimized: newMonthlyExpenses * (i + 1) }))}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" />
                    <XAxis dataKey="month" stroke="var(--text-tertiary)" />
                    <YAxis stroke="var(--text-tertiary)" />
                    <Tooltip formatter={(value) => formatCurrency(value)} />
                    <Legend />
                    <Line type="monotone" dataKey="current" stroke="#ef4444" name="Current Path" strokeDasharray="5 5" />
                    <Line type="monotone" dataKey="optimized" stroke="#10b981" name="Optimized Path" strokeWidth={2} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="optimizer-action">
              <button className="optimizer-btn-secondary" onClick={() => setActiveStep(2)}>Back</button>
              <button className="optimizer-btn-primary large" onClick={handleApplyOptimization}>Apply & Save {formatCurrency(totalSavings)}/Month</button>
            </div>
          </div>
        </motion.div>
      )}

      <ConfirmationModal isOpen={showApplyModal} onClose={() => setShowApplyModal(false)} onConfirm={confirmApplyOptimization} title="Apply Expense Optimization" message={`This will update ${adjustments.filter(a => a.selected && a.reducedAmount < a.originalAmount).length} expenses with the new reduced amounts. Continue?`} confirmText="Apply Changes" cancelText="Cancel" type="success" />
    </div>
  );
};

export default ExpenseProjections;