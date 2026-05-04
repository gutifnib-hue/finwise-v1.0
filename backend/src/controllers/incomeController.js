const supabase = require('../utils/supabaseClient');

// Helper function to calculate next recurring date
const calculateNextDate = (startDate, frequency) => {
  const date = new Date(startDate);
  switch(frequency) {
    case 'daily': date.setDate(date.getDate() + 1); break;
    case 'weekly': date.setDate(date.getDate() + 7); break;
    case 'biweekly': date.setDate(date.getDate() + 14); break;
    case 'monthly': date.setMonth(date.getMonth() + 1); break;
    case 'quarterly': date.setMonth(date.getMonth() + 3); break;
    case 'yearly': date.setFullYear(date.getFullYear() + 1); break;
    default: date.setMonth(date.getMonth() + 1);
  }
  return date.toISOString().split('T')[0];
};

// Get all incomes based on permissions
const getIncomes = async (req, res) => {
  try {
    const userId = req.user.id;
    const householdId = req.user.household_id;
    const isAdmin = req.user.is_admin;
    
    let query = supabase
      .from('incomes')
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
        
        const canViewAll = permissions?.some(p => p.permissions?.name === 'viewAllIncome');
        
        if (!canViewAll) {
          query = query.eq('user_id', userId);
        }
      } else {
        query = query.eq('user_id', userId);
      }
    }
    
    const { data: incomes, error } = await query.order('transaction_date', { ascending: false });
    
    if (error) throw error;
    
    const transformedIncomes = incomes.map(income => ({
      ...income,
      date: income.transaction_date,
      category_id: income.category_id,
      category: income.category
    }));
    
    res.json({ success: true, incomes: transformedIncomes });
  } catch (error) {
    console.error('Get incomes error:', error);
    res.status(500).json({ error: error.message });
  }
};

// Get single income
const getIncomeById = async (req, res) => {
  try {
    const { id } = req.params;
    const householdId = req.user.household_id;
    
    const { data: income, error } = await supabase
      .from('incomes')
      .select(`
        *,
        category:categories(id, name),
        user:users(id, full_name, email)
      `)
      .eq('id', id)
      .eq('household_id', householdId)
      .single();
    
    if (error) throw error;
    if (!income) {
      return res.status(404).json({ error: 'Income not found' });
    }
    
    const transformedIncome = {
      ...income,
      date: income.transaction_date
    };
    
    res.json({ success: true, income: transformedIncome });
  } catch (error) {
    console.error('Get income error:', error);
    res.status(500).json({ error: error.message });
  }
};

// Create income (with approval if needed)
const createIncome = async (req, res) => {
  try {
    const {
      source, tag, amount, category_id, date, description,
      is_recurring, recurring_frequency, recurring_start_date,
      recurring_end_date, auto_add, send_reminder
    } = req.body;
    
    const userId = req.user.id;
    const householdId = req.user.household_id;
    const isAdmin = req.user.is_admin;
    const userName = req.user.full_name;
    
    if (!source || !amount || !category_id) {
      return res.status(400).json({ error: 'Source, amount, and category are required' });
    }
    
    const { data: category, error: categoryError } = await supabase
      .from('categories')
      .select('id, name')
      .eq('id', category_id)
      .eq('household_id', householdId)
      .single();
    
    if (categoryError || !category) {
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
        
        canAddDirect = permissions?.some(p => p.permissions?.name === 'addIncomeDirect');
      }
    }
    
    const status = canAddDirect ? 'approved' : 'pending';
    
    const insertData = {
      user_id: userId,
      household_id: householdId,
      source: source.trim(),
      tag: tag || null,
      amount: parseFloat(amount),
      category_id: category_id,
      transaction_date: transactionDate,
      description: description || null,
      is_recurring: is_recurring || false,
      recurring_frequency: is_recurring ? recurring_frequency : null,
      recurring_start_date: is_recurring && recurring_start_date ? recurring_start_date : null,
      recurring_end_date: is_recurring && recurring_end_date ? recurring_end_date : null,
      auto_add: is_recurring ? (auto_add || false) : false,
      send_reminder: is_recurring ? (send_reminder || false) : false,
      status,
      active: true
    };
    
    const { data: income, error } = await supabase
      .from('incomes')
      .insert(insertData)
      .select()
      .single();
    
    if (error) {
      console.error('Insert error:', error);
      return res.status(500).json({ error: error.message });
    }
    
    // Send notification for direct add income
    if (status === 'approved') {
      // Notify the user who added the income
      await supabase
        .from('notifications')
        .insert({
          user_id: userId,
          title: 'Income Added',
          message: `You added ${amount} ETB from ${source} to ${category.name}.`,
          type: 'success',
          metadata: { income_id: income.id, amount, source, category: category.name }
        });
      
      // If recurring, send additional notification
      if (is_recurring) {
        await supabase
          .from('notifications')
          .insert({
            user_id: userId,
            title: 'Recurring Income Set',
            message: `Your income "${source}" is now recurring (${recurring_frequency}). It will be automatically added on schedule.`,
            type: 'info',
            metadata: { income_id: income.id, frequency: recurring_frequency }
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
            title: 'New Income Request',
            message: `${userName} requested to add ${amount} ETB from ${source}.`,
            type: 'approval',
            metadata: { income_id: income.id, amount, source, requester: userName }
          });
      }
    }
    
    const transformedIncome = {
      ...income,
      date: income.transaction_date
    };
    
    res.status(201).json({
      success: true,
      message: status === 'approved' ? 'Income added successfully' : 'Income request submitted for approval',
      income: transformedIncome
    });
  } catch (error) {
    console.error('Create income error:', error);
    res.status(500).json({ error: error.message });
  }
};

