const supabase = require('../utils/supabaseClient');

// Get all expenses based on permissions
const getExpenses = async (req, res) => {
  try {
    const userId = req.user.id;
    const householdId = req.user.household_id;
    const isAdmin = req.user.is_admin;
    
    let query = supabase
      .from('expenses')
      .select(`
        *,
        category:categories(id, name),
        user:users(id, full_name, email)
      `)
      .eq('household_id', householdId);
    
    if (!isAdmin) {
      const { data: userRole } = await supabase
        .from('users')
        .select('role_id')
        .eq('id', userId)
        .single();
      
      if (userRole?.role_id) {
        const { data: permissions } = await supabase
          .from('role_permissions')
          .select('permissions(name)')
          .eq('role_id', userRole.role_id);
        
        const canViewAll = permissions?.some(p => p.permissions?.name === 'viewAllExpenses');
        
        if (!canViewAll) {
          query = query.eq('user_id', userId);
        }
      } else {
        query = query.eq('user_id', userId);
      }
    }
    
    const { data: expenses, error } = await query.order('transaction_date', { ascending: false });
    
    if (error) throw error;
    
    const transformedExpenses = expenses.map(expense => ({
      ...expense,
      date: expense.transaction_date,
      category_id: expense.category_id,
      category: expense.category
    }));
    
    res.json({ success: true, expenses: transformedExpenses });
  } catch (error) {
    console.error('Get expenses error:', error);
    res.status(500).json({ error: error.message });
  }
};

// Get single expense
const getExpenseById = async (req, res) => {
  try {
    const { id } = req.params;
    const householdId = req.user.household_id;
    
    const { data: expense, error } = await supabase
      .from('expenses')
      .select(`
        *,
        category:categories(id, name),
        user:users(id, full_name, email)
      `)
      .eq('id', id)
      .eq('household_id', householdId)
      .single();
    
    if (error) throw error;
    if (!expense) {
      return res.status(404).json({ error: 'Expense not found' });
    }
    
    const transformedExpense = {
      ...expense,
      date: expense.transaction_date
    };
    
    res.json({ success: true, expense: transformedExpense });
  } catch (error) {
    console.error('Get expense error:', error);
    res.status(500).json({ error: error.message });
  }
};

