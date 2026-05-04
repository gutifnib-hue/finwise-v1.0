import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  TrendingUp,
  TrendingDown,
  PiggyBank,
  AlertTriangle
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import usePermission from '../../hooks/usePermission';
import IncomeProjections from './components/IncomeProjections.jsx';
import ExpenseProjections from './components/ExpenseProjections.jsx';
import SavingsOptimizer from './components/SavingsOptimizer.jsx';
import './Planning.css';

const Planning = () => {
  const { user, loading: authLoading } = useAuth();
  const {
    canCreateIncomeProjection,
    canViewOwnIncomeProjections,
    canViewAllIncomeProjections,
    canCreateExpenseProjection,
    canViewOwnExpenseProjections,
    canViewAllExpenseProjections,
    canCreateSavingsProjection,
    canViewOwnSavings,
    canViewAllSavings
  } = usePermission();

  const [permissionsLoaded, setPermissionsLoaded] = useState(false);
  const [activeTab, setActiveTab] = useState('income');

  // Wait for permissions to load
  useEffect(() => {
    const timer = setTimeout(() => {
      setPermissionsLoaded(true);
    }, 500);
    return () => clearTimeout(timer);
  }, []);

  // Check if user can access each tab
  const canAccessIncome = (canCreateIncomeProjection() || canViewOwnIncomeProjections() || canViewAllIncomeProjections() || user?.is_admin) && permissionsLoaded;
  const canAccessExpense = (canCreateExpenseProjection() || canViewOwnExpenseProjections() || canViewAllExpenseProjections() || user?.is_admin) && permissionsLoaded;
  const canAccessSavings = (canCreateSavingsProjection() || canViewOwnSavings() || canViewAllSavings() || user?.is_admin) && permissionsLoaded;
  const canAccessAnyTab = canAccessIncome || canAccessExpense || canAccessSavings;

  // Set first available tab
  useEffect(() => {
    if (permissionsLoaded && !canAccessAnyTab) return;
    if (permissionsLoaded && !canAccessIncome && activeTab === 'income') {
      if (canAccessExpense) setActiveTab('expense');
      else if (canAccessSavings) setActiveTab('savings');
    }
  }, [permissionsLoaded, canAccessIncome, canAccessExpense, canAccessSavings, activeTab]);

  // Loading state
  if (authLoading || !permissionsLoaded) {
    return (
      <div className="planning-loading">
        <div className="planning-loading-spinner"></div>
        <p>Loading Planning...</p>
      </div>
    );
  }

  // Access denied
  if (!canAccessAnyTab) {
    return (
      <div className="min-h-[400px] flex items-center justify-center">
        <div className="text-center">
          <AlertTriangle size={48} className="mx-auto text-red-500 mb-4" />
          <h2 className="text-xl font-semibold mb-2">Access Denied</h2>
          <p className="text-gray-500">You don't have permission to access the Planning page</p>
        </div>
      </div>
    );
  }

  return (
    <div className="planning-container">
      {/* Header */}
      <div className="planning-header">
        <div>
          <h1 className="planning-title">Financial Planning</h1>
          <p className="planning-subtitle">Plan your income, optimize expenses, and track savings goals</p>
        </div>
      </div>

      {/* Tabs - Only show tabs user has permission for */}
      <div className="planning-tabs">
        {canAccessIncome && (
          <button 
            className={`planning-tab ${activeTab === 'income' ? 'active' : ''}`}
            onClick={() => setActiveTab('income')}
          >
            <TrendingUp size={16} />
            Income Projections
          </button>
        )}
        {canAccessExpense && (
          <button 
            className={`planning-tab ${activeTab === 'expense' ? 'active' : ''}`}
            onClick={() => setActiveTab('expense')}
          >
            <TrendingDown size={16} />
            Expense Optimizer
          </button>
        )}
        {canAccessSavings && (
          <button 
            className={`planning-tab ${activeTab === 'savings' ? 'active' : ''}`}
            onClick={() => setActiveTab('savings')}
          >
            <PiggyBank size={16} />
            Savings Goals
          </button>
        )}
      </div>

      {/* Tab Content */}
      <AnimatePresence mode="wait">
        {activeTab === 'income' && canAccessIncome && (
          <motion.div
            key="income"
            className="planning-content"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            transition={{ duration: 0.3 }}
          >
            <IncomeProjections />
          </motion.div>
        )}

        {activeTab === 'expense' && canAccessExpense && (
          <motion.div
            key="expense"
            className="planning-content"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            transition={{ duration: 0.3 }}
          >
            <ExpenseProjections />
          </motion.div>
        )}

        {activeTab === 'savings' && canAccessSavings && (
          <motion.div
            key="savings"
            className="planning-content"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            transition={{ duration: 0.3 }}
          >
            <SavingsOptimizer />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default Planning;