// Update income
// Update income
const updateIncome = async (req, res) => {
  try {
    const { id } = req.params;
    const {
      source, tag, amount, category_id, date, description,
      is_recurring, recurring_frequency, recurring_start_date,
      recurring_end_date, auto_add, send_reminder
    } = req.body;
    
    const userId = req.user.id;
    const householdId = req.user.household_id;
    const isAdmin = req.user.is_admin;
    
    console.log('=== UPDATE INCOME ===');
    console.log('Income ID:', id);
    console.log('User ID:', userId);
    console.log('Is Admin:', isAdmin);
    
    // Check if user can edit this income
    const { data: existing, error: fetchError } = await supabase
      .from('incomes')
      .select('user_id, status')
      .eq('id', id)
      .eq('household_id', householdId)
      .single();
    
    if (fetchError || !existing) {
      return res.status(404).json({ error: 'Income not found' });
    }
    
    const isOwner = existing.user_id === userId;
    console.log('Is Owner:', isOwner);
    console.log('Income Status:', existing.status);
    
    // Check if user has edit own income permission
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
        
        hasEditOwnPermission = permissions?.some(p => p.permissions?.name === 'editOwnIncome');
        console.log('Has editOwnIncome permission:', hasEditOwnPermission);
      }
    }
    
    // Allow edit if: admin OR (owner AND has editOwnIncome permission)
    if (!isAdmin && !(isOwner && hasEditOwnPermission)) {
      return res.status(403).json({ error: 'Permission denied. You do not have permission to edit this income.' });
    }
    
    // Build update data
    const updateData = {
      source,
      tag: tag || null,
      amount,
      category_id,
      transaction_date: date,
      description: description || null,
      is_recurring: is_recurring || false,
      updated_at: new Date()
    };
    
    // Add recurring fields if recurring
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
    
    const { data: income, error } = await supabase
      .from('incomes')
      .update(updateData)
      .eq('id', id)
      .select()
      .single();
    
    if (error) throw error;
    
    const transformedIncome = {
      ...income,
      date: income.transaction_date
    };
    
    res.json({ success: true, message: 'Income updated successfully', income: transformedIncome });
  } catch (error) {
    console.error('Update income error:', error);
    res.status(500).json({ error: error.message });
  }
};

// Delete income
// Delete income
const deleteIncome = async (req, res) => {
  try {
    const { id } = req.params;
    const householdId = req.user.household_id;
    const userId = req.user.id;
    const isAdmin = req.user.is_admin;
    
    console.log('=== DELETE INCOME ===');
    console.log('Income ID:', id);
    console.log('User ID:', userId);
    console.log('Is Admin:', isAdmin);
    
    const { data: existing, error: fetchError } = await supabase
      .from('incomes')
      .select('user_id, source, amount')
      .eq('id', id)
      .eq('household_id', householdId)
      .single();
    
    if (fetchError || !existing) {
      return res.status(404).json({ error: 'Income not found' });
    }
    
    const isOwner = existing.user_id === userId;
    console.log('Is Owner:', isOwner);
    
    // Check if user has delete own income permission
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
        
        hasDeleteOwnPermission = permissions?.some(p => p.permissions?.name === 'deleteOwnIncome');
        console.log('Has deleteOwnIncome permission:', hasDeleteOwnPermission);
      }
    }
    
    // Allow delete if: admin OR (owner AND has deleteOwnIncome permission)
    if (!isAdmin && !(isOwner && hasDeleteOwnPermission)) {
      return res.status(403).json({ error: 'Permission denied. You do not have permission to delete this income.' });
    }
    
    const { error } = await supabase
      .from('incomes')
      .delete()
      .eq('id', id);
    
    if (error) throw error;
    
    res.json({ success: true, message: 'Income deleted successfully' });
  } catch (error) {
    console.error('Delete income error:', error);
    res.status(500).json({ error: error.message });
  }
};