// Create expense
const createExpense = async (req, res) => {
  try {
    const {
      description, amount, category_id, date, priority, notes,
      is_recurring, recurring_frequency, recurring_start_date,
      recurring_end_date, auto_add, send_reminder
    } = req.body;
    
    const userId = req.user.id;
    const householdId = req.user.household_id;
    const isAdmin = req.user.is_admin;
    
    // Get user's full name from database
    const { data: userData, error: userError } = await supabase
      .from('users')
      .select('full_name')
      .eq('id', userId)
      .single();
    
    const userName = userData?.full_name || 'Unknown';
    
    console.log('=== CREATE EXPENSE ===');
    console.log('User ID:', userId);
    console.log('User Name:', userName);
    console.log('Is Admin:', isAdmin);
    console.log('Expense:', { description, amount, category_id });
    
    if (!description || !amount || !category_id) {
      return res.status(400).json({ error: 'Description, amount, and category are required' });
    }
    
    // Validate category exists
    const { data: category, error: categoryError } = await supabase
      .from('categories')
      .select('id, name')
      .eq('id', category_id)
      .eq('household_id', householdId)
      .single();
    
    if (categoryError || !category) {
      console.error('Category validation error:', categoryError);
      return res.status(400).json({ error: 'Invalid category selected' });
    }
    
    let transactionDate = date;
    if (!transactionDate || transactionDate === '') {
      transactionDate = new Date().toISOString().split('T')[0];
    }
    
    let canAddDirect = isAdmin;
    
    if (!isAdmin) {
      const { data: userRole } = await supabase
        .from('users')
        .select('role_id')
        .eq('id', userId)
        .single();
      
      if (userRole?.role_id) {
        const { data: permissions } = await supabase
          .from('role_permissions')
          .select('permissions(name)')
          .eq('role_id', userRole.role_id);
        
        canAddDirect = permissions?.some(p => p.permissions?.name === 'addExpenseDirect');
      }
    }
    
    const status = canAddDirect ? 'approved' : 'pending';
    
    const insertData = {
      user_id: userId,
      household_id: householdId,
      description: description.trim(),
      amount: parseFloat(amount),
      category_id: category_id,
      transaction_date: transactionDate,
      priority: priority || 3,
      notes: notes || null,
      is_recurring: is_recurring || false,
      recurring_frequency: is_recurring ? recurring_frequency : null,
      recurring_start_date: is_recurring && recurring_start_date ? recurring_start_date : null,
      recurring_end_date: is_recurring && recurring_end_date ? recurring_end_date : null,
      auto_add: is_recurring ? (auto_add || false) : false,
      send_reminder: is_recurring ? (send_reminder || false) : false,
      status,
      active: true
    };
    
    const { data: expense, error } = await supabase
      .from('expenses')
      .insert(insertData)
      .select()
      .single();
    
    if (error) {
      console.error('Insert error:', error);
      return res.status(500).json({ error: error.message });
    }
    
    // Send notification to the user who added the expense
    if (status === 'approved') {
      await supabase
        .from('notifications')
        .insert({
          user_id: userId,
          title: 'Expense Added',
          message: `You added ${amount} ETB for ${description} to ${category.name}.`,
          type: 'success',
          metadata: { expense_id: expense.id, amount, description, category: category.name }
        });
      
      if (is_recurring) {
        await supabase
          .from('notifications')
          .insert({
            user_id: userId,
            title: 'Recurring Expense Set',
            message: `Your expense "${description}" is now recurring (${recurring_frequency}).`,
            type: 'info',
            metadata: { expense_id: expense.id, frequency: recurring_frequency }
          });
      }
    }
    
    // Send notification to admin if pending
    if (status === 'pending') {
      const { data: admins } = await supabase
        .from('users')
        .select('id')
        .eq('household_id', householdId)
        .eq('is_admin', true);
      
      for (const admin of admins) {
        await supabase
          .from('notifications')
          .insert({
            user_id: admin.id,
            title: 'New Expense Request',
            message: `${userName} requested to add ${amount} ETB for ${description}.`,
            type: 'approval',
            metadata: { expense_id: expense.id, amount, description, requester: userName }
          });
      }
    }
    
    const transformedExpense = {
      ...expense,
      date: expense.transaction_date
    };
    
    res.status(201).json({
      success: true,
      message: status === 'approved' ? 'Expense added successfully' : 'Expense request submitted for approval',
      expense: transformedExpense
    });
  } catch (error) {
    console.error('Create expense error:', error);
    res.status(500).json({ error: error.message });
  }
};

