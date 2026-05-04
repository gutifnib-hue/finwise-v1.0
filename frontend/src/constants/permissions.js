// Permission Constants
export const PERMISSIONS = {
  // Dashboard Permissions
  VIEW_OWN_STATS: 'viewOwnStats',
  VIEW_FAMILY_STATS: 'viewFamilyStats',
  VIEW_PENDING_APPROVALS: 'viewPendingApprovals',
  
  // Income Permissions
  ADD_INCOME_DIRECT: 'addIncomeDirect',
  ADD_INCOME_REQUEST: 'addIncomeRequest',
  VIEW_ALL_INCOME: 'viewAllIncome',
  VIEW_OWN_INCOME: 'viewOwnIncome',
  EDIT_OWN_INCOME: 'editOwnIncome',
  DELETE_OWN_INCOME: 'deleteOwnIncome',
  MANAGE_OWN_INCOME_STATUS: 'manageOwnIncomeStatus',
  APPROVE_INCOME_REQUESTS: 'approveIncomeRequests',
  
  // Expense Permissions
  ADD_EXPENSE_DIRECT: 'addExpenseDirect',
  ADD_EXPENSE_REQUEST: 'addExpenseRequest',
  VIEW_ALL_EXPENSES: 'viewAllExpenses',
  VIEW_OWN_EXPENSES: 'viewOwnExpenses',
  EDIT_OWN_EXPENSE: 'editOwnExpense',
  DELETE_OWN_EXPENSE: 'deleteOwnExpense',
  MANAGE_OWN_EXPENSE_STATUS: 'manageOwnExpenseStatus',
  APPROVE_EXPENSE_REQUESTS: 'approveExpenseRequests',
  
  // Savings Permissions
  CREATE_SAVINGS_DIRECT: 'createSavingsDirect',
  CREATE_SAVINGS_REQUEST: 'createSavingsRequest',
  VIEW_ALL_SAVINGS: 'viewAllSavings',
  VIEW_OWN_SAVINGS: 'viewOwnSavings',
  EDIT_OWN_SAVINGS: 'editOwnSavings',
  DELETE_OWN_SAVINGS: 'deleteOwnSavings',
  MANAGE_OWN_SAVINGS_STATUS: 'manageOwnSavingsStatus',
  APPROVE_SAVINGS_REQUESTS: 'approveSavingsRequests',
  
  // Planning Permissions
  CREATE_INCOME_PROJECTION: 'createIncomeProjection',
  VIEW_OWN_INCOME_PROJECTIONS: 'viewOwnIncomeProjections',
  VIEW_ALL_INCOME_PROJECTIONS: 'viewAllIncomeProjections',
  CREATE_EXPENSE_PROJECTION: 'createExpenseProjection',
  VIEW_OWN_EXPENSE_PROJECTIONS: 'viewOwnExpenseProjections',
  VIEW_ALL_EXPENSE_PROJECTIONS: 'viewAllExpenseProjections',
  CREATE_SAVINGS_PROJECTION: 'createSavingsProjection',
  APPROVE_PROJECTIONS: 'approveProjections',
  
  // Records Permissions
  VIEW_ALL_RECORDS: 'viewAllRecords',
  VIEW_OWN_RECORDS: 'viewOwnRecords',
  ADD_RECORD: 'addRecord',
  EDIT_RECORD: 'editRecord',
  EDIT_OWN_RECORD: 'editOwnRecord',
  DELETE_RECORD: 'deleteRecord',
  DELETE_OWN_RECORD: 'deleteOwnRecord',
  SHARE_RECORD: 'shareRecord',
  DOWNLOAD_RECORD: 'downloadRecord',
  ARCHIVE_RECORD: 'archiveRecord',
  
};