// Approve or reject income
// Approve or reject income
const approveIncome = async (req, res) => {
  try {
    const { id } = req.params;
    const { action, reason } = req.body;
    const householdId = req.user.household_id;
    const adminName = req.user.full_name;
    
    const { data: income, error: fetchError } = await supabase
      .from('incomes')
      .select('*, user:users(id, full_name), category:categories(name)')
      .eq('id', id)
      .eq('household_id', householdId)
      .single();
    
    if (fetchError || !income) {
      return res.status(404).json({ error: 'Income not found' });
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
      .from('incomes')
      .update(updateData)
      .eq('id', id);
    
    if (error) throw error;
    
    // Send notification to the requester
    let notificationMessage, notificationTitle;
    
    if (action === 'approve') {
      notificationTitle = 'Income Approved';
      notificationMessage = `Your income request of ${income.amount} ETB from ${income.source} has been approved by ${adminName}.`;
    } else {
      notificationTitle = 'Income Rejected';
      notificationMessage = `Your income request of ${income.amount} ETB from ${income.source} has been rejected by ${adminName}.${reason ? ` Reason: ${reason}` : ''}`;
    }
    
    await supabase
      .from('notifications')
      .insert({
        user_id: income.user_id,
        title: notificationTitle,
        message: notificationMessage,
        type: action === 'approve' ? 'success' : 'error',
        metadata: { income_id: id, status: newStatus, reason: reason || null, admin: adminName }
      });
    
    res.json({ success: true, message: `Income ${action}d successfully` });
  } catch (error) {
    console.error('Approve income error:', error);
    res.status(500).json({ error: error.message });
  }
};

// Toggle active status (activate/deactivate)
const toggleActive = async (req, res) => {
  try {
    const { id } = req.params;
    const householdId = req.user.household_id;
    const userId = req.user.id;
    const isAdmin = req.user.is_admin;
    
    const { data: income, error: fetchError } = await supabase
      .from('incomes')
      .select('active, source, user_id, is_recurring, amount')
      .eq('id', id)
      .eq('household_id', householdId)
      .single();
    
    if (fetchError || !income) {
      return res.status(404).json({ error: 'Income not found' });
    }
    
    if (!isAdmin && income.user_id !== userId) {
      return res.status(403).json({ error: 'Permission denied' });
    }
    
    const newActive = !income.active;
    const { error } = await supabase
      .from('incomes')
      .update({ active: newActive, updated_at: new Date() })
      .eq('id', id);
    
    if (error) throw error;
    
    // Send notification to the user
    const message = newActive 
      ? `Your income "${income.source}" of ${income.amount} ETB has been activated.`
      : `Your income "${income.source}" of ${income.amount} ETB has been deactivated.`;
    
    await supabase
      .from('notifications')
      .insert({
        user_id: income.user_id,
        title: newActive ? 'Income Activated' : 'Income Deactivated',
        message: message,
        type: newActive ? 'success' : 'info',
        metadata: { income_id: id, active: newActive }
      });
    
    if (income.is_recurring) {
      const recurringMessage = newActive
        ? `Your recurring income "${income.source}" is now active and will be auto-generated on schedule.`
        : `Your recurring income "${income.source}" has been paused. No further auto-generation will occur until reactivated.`;
      
      await supabase
        .from('notifications')
        .insert({
          user_id: income.user_id,
          title: newActive ? 'Recurring Income Resumed' : 'Recurring Income Paused',
          message: recurringMessage,
          type: 'info',
          metadata: { income_id: id, is_recurring: true, active: newActive }
        });
    }
    
    res.json({ 
      success: true, 
      message: newActive ? 'Income activated successfully' : 'Income deactivated successfully' 
    });
  } catch (error) {
    console.error('Toggle active error:', error);
    res.status(500).json({ error: error.message });
  }
};

// Toggle recurring status (legacy - kept for compatibility)
const toggleRecurring = async (req, res) => {
  try {
    const { id } = req.params;
    const householdId = req.user.household_id;
    
    const { data: income, error: fetchError } = await supabase
      .from('incomes')
      .select('is_recurring, active, source, amount')
      .eq('id', id)
      .eq('household_id', householdId)
      .single();
    
    if (fetchError || !income) {
      return res.status(404).json({ error: 'Income not found' });
    }
    
    const newActive = !income.active;
    const { error } = await supabase
      .from('incomes')
      .update({ active: newActive, updated_at: new Date() })
      .eq('id', id);
    
    if (error) throw error;
    
    const message = newActive
      ? `Your recurring income "${income.source}" has been activated.`
      : `Your recurring income "${income.source}" has been paused.`;
    
    await supabase
      .from('notifications')
      .insert({
        user_id: income.user_id,
        title: newActive ? 'Recurring Income Activated' : 'Recurring Income Paused',
        message: message,
        type: 'info',
        metadata: { income_id: id, active: newActive }
      });
    
    res.json({ success: true, message: `Recurring ${income.active ? 'paused' : 'activated'}` });
  } catch (error) {
    console.error('Toggle recurring error:', error);
    res.status(500).json({ error: error.message });
  }
};

// Bulk delete incomes
const bulkDeleteIncomes = async (req, res) => {
  try {
    const { ids } = req.body;
    const householdId = req.user.household_id;
    const isAdmin = req.user.is_admin;
    
    if (!isAdmin) {
      return res.status(403).json({ error: 'Only admin can perform bulk delete' });
    }
    
    const { error } = await supabase
      .from('incomes')
      .delete()
      .in('id', ids)
      .eq('household_id', householdId);
    
    if (error) throw error;
    
    res.json({ success: true, message: `${ids.length} incomes deleted successfully` });
  } catch (error) {
    console.error('Bulk delete error:', error);
    res.status(500).json({ error: error.message });
  }
};

// Bulk update income status (activate/deactivate)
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
      .from('incomes')
      .update({ active, updated_at: new Date() })
      .in('id', ids)
      .eq('household_id', householdId);
    
    if (error) throw error;
    
    res.json({ success: true, message: `${ids.length} incomes ${action}d successfully` });
  } catch (error) {
    console.error('Bulk update status error:', error);
    res.status(500).json({ error: error.message });
  }
};