// Update expense
const updateExpense = async (req, res) => {
  try {
    const { id } = req.params;
    const {
      description, amount, category_id, date, priority, notes,
      is_recurring, recurring_frequency, recurring_start_date,
      recurring_end_date, auto_add, send_reminder
    } = req.body;
    
    const userId = req.user.id;
    const householdId = req.user.household_id;
    const isAdmin = req.user.is_admin;
    
    console.log('=== UPDATE EXPENSE ===');
    console.log('Expense ID:', id);
    console.log('User ID:', userId);
    console.log('Is Admin:', isAdmin);
    
    // Check if expense exists
    const { data: existing, error: fetchError } = await supabase
      .from('expenses')
      .select('user_id, status')
      .eq('id', id)
      .eq('household_id', householdId)
      .single();
    
    if (fetchError || !existing) {
      return res.status(404).json({ error: 'Expense not found' });
    }
    
    const isOwner = existing.user_id === userId;
    console.log('Is Owner:', isOwner);
    console.log('Expense Status:', existing.status);
    
    // Check if user has edit own expense permission
    let hasEditOwnPermission = false;
    if (!isAdmin && isOwner) {
      const { data: userRole } = await supabase
        .from('users')
        .select('role_id')
        .eq('id', userId)
        .single();
      
      if (userRole?.role_id) {
        const { data: permissions } = await supabase
          .from('role_permissions')
          .select('permissions(name)')
          .eq('role_id', userRole.role_id);
        
        hasEditOwnPermission = permissions?.some(p => p.permissions?.name === 'editOwnExpense');
        console.log('Has editOwnExpense permission:', hasEditOwnPermission);
      }
    }
    
    // Allow edit if: admin OR (owner AND has editOwnExpense permission)
    if (!isAdmin && !(isOwner && hasEditOwnPermission)) {
      return res.status(403).json({ error: 'Permission denied. You do not have permission to edit this expense.' });
    }
    
    // Validate category if provided
    if (category_id) {
      const { data: category, error: categoryError } = await supabase
        .from('categories')
        .select('id')
        .eq('id', category_id)
        .eq('household_id', householdId)
        .single();
      
      if (categoryError || !category) {
        return res.status(400).json({ error: 'Invalid category selected' });
      }
    }
    
    const updateData = {
      description: description.trim(),
      amount: parseFloat(amount),
      category_id: category_id,
      transaction_date: date,
      priority: priority || 3,
      notes: notes || null,
      is_recurring: is_recurring || false,
      updated_at: new Date()
    };
    
    if (is_recurring) {
      updateData.recurring_frequency = recurring_frequency;
      updateData.recurring_start_date = recurring_start_date;
      updateData.recurring_end_date = recurring_end_date || null;
      updateData.auto_add = auto_add || false;
      updateData.send_reminder = send_reminder || false;
    } else {
      updateData.recurring_frequency = null;
      updateData.recurring_start_date = null;
      updateData.recurring_end_date = null;
      updateData.auto_add = false;
      updateData.send_reminder = false;
    }
    
    const { data: expense, error } = await supabase
      .from('expenses')
      .update(updateData)
      .eq('id', id)
      .select()
      .single();
    
    if (error) throw error;
    
    // Send notification if recurring status changed
    if (existing.is_recurring !== is_recurring) {
      const message = is_recurring
        ? `Your expense "${description}" has been converted to a recurring expense (${recurring_frequency}).`
        : `Your recurring expense "${description}" has been converted to a one-time expense.`;
      
      await supabase
        .from('notifications')
        .insert({
          user_id: existing.user_id,
          title: is_recurring ? 'Expense Now Recurring' : 'Recurring Expense Stopped',
          message: message,
          type: 'info',
          metadata: { expense_id: id, is_recurring }
        });
    }
    
    const transformedExpense = {
      ...expense,
      date: expense.transaction_date
    };
    
    res.json({ success: true, message: 'Expense updated successfully', expense: transformedExpense });
  } catch (error) {
    console.error('Update expense error:', error);
    res.status(500).json({ error: error.message });
  }
};

