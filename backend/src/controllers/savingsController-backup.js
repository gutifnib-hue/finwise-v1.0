const supabase = require('../utils/supabaseClient');

// Get all savings goals based on permissions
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

// Create savings goal
const createSavings = async (req, res) => {
  try {
    const {
      name, target_amount, target_date, strategy,
      is_recurring, recurring_frequency, recurring_start_date,
      recurring_end_date, auto_add, send_reminder
    } = req.body;
    
    const userId = req.user.id;
    const householdId = req.user.household_id;
    const isAdmin = req.user.is_admin;
    
    const { data: userData, error: userError } = await supabase
      .from('users')
      .select('full_name')
      .eq('id', userId)
      .single();
    
    const userName = userData?.full_name || 'Unknown';
    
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
  is_recurring: is_recurring || false,
  recurring_frequency: is_recurring ? recurring_frequency : null,
  recurring_start_date: is_recurring && recurring_start_date ? recurring_start_date : null,
  recurring_end_date: is_recurring && recurring_end_date ? recurring_end_date : null,
  auto_add: is_recurring ? (auto_add || false) : false,
  send_reminder: is_recurring ? (send_reminder || false) : false,
  status,
  active: true  // Add this line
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
          message: `You created a new savings goal "${name}" with target ${target_amount} ETB.`,
          type: 'success',
          metadata: { savings_id: savings.id, name, target_amount }
        });
      
      if (is_recurring) {
        await supabase
          .from('notifications')
          .insert({
            user_id: userId,
            title: 'Recurring Savings Set',
            message: `Your savings goal "${name}" is now recurring (${recurring_frequency}).`,
            type: 'info',
            metadata: { savings_id: savings.id, frequency: recurring_frequency }
          });
      }
    }
    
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
            title: 'New Savings Goal Request',
            message: `${userName} requested to create a savings goal "${name}" with target ${target_amount} ETB.`,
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

// Update savings goal
const updateSavings = async (req, res) => {
  try {
    const { id } = req.params;
    const {
      name, target_amount, target_date, strategy,
      is_recurring, recurring_frequency, recurring_start_date,
      recurring_end_date, auto_add, send_reminder
    } = req.body;
    
    const userId = req.user.id;
    const householdId = req.user.household_id;
    const isAdmin = req.user.is_admin;
    
    const { data: existing, error: fetchError } = await supabase
      .from('savings_goals')
      .select('user_id, status, is_recurring, name')
      .eq('id', id)
      .eq('household_id', householdId)
      .single();
    
    if (fetchError || !existing) {
      return res.status(404).json({ error: 'Savings goal not found' });
    }
    
    const isOwner = existing.user_id === userId;
    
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
        
        hasEditOwnPermission = permissions?.some(p => p.permissions?.name === 'editOwnSavings');
      }
    }
    
    if (!isAdmin && !(isOwner && hasEditOwnPermission)) {
      return res.status(403).json({ error: 'Permission denied' });
    }
    
    const updateData = {
      name: name.trim(),
      target_amount: parseFloat(target_amount),
      target_date: target_date || null,
      strategy: strategy || null,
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
    
    const { data: savings, error } = await supabase
      .from('savings_goals')
      .update(updateData)
      .eq('id', id)
      .select()
      .single();
    
    if (error) throw error;
    
    if (existing.is_recurring !== is_recurring) {
      const message = is_recurring
        ? `Your savings goal "${name}" has been converted to a recurring goal (${recurring_frequency}).`
        : `Your recurring savings goal "${name}" has been converted to a one-time goal.`;
      
      await supabase
        .from('notifications')
        .insert({
          user_id: existing.user_id,
          title: is_recurring ? 'Savings Goal Now Recurring' : 'Recurring Savings Stopped',
          message: message,
          type: 'info',
          metadata: { savings_id: id, is_recurring }
        });
    }
    
    res.json({ success: true, message: 'Savings goal updated successfully', savings });
  } catch (error) {
    console.error('Update savings error:', error);
    res.status(500).json({ error: error.message });
  }
};

// Delete savings goal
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
        
        hasDeleteOwnPermission = permissions?.some(p => p.permissions?.name === 'deleteOwnSavings');
      }
    }
    
    if (!isAdmin && !(isOwner && hasDeleteOwnPermission)) {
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

// Add contribution to savings goal
const addContribution = async (req, res) => {
  try {
    const { id } = req.params;
    const { amount, date } = req.body;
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
    
    const newAmount = savings.current_amount + parseFloat(amount);
    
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
      .insert({
        goal_id: id,
        month: date || new Date().toISOString().split('T')[0],
        amount: parseFloat(amount)
      });
    
    await supabase
      .from('notifications')
      .insert({
        user_id: savings.user_id,
        title: 'Contribution Added',
        message: `${amount} ETB has been added to your savings goal "${savings.name}". Current: ${newAmount.toLocaleString()} / ${savings.target_amount.toLocaleString()} ETB`,
        type: 'success',
        metadata: { savings_id: id, amount, new_amount: newAmount }
      });
    
    res.json({ success: true, message: 'Contribution added successfully', savings: updated });
  } catch (error) {
    console.error('Add contribution error:', error);
    res.status(500).json({ error: error.message });
  }
};

// Approve or reject savings goal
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
        metadata: { savings_id: id, status: newStatus, reason: reason || null, admin: adminName }
      });
    
    res.json({ success: true, message: `Savings goal ${action}d successfully` });
  } catch (error) {
    console.error('Approve savings error:', error);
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
    
    const { data: savings, error: fetchError } = await supabase
      .from('savings_goals')
      .select('active, name, user_id, is_recurring')
      .eq('id', id)
      .eq('household_id', householdId)
      .single();
    
    if (fetchError || !savings) {
      return res.status(404).json({ error: 'Savings goal not found' });
    }
    
    let hasManageOwnPermission = false;
    if (!isAdmin && savings.user_id === userId) {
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
        
        hasManageOwnPermission = permissions?.some(p => p.permissions?.name === 'manageOwnSavingsStatus');
      }
    }
    
    if (!isAdmin && !(savings.user_id === userId && hasManageOwnPermission)) {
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
    
    res.json({ 
      success: true, 
      message: newActive ? 'Savings goal activated successfully' : 'Savings goal deactivated successfully' 
    });
  } catch (error) {
    console.error('Toggle active error:', error);
    res.status(500).json({ error: error.message });
  }
};

// Bulk delete savings goals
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

// Bulk update status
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
  createSavings,
  updateSavings,
  deleteSavings,
  addContribution,
  approveSavings,
  toggleActive,
  bulkDeleteSavings,
  bulkUpdateStatus
};