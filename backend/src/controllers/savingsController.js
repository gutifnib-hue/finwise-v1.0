const supabase = require('../utils/supabaseClient');

// Helper: Calculate monthly savings (Income - Expenses)
const calculateMonthlySavings = async (householdId, year, month) => {
  const startDate = `${year}-${String(month).padStart(2, '0')}-01`;
  const endDate = `${year}-${String(month).padStart(2, '0')}-${new Date(year, month, 0).getDate()}`;

  // Get total approved income for the month
  const { data: incomes, error: incomeError } = await supabase
    .from('incomes')
    .select('amount')
    .eq('household_id', householdId)
    .eq('status', 'approved')
    .eq('active', true)
    .gte('transaction_date', startDate)
    .lte('transaction_date', endDate);

  if (incomeError) throw incomeError;

  // Get total approved expenses for the month
  const { data: expenses, error: expenseError } = await supabase
    .from('expenses')
    .select('amount')
    .eq('household_id', householdId)
    .eq('status', 'approved')
    .eq('active', true)
    .gte('transaction_date', startDate)
    .lte('transaction_date', endDate);

  if (expenseError) throw expenseError;

  const totalIncome = incomes?.reduce((sum, i) => sum + i.amount, 0) || 0;
  const totalExpenses = expenses?.reduce((sum, e) => sum + e.amount, 0) || 0;
  
  return Math.max(0, totalIncome - totalExpenses);
};