// Delete expense
const deleteExpense = async (req, res) => {
  try {
    const { id } = req.params;
    const householdId = req.user.household_id;
    const userId = req.user.id;
    const isAdmin = req.user.is_admin;
    
    console.log('=== DELETE EXPENSE ===');
    console.log('Expense ID:', id);
    console.log('User ID:', userId);
    console.log('Is Admin:', isAdmin);
    
    const { data: existing, error: fetchError } = await supabase
      .from('expenses')
      .select('user_id, description, amount')
      .eq('id', id)
      .eq('household_id', householdId)
      .single();
    
    if (fetchError || !existing) {
      return res.status(404).json({ error: 'Expense not found' });
    }
    
    const isOwner = existing.user_id === userId;
    console.log('Is Owner:', isOwner);
    
    // Check if user has delete own expense permission
    let hasDeleteOwnPermission = false;
    if (!isAdmin && isOwner) {
      const { data: userRole } = await supabase
        .from('users')
        .select('role_id')
        .eq('id', userId)
        .single();
      
      if (userRole?.role_id) {
        const { data: permissions } = await supabase
          .from('role_permissions')
          .select('permissions(name)')
          .eq('role_id', userRole.role_id);
        
        hasDeleteOwnPermission = permissions?.some(p => p.permissions?.name === 'deleteOwnExpense');
        console.log('Has deleteOwnExpense permission:', hasDeleteOwnPermission);
      }
    }
    
    // Allow delete if: admin OR (owner AND has deleteOwnExpense permission)
    if (!isAdmin && !(isOwner && hasDeleteOwnPermission)) {
      return res.status(403).json({ error: 'Permission denied. You do not have permission to delete this expense.' });
    }
    
    const { error } = await supabase
      .from('expenses')
      .delete()
      .eq('id', id);
    
    if (error) throw error;
    
    // Notify the user
    await supabase
      .from('notifications')
      .insert({
        user_id: existing.user_id,
        title: 'Expense Deleted',
        message: `Your expense "${existing.description}" of ${existing.amount} ETB has been deleted.`,
        type: 'error',
        metadata: { expense_id: id }
      });
    
    res.json({ success: true, message: 'Expense deleted successfully' });
  } catch (error) {
    console.error('Delete expense error:', error);
    res.status(500).json({ error: error.message });
  }
};

// Approve or reject expense
const approveExpense = async (req, res) => {
  try {
    const { id } = req.params;
    const { action, reason } = req.body;
    const householdId = req.user.household_id;
    const adminName = req.user.full_name;
    
    const { data: expense, error: fetchError } = await supabase
      .from('expenses')
      .select('*, user:users(id, full_name), category:categories(name)')
      .eq('id', id)
      .eq('household_id', householdId)
      .single();
    
    if (fetchError || !expense) {
      return res.status(404).json({ error: 'Expense not found' });
    }
    
    const newStatus = action === 'approve' ? 'approved' : 'rejected';
    
    const updateData = { 
      status: newStatus, 
      updated_at: new Date() 
    };
    
    // Store rejection reason if rejected
    if (action === 'reject' && reason) {
      updateData.rejection_reason = reason;
    }
    
    const { error } = await supabase
      .from('expenses')
      .update(updateData)
      .eq('id', id);
    
    if (error) throw error;
    
    // Send notification to the requester
    let notificationMessage, notificationTitle;
    
    if (action === 'approve') {
      notificationTitle = 'Expense Approved';
      notificationMessage = `Your expense request of ${expense.amount} ETB for ${expense.description} has been approved by ${adminName}.`;
    } else {
      notificationTitle = 'Expense Rejected';
      notificationMessage = `Your expense request of ${expense.amount} ETB for ${expense.description} has been rejected by ${adminName}.${reason ? ` Reason: ${reason}` : ''}`;
    }
    
    await supabase
      .from('notifications')
      .insert({
        user_id: expense.user_id,
        title: notificationTitle,
        message: notificationMessage,
        type: action === 'approve' ? 'success' : 'error',
        metadata: { expense_id: id, status: newStatus, reason: reason || null, admin: adminName }
      });
    
    res.json({ success: true, message: `Expense ${action}d successfully` });
  } catch (error) {
    console.error('Approve expense error:', error);
    res.status(500).json({ error: error.message });
  }
};

