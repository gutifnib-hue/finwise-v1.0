import { useAuth } from '../contexts/AuthContext';
import { PERMISSIONS } from '../constants/permissions';

const usePermission = () => {
  const { hasPermission, user } = useAuth();

  const can = (permission) => {
    if (user?.is_admin) return true;
    return hasPermission(permission);
  };

  // Dashboard Permissions
  const canViewOwnStats = () => can(PERMISSIONS.VIEW_OWN_STATS);
  const canViewFamilyStats = () => can(PERMISSIONS.VIEW_FAMILY_STATS);
  const canViewPendingApprovals = () => can(PERMISSIONS.VIEW_PENDING_APPROVALS);

  // Income Permissions
  const canAddIncomeDirect = () => can(PERMISSIONS.ADD_INCOME_DIRECT);
  const canAddIncomeRequest = () => can(PERMISSIONS.ADD_INCOME_REQUEST);
  const canAddIncome = () => canAddIncomeDirect() || canAddIncomeRequest();
  const canViewAllIncome = () => can(PERMISSIONS.VIEW_ALL_INCOME);
  const canViewOwnIncome = () => can(PERMISSIONS.VIEW_OWN_INCOME);
  const canEditOwnIncome = () => can(PERMISSIONS.EDIT_OWN_INCOME);
  const canDeleteOwnIncome = () => can(PERMISSIONS.DELETE_OWN_INCOME);
  const canManageOwnIncomeStatus = () => can(PERMISSIONS.MANAGE_OWN_INCOME_STATUS);
  const canApproveIncomeRequests = () => can(PERMISSIONS.APPROVE_INCOME_REQUESTS);

  // Expense Permissions
  const canAddExpenseDirect = () => can(PERMISSIONS.ADD_EXPENSE_DIRECT);
  const canAddExpenseRequest = () => can(PERMISSIONS.ADD_EXPENSE_REQUEST);
  const canAddExpense = () => canAddExpenseDirect() || canAddExpenseRequest();
  const canViewAllExpenses = () => can(PERMISSIONS.VIEW_ALL_EXPENSES);
  const canViewOwnExpenses = () => can(PERMISSIONS.VIEW_OWN_EXPENSES);
  const canEditOwnExpense = () => can(PERMISSIONS.EDIT_OWN_EXPENSE);
  const canDeleteOwnExpense = () => can(PERMISSIONS.DELETE_OWN_EXPENSE);
  const canManageOwnExpenseStatus = () => can(PERMISSIONS.MANAGE_OWN_EXPENSE_STATUS);
  const canApproveExpenseRequests = () => can(PERMISSIONS.APPROVE_EXPENSE_REQUESTS);

  // Savings Permissions
  const canCreateSavingsDirect = () => can(PERMISSIONS.CREATE_SAVINGS_DIRECT);
  const canCreateSavingsRequest = () => can(PERMISSIONS.CREATE_SAVINGS_REQUEST);
  const canCreateSavings = () => canCreateSavingsDirect() || canCreateSavingsRequest();
  const canViewAllSavings = () => can(PERMISSIONS.VIEW_ALL_SAVINGS);
  const canViewOwnSavings = () => can(PERMISSIONS.VIEW_OWN_SAVINGS);
  const canEditOwnSavings = () => can(PERMISSIONS.EDIT_OWN_SAVINGS);
  const canDeleteOwnSavings = () => can(PERMISSIONS.DELETE_OWN_SAVINGS);
  const canManageOwnSavingsStatus = () => can(PERMISSIONS.MANAGE_OWN_SAVINGS_STATUS);
  const canApproveSavingsRequests = () => can(PERMISSIONS.APPROVE_SAVINGS_REQUESTS);

  // Planning Permissions
  const canCreateIncomeProjection = () => can(PERMISSIONS.CREATE_INCOME_PROJECTION);
  const canViewOwnIncomeProjections = () => can(PERMISSIONS.VIEW_OWN_INCOME_PROJECTIONS);
  const canViewAllIncomeProjections = () => can(PERMISSIONS.VIEW_ALL_INCOME_PROJECTIONS);
  const canCreateExpenseProjection = () => can(PERMISSIONS.CREATE_EXPENSE_PROJECTION);
  const canViewOwnExpenseProjections = () => can(PERMISSIONS.VIEW_OWN_EXPENSE_PROJECTIONS);
  const canViewAllExpenseProjections = () => can(PERMISSIONS.VIEW_ALL_EXPENSE_PROJECTIONS);
  const canCreateSavingsProjection = () => can(PERMISSIONS.CREATE_SAVINGS_PROJECTION);
  const canApproveProjections = () => can(PERMISSIONS.APPROVE_PROJECTIONS);
  
  // Combined planning permission check
  const canViewPlanning = () => {
    return canCreateIncomeProjection() || 
           canViewOwnIncomeProjections() || 
           canViewAllIncomeProjections() || 
           canCreateExpenseProjection() || 
           canViewOwnExpenseProjections() || 
           canViewAllExpenseProjections() || 
           canCreateSavingsProjection() ||
           canApproveProjections();
  };

  // Records Permissions
  const canViewAllRecords = () => can(PERMISSIONS.VIEW_ALL_RECORDS);
  const canViewOwnRecords = () => can(PERMISSIONS.VIEW_OWN_RECORDS);
  const canViewRecords = () => canViewAllRecords() || canViewOwnRecords();
  const canAddRecord = () => can(PERMISSIONS.ADD_RECORD);
  const canEditRecord = () => can(PERMISSIONS.EDIT_RECORD);
  const canEditOwnRecord = () => can(PERMISSIONS.EDIT_OWN_RECORD);
  const canDeleteRecord = () => can(PERMISSIONS.DELETE_RECORD);
  const canDeleteOwnRecord = () => can(PERMISSIONS.DELETE_OWN_RECORD);
  const canShareRecord = () => can(PERMISSIONS.SHARE_RECORD);
  const canDownloadRecord = () => can(PERMISSIONS.DOWNLOAD_RECORD);
  const canArchiveRecord = () => can(PERMISSIONS.ARCHIVE_RECORD);

  // Export Data Permission
  const canExportData = () => can(PERMISSIONS.EXPORT_DATA);

  // Helper functions for income actions (with ownership logic)
  const canEditIncome = (income) => {
    if (user?.is_admin) return income.status === 'pending';
    if (income.status !== 'pending') return false;
    if (income.user_id === user?.id) return canEditOwnIncome();
    return false;
  };

  const canDeleteIncome = (income) => {
    if (user?.is_admin) return true;
    if (income.user_id === user?.id) return canDeleteOwnIncome();
    return false;
  };

  const canToggleIncomeStatus = (income) => {
    if (user?.is_admin) return income.status === 'approved';
    if (income.status !== 'approved') return false;
    if (income.user_id === user?.id) return canManageOwnIncomeStatus();
    return false;
  };

  // Helper functions for expense actions
  const canEditExpense = (expense) => {
    if (user?.is_admin) return expense.status === 'pending';
    if (expense.status !== 'pending') return false;
    if (expense.user_id === user?.id) return canEditOwnExpense();
    return false;
  };

  const canDeleteExpense = (expense) => {
    if (user?.is_admin) return true;
    if (expense.user_id === user?.id) return canDeleteOwnExpense();
    return false;
  };

  const canToggleExpenseStatus = (expense) => {
    if (user?.is_admin) return expense.status === 'approved';
    if (expense.status !== 'approved') return false;
    if (expense.user_id === user?.id) return canManageOwnExpenseStatus();
    return false;
  };

  // Helper functions for savings actions
  const canEditSavings = (savings) => {
    if (user?.is_admin) return savings.status === 'pending';
    if (savings.status !== 'pending') return false;
    if (savings.user_id === user?.id) return canEditOwnSavings();
    return false;
  };

  const canDeleteSavings = (savings) => {
    if (user?.is_admin) return true;
    if (savings.user_id === user?.id) return canDeleteOwnSavings();
    return false;
  };

  const canToggleSavingsStatus = (savings) => {
    if (user?.is_admin) return savings.status === 'approved';
    if (savings.status !== 'approved') return false;
    if (savings.user_id === user?.id) return canManageOwnSavingsStatus();
    return false;
  };

  return {
    // Dashboard
    canViewOwnStats,
    canViewFamilyStats,
    canViewPendingApprovals,
    
    // Income
    canAddIncomeDirect,
    canAddIncomeRequest,
    canAddIncome,
    canViewAllIncome,
    canViewOwnIncome,
    canEditOwnIncome,
    canDeleteOwnIncome,
    canManageOwnIncomeStatus,
    canApproveIncomeRequests,
    canEditIncome,
    canDeleteIncome,
    canToggleIncomeStatus,
    
    // Expense
    canAddExpenseDirect,
    canAddExpenseRequest,
    canAddExpense,
    canViewAllExpenses,
    canViewOwnExpenses,
    canEditOwnExpense,
    canDeleteOwnExpense,
    canManageOwnExpenseStatus,
    canApproveExpenseRequests,
    canEditExpense,
    canDeleteExpense,
    canToggleExpenseStatus,
    
    // Savings
    canCreateSavingsDirect,
    canCreateSavingsRequest,
    canCreateSavings,
    canViewAllSavings,
    canViewOwnSavings,
    canEditOwnSavings,
    canDeleteOwnSavings,
    canManageOwnSavingsStatus,
    canApproveSavingsRequests,
    canEditSavings,
    canDeleteSavings,
    canToggleSavingsStatus,
    
    // Planning
    canCreateIncomeProjection,
    canViewOwnIncomeProjections,
    canViewAllIncomeProjections,
    canCreateExpenseProjection,
    canViewOwnExpenseProjections,
    canViewAllExpenseProjections,
    canCreateSavingsProjection,
    canApproveProjections,
    canViewPlanning,
    
    // Records
    canViewAllRecords,
    canViewOwnRecords,
    canViewRecords,
    canAddRecord,
    canEditRecord,
    canEditOwnRecord,
    canDeleteRecord,
    canDeleteOwnRecord,
    canShareRecord,
    canDownloadRecord,
    canArchiveRecord,
    
    // Export
    canExportData,
  };
};

export default usePermission;