// GET /api/savings - Get all savings goals
const getSavings = async (req, res) => {
  try {
    const userId = req.user.id;
    const householdId = req.user.household_id;
    const isAdmin = req.user.is_admin;
    
    let query = supabase
      .from('savings_goals')
      .select(`
        *,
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
        
        const canViewAll = permissions?.some(p => p.permissions?.name === 'viewAllSavings');
        
        if (!canViewAll) {
          query = query.eq('user_id', userId);
        }
      } else {
        query = query.eq('user_id', userId);
      }
    }
    
    const { data: savings, error } = await query.order('created_at', { ascending: false });
    
    if (error) throw error;
    
    res.json({ success: true, savings: savings || [] });
  } catch (error) {
    console.error('Get savings error:', error);
    res.status(500).json({ error: error.message });
  }
};

// GET /api/savings/available - Get monthly available savings
const getAvailableSavings = async (req, res) => {
  try {
    const householdId = req.user.household_id;
    const now = new Date();
    const currentYear = now.getFullYear();
    const currentMonth = now.getMonth() + 1;
    
    const monthlySavings = await calculateMonthlySavings(householdId, currentYear, currentMonth);
    
    // Get active goals for allocation
    const { data: goals, error } = await supabase
      .from('savings_goals')
      .select('id, name, target_amount, current_amount')
      .eq('household_id', householdId)
      .eq('status', 'approved')
      .eq('active', true);
    
    if (error) throw error;
    
    // Get this month's allocations
    const monthStart = `${currentYear}-${String(currentMonth).padStart(2, '0')}-01`;
    const { data: allocations, error: allocError } = await supabase
      .from('savings_allocations')
      .select('goal_id, amount')
      .eq('month', monthStart);
    
    if (allocError && allocError.code !== 'PGRST116') throw allocError;
    
    const allocationMap = new Map();
    allocations?.forEach(a => allocationMap.set(a.goal_id, a.amount));
    
    const goalsWithAllocation = goals.map(goal => ({
      id: goal.id,
      name: goal.name,
      target_amount: goal.target_amount,
      current_amount: goal.current_amount || 0,
      allocated: allocationMap.get(goal.id) || 0,
      percentage: monthlySavings > 0 ? ((allocationMap.get(goal.id) || 0) / monthlySavings) * 100 : 0
    }));
    
    res.json({
      success: true,
      monthly_savings: monthlySavings,
      goals: goalsWithAllocation
    });
  } catch (error) {
    console.error('Get available savings error:', error);
    res.status(500).json({ error: error.message });
  }
};

// POST /api/savings/allocate - Apply monthly allocation
const allocateSavings = async (req, res) => {
  try {
    const { allocations, method, savePreferences } = req.body;
    const householdId = req.user.household_id;
    const userId = req.user.id;
    
    const now = new Date();
    const currentYear = now.getFullYear();
    const currentMonth = now.getMonth() + 1;
    const monthStart = `${currentYear}-${String(currentMonth).padStart(2, '0')}-01`;
    
    const monthlySavings = await calculateMonthlySavings(householdId, currentYear, currentMonth);
    
    // Calculate total allocated
    let totalAllocated = 0;
    if (method === 'percentage') {
      totalAllocated = allocations.reduce((sum, a) => sum + ((a.percentage || 0) / 100) * monthlySavings, 0);
    } else {
      totalAllocated = allocations.reduce((sum, a) => sum + (a.amount || 0), 0);
    }
    
    if (totalAllocated > monthlySavings + 0.01) {
      return res.status(400).json({ error: 'Total allocation exceeds available savings' });
    }
    
    // Process each allocation
    for (const alloc of allocations) {
      let amount;
      if (method === 'percentage') {
        amount = (alloc.percentage / 100) * monthlySavings;
      } else {
        amount = alloc.amount;
      }
      
      if (amount <= 0) continue;
      
      // Get current goal
      const { data: goal, error: goalError } = await supabase
        .from('savings_goals')
        .select('current_amount, target_amount, name, user_id')
        .eq('id', alloc.goal_id)
        .eq('household_id', householdId)
        .single();
      
      if (goalError) continue;
      
      // Update or insert allocation record
      const { error: upsertError } = await supabase
        .from('savings_allocations')
        .upsert({
          goal_id: alloc.goal_id,
          household_id: householdId,
          month: monthStart,
          amount: amount,
          created_at: new Date(),
          updated_at: new Date()
        }, { onConflict: 'goal_id, month' });
      
      if (upsertError) console.error('Allocation upsert error:', upsertError);
      
      // Update goal's current amount
      const newCurrentAmount = (goal.current_amount || 0) + amount;
      const { error: updateError } = await supabase
        .from('savings_goals')
        .update({ 
          current_amount: newCurrentAmount,
          updated_at: new Date(),
          last_allocation_month: monthStart
        })
        .eq('id', alloc.goal_id);
      
      if (updateError) console.error('Goal update error:', updateError);
      
      // Check if goal is completed
      if (newCurrentAmount >= goal.target_amount && !goal.completed_at) {
        await supabase
          .from('savings_goals')
          .update({ completed_at: new Date() })
          .eq('id', alloc.goal_id);
        
        // Send notification
        await supabase
          .from('notifications')
          .insert({
            user_id: goal.user_id,
            title: 'Savings Goal Completed!',
            message: `Congratulations! You've reached your savings goal "${goal.name}"!`,
            type: 'success',
            metadata: { goal_id: alloc.goal_id, goal_name: goal.name }
          });
      }
    }
    
    // Save preferences if requested
    if (savePreferences) {
      const preferences = {
        method: method,
        allocations: allocations,
        savedAt: new Date().toISOString()
      };
      
      await supabase
        .from('households')
        .update({ allocation_preferences: preferences })
        .eq('id', householdId);
    }
    
    res.json({
      success: true,
      message: `Successfully allocated ${totalAllocated.toLocaleString()} ETB to savings goals`,
      total_allocated: totalAllocated
    });
    
  } catch (error) {
    console.error('Allocate savings error:', error);
    res.status(500).json({ error: error.message });
  }
};