// Check and send recurring income reminders (to be called by cron job)
const checkRecurringReminders = async () => {
  try {
    const today = new Date().toISOString().split('T')[0];
    
    const { data: recurringIncomes, error } = await supabase
      .from('incomes')
      .select(`
        *,
        user:users(id, full_name, email),
        household:households(id, name)
      `)
      .eq('is_recurring', true)
      .eq('active', true)
      .eq('status', 'approved');
    
    if (error) throw error;
    
    for (const income of recurringIncomes) {
      if (!income.recurring_start_date) continue;
      
      let nextDate = income.recurring_start_date;
      let daysUntil = 0;
      
      while (nextDate < today && (!income.recurring_end_date || nextDate <= income.recurring_end_date)) {
        nextDate = calculateNextDate(nextDate, income.recurring_frequency);
      }
      
      if (nextDate && (!income.recurring_end_date || nextDate <= income.recurring_end_date)) {
        daysUntil = Math.ceil((new Date(nextDate) - new Date()) / (1000 * 60 * 60 * 24));
      }
      
      if (income.send_reminder && daysUntil === 3) {
        await supabase
          .from('notifications')
          .insert({
            user_id: income.user_id,
            title: 'Upcoming Recurring Income',
            message: `Your recurring income "${income.source}" of ${income.amount} ETB is due in 3 days (${new Date(nextDate).toLocaleDateString()}).`,
            type: 'reminder',
            metadata: { income_id: income.id, due_date: nextDate, days_until: daysUntil }
          });
      }
      
      if (income.auto_add && daysUntil <= 0 && nextDate === today) {
        await supabase
          .from('incomes')
          .insert({
            user_id: income.user_id,
            household_id: income.household_id,
            source: income.source,
            tag: income.tag,
            amount: income.amount,
            category_id: income.category_id,
            transaction_date: today,
            description: `Auto-generated from recurring income: ${income.source}`,
            status: 'approved',
            active: true,
            parent_recurring_id: income.id,
            is_recurring: false
          });
        
        await supabase
          .from('notifications')
          .insert({
            user_id: income.user_id,
            title: 'Recurring Income Added',
            message: `Your recurring income "${income.source}" of ${income.amount} ETB has been automatically added for today.`,
            type: 'success',
            metadata: { income_id: income.id, source: income.source, amount: income.amount }
          });
      }
    }
  } catch (error) {
    console.error('Check recurring reminders error:', error);
  }
};

module.exports = {
  getIncomes,
  getIncomeById,
  createIncome,
  updateIncome,
  deleteIncome,
  approveIncome,
  toggleRecurring,
  toggleActive,
  bulkDeleteIncomes,
  bulkUpdateStatus,
  checkRecurringReminders
};