// Toggle active status
const toggleActive = async (req, res) => {
  try {
    const { id } = req.params;
    const householdId = req.user.household_id;
    const userId = req.user.id;
    const isAdmin = req.user.is_admin;
    
    const { data: expense, error: fetchError } = await supabase
      .from('expenses')
      .select('active, description, user_id, is_recurring, amount')
      .eq('id', id)
      .eq('household_id', householdId)
      .single();
    
    if (fetchError || !expense) {
      return res.status(404).json({ error: 'Expense not found' });
    }
    
    // Check if user has manage own expense status permission
    let hasManageOwnPermission = false;
    if (!isAdmin && expense.user_id === userId) {
      const { data: userRole } = await supabase
        .from('users')
        .select('role_id')
        .eq('id', userId)
        .single();
      
      if (userRole?.role_id) {
        const { data: permissions } = await supabase
          .from('role_permissions')
          .select('permissions(name)')
          .eq('role_id', userRole.role_id);
        
        hasManageOwnPermission = permissions?.some(p => p.permissions?.name === 'manageOwnExpenseStatus');
      }
    }
    
    // Allow toggle if: admin OR (owner AND has manageOwnExpenseStatus permission)
    if (!isAdmin && !(expense.user_id === userId && hasManageOwnPermission)) {
      return res.status(403).json({ error: 'Permission denied. You do not have permission to change this expense status.' });
    }
    
    const newActive = !expense.active;
    const { error } = await supabase
      .from('expenses')
      .update({ active: newActive, updated_at: new Date() })
      .eq('id', id);
    
    if (error) throw error;
    
    // Send notification to the user
    const message = newActive 
      ? `Your expense "${expense.description}" of ${expense.amount} ETB has been activated.`
      : `Your expense "${expense.description}" of ${expense.amount} ETB has been deactivated.`;
    
    await supabase
      .from('notifications')
      .insert({
        user_id: expense.user_id,
        title: newActive ? 'Expense Activated' : 'Expense Deactivated',
        message: message,
        type: newActive ? 'success' : 'info',
        metadata: { expense_id: id, active: newActive }
      });
    
    // If recurring, also notify about recurring status
    if (expense.is_recurring) {
      const recurringMessage = newActive
        ? `Your recurring expense "${expense.description}" is now active and will be auto-generated on schedule.`
        : `Your recurring expense "${expense.description}" has been paused. No further auto-generation will occur until reactivated.`;
      
      await supabase
        .from('notifications')
        .insert({
          user_id: expense.user_id,
          title: newActive ? 'Recurring Expense Resumed' : 'Recurring Expense Paused',
          message: recurringMessage,
          type: 'info',
          metadata: { expense_id: id, is_recurring: true, active: newActive }
        });
    }
    
    res.json({ 
      success: true, 
      message: newActive ? 'Expense activated successfully' : 'Expense deactivated successfully' 
    });
  } catch (error) {
    console.error('Toggle active error:', error);
    res.status(500).json({ error: error.message });
  }
};

// Bulk delete expenses
const bulkDeleteExpenses = async (req, res) => {
  try {
    const { ids } = req.body;
    const householdId = req.user.household_id;
    const isAdmin = req.user.is_admin;
    
    if (!isAdmin) {
      return res.status(403).json({ error: 'Only admin can perform bulk delete' });
    }
    
    const { error } = await supabase
      .from('expenses')
      .delete()
      .in('id', ids)
      .eq('household_id', householdId);
    
    if (error) throw error;
    
    res.json({ success: true, message: `${ids.length} expenses deleted successfully` });
  } catch (error) {
    console.error('Bulk delete error:', error);
    res.status(500).json({ error: error.message });
  }
};

// Bulk update expense status
const bulkUpdateStatus = async (req, res) => {
  try {
    const { ids, action } = req.body;
    const householdId = req.user.household_id;
    const isAdmin = req.user.is_admin;
    
    if (!isAdmin) {
      return res.status(403).json({ error: 'Only admin can perform bulk status updates' });
    }
    
    const active = action === 'activate';
    
    const { error } = await supabase
      .from('expenses')
      .update({ active, updated_at: new Date() })
      .in('id', ids)
      .eq('household_id', householdId);
    
    if (error) throw error;
    
    res.json({ success: true, message: `${ids.length} expenses ${action}d successfully` });
  } catch (error) {
    console.error('Bulk update status error:', error);
    res.status(500).json({ error: error.message });
  }
};

module.exports = {
  getExpenses,
  getExpenseById,
  createExpense,
  updateExpense,
  deleteExpense,
  approveExpense,
  toggleActive,
  bulkDeleteExpenses,
  bulkUpdateStatus
};