// POST /api/savings/:id/contribute - Add manual contribution
const addContribution = async (req, res) => {
  try {
    const { id } = req.params;
    const { amount, date, note } = req.body;
    const householdId = req.user.household_id;
    const userId = req.user.id;
    const isAdmin = req.user.is_admin;
    
    const { data: savings, error: fetchError } = await supabase
      .from('savings_goals')
      .select('user_id, current_amount, target_amount, name, status')
      .eq('id', id)
      .eq('household_id', householdId)
      .single();
    
    if (fetchError || !savings) {
      return res.status(404).json({ error: 'Savings goal not found' });
    }
    
    if (savings.status !== 'approved') {
      return res.status(400).json({ error: 'Cannot add contribution to non-approved goal' });
    }
    
    const isOwner = savings.user_id === userId;
    if (!isAdmin && !isOwner) {
      return res.status(403).json({ error: 'Permission denied' });
    }
    
    const newAmount = (savings.current_amount || 0) + parseFloat(amount);
    const contributionDate = date || new Date().toISOString().split('T')[0];
    const monthStart = contributionDate.substring(0, 7) + '-01';
    
    const { data: updated, error } = await supabase
      .from('savings_goals')
      .update({ 
        current_amount: newAmount,
        updated_at: new Date()
      })
      .eq('id', id)
      .select()
      .single();
    
    if (error) throw error;
    
    // Record allocation
    await supabase
      .from('savings_allocations')
      .upsert({
        goal_id: id,
        household_id: householdId,
        month: monthStart,
        amount: parseFloat(amount),
        created_at: new Date(),
        updated_at: new Date()
      }, { onConflict: 'goal_id, month' });
    
    await supabase
      .from('notifications')
      .insert({
        user_id: savings.user_id,
        title: 'Contribution Added',
        message: `${amount.toLocaleString()} ETB has been added to your savings goal "${savings.name}". Current: ${newAmount.toLocaleString()} / ${savings.target_amount.toLocaleString()} ETB`,
        type: 'success',
        metadata: { savings_id: id, amount, new_amount: newAmount }
      });
    
    res.json({ success: true, message: 'Contribution added successfully', savings: updated });
  } catch (error) {
    console.error('Add contribution error:', error);
    res.status(500).json({ error: error.message });
  }
};

// POST /api/savings - Create savings goal
const createSavings = async (req, res) => {
  try {
    const { name, target_amount, target_date, strategy } = req.body;
    const userId = req.user.id;
    const householdId = req.user.household_id;
    const isAdmin = req.user.is_admin;
    const userName = req.user.full_name;
    
    if (!name || !target_amount) {
      return res.status(400).json({ error: 'Name and target amount are required' });
    }
    
    let canCreateDirect = isAdmin;
    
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
        
        canCreateDirect = permissions?.some(p => p.permissions?.name === 'createSavingsDirect');
      }
    }
    
    const status = canCreateDirect ? 'approved' : 'pending';
    
    const insertData = {
      user_id: userId,
      household_id: householdId,
      name: name.trim(),
      target_amount: parseFloat(target_amount),
      current_amount: 0,
      target_date: target_date || null,
      strategy: strategy || null,
      status,
      active: true
    };
    
    const { data: savings, error } = await supabase
      .from('savings_goals')
      .insert(insertData)
      .select()
      .single();
    
    if (error) throw error;
    
    if (status === 'approved') {
      await supabase
        .from('notifications')
        .insert({
          user_id: userId,
          title: 'Savings Goal Created',
          message: `You created a new savings goal "${name}" with target ${parseFloat(target_amount).toLocaleString()} ETB.`,
          type: 'success',
          metadata: { savings_id: savings.id, name, target_amount }
        });
    } else {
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
            title: 'New Savings Goal Request',
            message: `${userName} requested to create a savings goal "${name}" with target ${parseFloat(target_amount).toLocaleString()} ETB.`,
            type: 'approval',
            metadata: { savings_id: savings.id, name, target_amount, requester: userName }
          });
      }
    }
    
    res.status(201).json({
      success: true,
      message: status === 'approved' ? 'Savings goal created successfully' : 'Savings goal request submitted for approval',
      savings
    });
  } catch (error) {
    console.error('Create savings error:', error);
    res.status(500).json({ error: error.message });
  }
};