// Permission Groups for UI
export const PERMISSION_GROUPS = {
  income: {
    name: 'Income Management',
    permissions: [
      PERMISSIONS.ADD_INCOME_DIRECT,
      PERMISSIONS.ADD_INCOME_REQUEST,
      PERMISSIONS.VIEW_ALL_INCOME,
      PERMISSIONS.VIEW_OWN_INCOME,
      PERMISSIONS.EDIT_OWN_INCOME,
      PERMISSIONS.DELETE_OWN_INCOME,
      PERMISSIONS.MANAGE_OWN_INCOME_STATUS,
      PERMISSIONS.APPROVE_INCOME_REQUESTS,
    ],
    mutuallyExclusive: [
      { group: [PERMISSIONS.ADD_INCOME_DIRECT, PERMISSIONS.ADD_INCOME_REQUEST], max: 1 }
    ]
  },
  expense: {
    name: 'Expense Management',
    permissions: [
      PERMISSIONS.ADD_EXPENSE_DIRECT,
      PERMISSIONS.ADD_EXPENSE_REQUEST,
      PERMISSIONS.VIEW_ALL_EXPENSES,
      PERMISSIONS.VIEW_OWN_EXPENSES,
      PERMISSIONS.EDIT_OWN_EXPENSE,
      PERMISSIONS.DELETE_OWN_EXPENSE,
      PERMISSIONS.MANAGE_OWN_EXPENSE_STATUS,
      PERMISSIONS.APPROVE_EXPENSE_REQUESTS,
    ],
    mutuallyExclusive: [
      { group: [PERMISSIONS.ADD_EXPENSE_DIRECT, PERMISSIONS.ADD_EXPENSE_REQUEST], max: 1 }
    ]
  },
  savings: {
    name: 'Savings Management',
    permissions: [
      PERMISSIONS.CREATE_SAVINGS_DIRECT,
      PERMISSIONS.CREATE_SAVINGS_REQUEST,
      PERMISSIONS.VIEW_ALL_SAVINGS,
      PERMISSIONS.VIEW_OWN_SAVINGS,
      PERMISSIONS.EDIT_OWN_SAVINGS,
      PERMISSIONS.DELETE_OWN_SAVINGS,
      PERMISSIONS.MANAGE_OWN_SAVINGS_STATUS,
      PERMISSIONS.APPROVE_SAVINGS_REQUESTS,
    ],
    mutuallyExclusive: [
      { group: [PERMISSIONS.CREATE_SAVINGS_DIRECT, PERMISSIONS.CREATE_SAVINGS_REQUEST], max: 1 }
    ]
  },
  dashboard: {
    name: 'Dashboard',
    permissions: [
      PERMISSIONS.VIEW_OWN_STATS,
      PERMISSIONS.VIEW_FAMILY_STATS,
      PERMISSIONS.VIEW_PENDING_APPROVALS,
    ]
  },
  planning: {
    name: 'Financial Planning',
    permissions: [
      PERMISSIONS.CREATE_INCOME_PROJECTION,
      PERMISSIONS.VIEW_OWN_INCOME_PROJECTIONS,
      PERMISSIONS.VIEW_ALL_INCOME_PROJECTIONS,
      PERMISSIONS.CREATE_EXPENSE_PROJECTION,
      PERMISSIONS.VIEW_OWN_EXPENSE_PROJECTIONS,
      PERMISSIONS.VIEW_ALL_EXPENSE_PROJECTIONS,
      PERMISSIONS.CREATE_SAVINGS_PROJECTION,
      PERMISSIONS.APPROVE_PROJECTIONS,
    ]
  },
  records: {
    name: 'Record Keeping',
    permissions: [
      PERMISSIONS.VIEW_ALL_RECORDS,
      PERMISSIONS.VIEW_OWN_RECORDS,
      PERMISSIONS.ADD_RECORD,
      PERMISSIONS.EDIT_RECORD,
      PERMISSIONS.EDIT_OWN_RECORD,
      PERMISSIONS.DELETE_RECORD,
      PERMISSIONS.DELETE_OWN_RECORD,
      PERMISSIONS.SHARE_RECORD,
      PERMISSIONS.DOWNLOAD_RECORD,
      PERMISSIONS.ARCHIVE_RECORD,
    ]
  },
};