// PUT /api/savings/:id - Update savings goal
const updateSavings = async (req, res) => {
  try {
    const { id } = req.params;
    const { name, target_amount, target_date, strategy } = req.body;
    const householdId = req.user.household_id;
    const userId = req.user.id;
    const isAdmin = req.user.is_admin;
    
    const { data: existing, error: fetchError } = await supabase
      .from('savings_goals')
      .select('user_id, status')
      .eq('id', id)
      .eq('household_id', householdId)
      .single();
    
    if (fetchError || !existing) {
      return res.status(404).json({ error: 'Savings goal not found' });
    }
    
    const isOwner = existing.user_id === userId;
    
    let hasEditPermission = false;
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
        
        hasEditPermission = permissions?.some(p => p.permissions?.name === 'editOwnSavings');
      }
    }
    
    if (!isAdmin && !(isOwner && hasEditPermission)) {
      return res.status(403).json({ error: 'Permission denied' });
    }
    
    const updateData = {
      name: name.trim(),
      target_amount: parseFloat(target_amount),
      target_date: target_date || null,
      strategy: strategy || null,
      updated_at: new Date()
    };
    
    const { data: savings, error } = await supabase
      .from('savings_goals')
      .update(updateData)
      .eq('id', id)
      .select()
      .single();
    
    if (error) throw error;
    
    res.json({ success: true, message: 'Savings goal updated successfully', savings });
  } catch (error) {
    console.error('Update savings error:', error);
    res.status(500).json({ error: error.message });
  }
};

// DELETE /api/savings/:id - Delete savings goal
const deleteSavings = async (req, res) => {
  try {
    const { id } = req.params;
    const householdId = req.user.household_id;
    const userId = req.user.id;
    const isAdmin = req.user.is_admin;
    
    const { data: existing, error: fetchError } = await supabase
      .from('savings_goals')
      .select('user_id, name')
      .eq('id', id)
      .eq('household_id', householdId)
      .single();
    
    if (fetchError || !existing) {
      return res.status(404).json({ error: 'Savings goal not found' });
    }
    
    const isOwner = existing.user_id === userId;
    
    let hasDeletePermission = false;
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
        
        hasDeletePermission = permissions?.some(p => p.permissions?.name === 'deleteOwnSavings');
      }
    }
    
    if (!isAdmin && !(isOwner && hasDeletePermission)) {
      return res.status(403).json({ error: 'Permission denied' });
    }
    
    const { error } = await supabase
      .from('savings_goals')
      .delete()
      .eq('id', id);
    
    if (error) throw error;
    
    await supabase
      .from('notifications')
      .insert({
        user_id: existing.user_id,
        title: 'Savings Goal Deleted',
        message: `Your savings goal "${existing.name}" has been deleted.`,
        type: 'error',
        metadata: { savings_id: id }
      });
    
    res.json({ success: true, message: 'Savings goal deleted successfully' });
  } catch (error) {
    console.error('Delete savings error:', error);
    res.status(500).json({ error: error.message });
  }
};

// PUT /api/savings/:id/approve - Approve/reject savings goal
const approveSavings = async (req, res) => {
  try {
    const { id } = req.params;
    const { action, reason } = req.body;
    const householdId = req.user.household_id;
    const adminName = req.user.full_name;
    
    const { data: savings, error: fetchError } = await supabase
      .from('savings_goals')
      .select('*, user:users(id, full_name)')
      .eq('id', id)
      .eq('household_id', householdId)
      .single();
    
    if (fetchError || !savings) {
      return res.status(404).json({ error: 'Savings goal not found' });
    }
    
    const newStatus = action === 'approve' ? 'approved' : 'rejected';
    
    const updateData = { status: newStatus, updated_at: new Date() };
    if (action === 'reject' && reason) {
      updateData.rejection_reason = reason;
    }
    
    const { error } = await supabase
      .from('savings_goals')
      .update(updateData)
      .eq('id', id);
    
    if (error) throw error;
    
    const notificationMessage = action === 'approve' 
      ? `Your savings goal "${savings.name}" has been approved.`
      : `Your savings goal "${savings.name}" has been rejected.${reason ? ` Reason: ${reason}` : ''}`;
    
    await supabase
      .from('notifications')
      .insert({
        user_id: savings.user_id,
        title: action === 'approve' ? 'Savings Goal Approved' : 'Savings Goal Rejected',
        message: notificationMessage,
        type: action === 'approve' ? 'success' : 'error',
        metadata: { savings_id: id, status: newStatus }
      });
    
    res.json({ success: true, message: `Savings goal ${action}d successfully` });
  } catch (error) {
    console.error('Approve savings error:', error);
    res.status(500).json({ error: error.message });
  }
};

// PUT /api/savings/:id/toggle-active - Toggle active status
const toggleActive = async (req, res) => {
  try {
    const { id } = req.params;
    const householdId = req.user.household_id;
    const userId = req.user.id;
    const isAdmin = req.user.is_admin;
    
    const { data: savings, error: fetchError } = await supabase
      .from('savings_goals')
      .select('active, name, user_id')
      .eq('id', id)
      .eq('household_id', householdId)
      .single();
    
    if (fetchError || !savings) {
      return res.status(404).json({ error: 'Savings goal not found' });
    }
    
    if (!isAdmin && savings.user_id !== userId) {
      return res.status(403).json({ error: 'Permission denied' });
    }
    
    const newActive = !savings.active;
    const { error } = await supabase
      .from('savings_goals')
      .update({ active: newActive, updated_at: new Date() })
      .eq('id', id);
    
    if (error) throw error;
    
    await supabase
      .from('notifications')
      .insert({
        user_id: savings.user_id,
        title: newActive ? 'Savings Goal Activated' : 'Savings Goal Deactivated',
        message: newActive 
          ? `Your savings goal "${savings.name}" has been activated.`
          : `Your savings goal "${savings.name}" has been deactivated.`,
        type: newActive ? 'success' : 'info',
        metadata: { savings_id: id, active: newActive }
      });
    
    res.json({ success: true, message: newActive ? 'Savings goal activated' : 'Savings goal deactivated' });
  } catch (error) {
    console.error('Toggle active error:', error);
    res.status(500).json({ error: error.message });
  }
};

// POST /api/savings/bulk-delete - Bulk delete
const bulkDeleteSavings = async (req, res) => {
  try {
    const { ids } = req.body;
    const householdId = req.user.household_id;
    const isAdmin = req.user.is_admin;
    
    if (!isAdmin) {
      return res.status(403).json({ error: 'Only admin can perform bulk delete' });
    }
    
    const { error } = await supabase
      .from('savings_goals')
      .delete()
      .in('id', ids)
      .eq('household_id', householdId);
    
    if (error) throw error;
    
    res.json({ success: true, message: `${ids.length} savings goals deleted successfully` });
  } catch (error) {
    console.error('Bulk delete error:', error);
    res.status(500).json({ error: error.message });
  }
};

// POST /api/savings/bulk-status - Bulk update status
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
      .from('savings_goals')
      .update({ active, updated_at: new Date() })
      .in('id', ids)
      .eq('household_id', householdId);
    
    if (error) throw error;
    
    res.json({ success: true, message: `${ids.length} savings goals ${action}d successfully` });
  } catch (error) {
    console.error('Bulk update status error:', error);
    res.status(500).json({ error: error.message });
  }
};

module.exports = {
  getSavings,
  getAvailableSavings,
  allocateSavings,
  addContribution,
  createSavings,
  updateSavings,
  deleteSavings,
  approveSavings,
  toggleActive,
  bulkDeleteSavings,
  bulkUpdateStatus
};