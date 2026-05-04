const bcrypt = require('bcryptjs');
const supabase = require('../utils/supabaseClient');

// Helper function to get actor display name for notification
const getActorDisplayName = (actorId, actorName, recipientId) => {
  // If the actor is the same as the recipient, show "You"
  if (actorId === recipientId) {
    return 'You';
  }
  // Otherwise show their full name
  return actorName;
};

// Helper function to get user full name from database
const getUserFullName = async (userId) => {
  const { data, error } = await supabase
    .from('users')
    .select('full_name')
    .eq('id', userId)
    .single();
  
  if (error || !data) {
    console.error('Error fetching user name:', error);
    return 'Unknown';
  }
  return data.full_name;
};

// Get all family members
const getFamilyMembers = async (req, res) => {
  try {
    const householdId = req.user.household_id;
    
    const { data: members, error } = await supabase
      .from('users')
      .select('id, full_name, email, is_admin, is_active, role_id, created_at')
      .eq('household_id', householdId)
      .order('created_at', { ascending: true });
    
    if (error) throw error;
    
    res.json({ success: true, members: members || [] });
  } catch (error) {
    console.error('Get family members error:', error);
    res.status(500).json({ error: error.message });
  }
};

// Add family member
const addFamilyMember = async (req, res) => {
  try {
    const { full_name, email, role_id, temporary_password } = req.body;
    const householdId = req.user.household_id;
    
    // Get actor info from database (not from JWT)
    const actorId = req.user.id;
    const actorName = await getUserFullName(actorId);
    
    console.log('=== ADD FAMILY MEMBER ===');
    console.log('Actor ID:', actorId);
    console.log('Actor Name from DB:', actorName);
    console.log('New member:', full_name);
    
    if (!full_name || !email) {
      return res.status(400).json({ error: 'Full name and email are required' });
    }
    
    // Check if user already exists
    const { data: existingUser } = await supabase
      .from('users')
      .select('id')
      .eq('email', email)
      .single();
    
    if (existingUser) {
      return res.status(400).json({ error: 'User with this email already exists' });
    }
    
    // Verify role belongs to this household if provided
    if (role_id) {
      const { data: role, error: roleError } = await supabase
        .from('roles')
        .select('id')
        .eq('id', role_id)
        .eq('household_id', householdId)
        .single();
      
      if (roleError || !role) {
        return res.status(400).json({ error: 'Invalid role selected' });
      }
    }
    
    // Generate temporary password
    const tempPassword = temporary_password || Math.random().toString(36).slice(-10) + '!Aa1';
    const hashedPassword = await bcrypt.hash(tempPassword, 10);
    
    // Create user
    const { data: user, error: userError } = await supabase
      .from('users')
      .insert({
        full_name,
        email,
        password_hash: hashedPassword,
        household_id: householdId,
        is_admin: false,
        is_active: true,
        role_id: role_id || null
      })
      .select('id, full_name, email, is_admin, is_active, role_id, created_at')
      .single();
    
    if (userError) throw userError;
    
    // Get all admins in the household to notify
    const { data: admins } = await supabase
      .from('users')
      .select('id, full_name')
      .eq('household_id', householdId)
      .eq('is_admin', true);
    
    console.log('Notifying admins:', admins?.length || 0);
    
    // Send notification to each admin
    for (const admin of admins) {
      const displayName = getActorDisplayName(actorId, actorName, admin.id);
      console.log(`Sending to admin ${admin.full_name}: ${displayName} added ${full_name}`);
      
      await supabase
        .from('notifications')
        .insert({
          user_id: admin.id,
          title: 'New Family Member',
          message: `${displayName} added ${full_name} to the family.`,
          type: 'info',
          metadata: { member_id: user.id, member_name: full_name, added_by: actorName, actor_id: actorId }
        });
    }
    
    res.status(201).json({
      success: true,
      message: 'Family member added successfully',
      temporary_password: tempPassword,
      member: user
    });
  } catch (error) {
    console.error('Add family member error:', error);
    res.status(500).json({ error: error.message });
  }
};

// Update family member
const updateFamilyMember = async (req, res) => {
  try {
    const { id } = req.params;
    const { full_name, role_id } = req.body;
    const householdId = req.user.household_id;
    
    const actorId = req.user.id;
    const actorName = await getUserFullName(actorId);
    
    console.log('=== UPDATE FAMILY MEMBER ===');
    console.log('Actor ID:', actorId);
    console.log('Actor Name from DB:', actorName);
    console.log('Target member ID:', id);
    
    if (!full_name || full_name.trim() === '') {
      return res.status(400).json({ error: 'Full name is required' });
    }
    
    // Check if member exists
    const { data: existingMember } = await supabase
      .from('users')
      .select('*')
      .eq('id', id)
      .eq('household_id', householdId)
      .single();
    
    if (!existingMember) {
      return res.status(404).json({ error: 'Member not found' });
    }
    
    console.log('Existing member:', existingMember.full_name);
    
    // Cannot edit admin
    if (existingMember.is_admin) {
      return res.status(400).json({ error: 'Cannot edit admin user' });
    }
    
    // Verify role if provided
    if (role_id && role_id !== '') {
      const { data: role } = await supabase
        .from('roles')
        .select('id')
        .eq('id', role_id)
        .eq('household_id', householdId)
        .single();
      
      if (!role) {
        return res.status(400).json({ error: 'Invalid role selected' });
      }
    }
    
    // Update member
    const updateData = {
      full_name: full_name.trim(),
      updated_at: new Date().toISOString()
    };
    
    if (role_id !== undefined) {
      updateData.role_id = role_id === '' ? null : role_id;
    }
    
    const { data: updatedUser, error: updateError } = await supabase
      .from('users')
      .update(updateData)
      .eq('id', id)
      .eq('household_id', householdId)
      .select('id, full_name, email, is_admin, is_active, role_id, created_at')
      .single();
    
    if (updateError) throw updateError;
    
    // Send notification to the updated member (if not updating self)
    if (id !== actorId) {
      const displayName = getActorDisplayName(actorId, actorName, id);
      console.log(`Sending update notification to ${existingMember.full_name}: ${displayName} updated your profile`);
      
      await supabase
        .from('notifications')
        .insert({
          user_id: id,
          title: 'Profile Updated',
          message: `${displayName} updated your profile information.`,
          type: 'info',
          metadata: { updated_by: actorName, actor_id: actorId }
        });
    }
    
    res.json({
      success: true,
      message: 'Member updated successfully',
      member: updatedUser
    });
  } catch (error) {
    console.error('Update family member error:', error);
    res.status(500).json({ error: error.message });
  }
};

// Delete family member
const deleteFamilyMember = async (req, res) => {
  try {
    const { id } = req.params;
    const householdId = req.user.household_id;
    
    const actorId = req.user.id;
    const actorName = await getUserFullName(actorId);
    
    console.log('=== DELETE FAMILY MEMBER ===');
    console.log('Actor ID:', actorId);
    console.log('Actor Name from DB:', actorName);
    console.log('Target member ID:', id);
    
    // Cannot delete yourself
    if (id === actorId) {
      return res.status(400).json({ error: 'Cannot delete your own account' });
    }
    
    // Get member info
    const { data: member } = await supabase
      .from('users')
      .select('full_name, is_admin')
      .eq('id', id)
      .eq('household_id', householdId)
      .single();
    
    if (!member) {
      return res.status(404).json({ error: 'Member not found' });
    }
    
    console.log('Deleting member:', member.full_name);
    
    // Cannot delete admin
    if (member.is_admin) {
      return res.status(400).json({ error: 'Cannot delete admin user' });
    }
    
    // Delete member
    const { error } = await supabase
      .from('users')
      .delete()
      .eq('id', id)
      .eq('household_id', householdId);
    
    if (error) throw error;
    
    // Get all admins to notify
    const { data: admins } = await supabase
      .from('users')
      .select('id, full_name')
      .eq('household_id', householdId)
      .eq('is_admin', true);
    
    console.log('Notifying admins:', admins?.length || 0);
    
    // Notify each admin
    for (const admin of admins) {
      const displayName = getActorDisplayName(actorId, actorName, admin.id);
      console.log(`Sending to admin ${admin.full_name}: ${displayName} removed ${member.full_name}`);
      
      await supabase
        .from('notifications')
        .insert({
          user_id: admin.id,
          title: 'Family Member Removed',
          message: `${displayName} removed ${member.full_name} from the family.`,
          type: 'info',
          metadata: { member_id: id, member_name: member.full_name, removed_by: actorName, actor_id: actorId }
        });
    }
    
    res.json({
      success: true,
      message: 'Member removed successfully'
    });
  } catch (error) {
    console.error('Delete family member error:', error);
    res.status(500).json({ error: error.message });
  }
};

// Reset member password
const resetMemberPassword = async (req, res) => {
  try {
    const { id } = req.params;
    const householdId = req.user.household_id;
    
    const actorId = req.user.id;
    const actorName = await getUserFullName(actorId);
    
    console.log('=== RESET MEMBER PASSWORD ===');
    console.log('Actor ID:', actorId);
    console.log('Actor Name from DB:', actorName);
    console.log('Target member ID:', id);
    
    // Get member info
    const { data: member } = await supabase
      .from('users')
      .select('full_name, is_admin')
      .eq('id', id)
      .eq('household_id', householdId)
      .single();
    
    if (!member) {
      return res.status(404).json({ error: 'Member not found' });
    }
    
    console.log('Resetting password for:', member.full_name);
    
    // Cannot reset admin password
    if (member.is_admin) {
      return res.status(400).json({ error: 'Cannot reset admin password' });
    }
    
    // Generate new temporary password
    const tempPassword = Math.random().toString(36).slice(-10) + '!Aa1';
    const hashedPassword = await bcrypt.hash(tempPassword, 10);
    
    const { error } = await supabase
      .from('users')
      .update({ password_hash: hashedPassword, updated_at: new Date() })
      .eq('id', id)
      .eq('household_id', householdId);
    
    if (error) throw error;
    
    // Send notification to the member
    const displayName = getActorDisplayName(actorId, actorName, id);
    console.log(`Sending password reset notification to ${member.full_name}: ${displayName} reset your password`);
    
    await supabase
      .from('notifications')
      .insert({
        user_id: id,
        title: 'Password Reset',
        message: `${displayName} reset your password. Use the temporary password to log in.`,
        type: 'warning',
        metadata: { reset_by: actorName, actor_id: actorId }
      });
    
    res.json({
      success: true,
      message: 'Password reset successfully',
      temporary_password: tempPassword
    });
  } catch (error) {
    console.error('Reset password error:', error);
    res.status(500).json({ error: error.message });
  }
};

// Toggle member status (activate/deactivate)
const toggleMemberStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { is_active } = req.body;
    const householdId = req.user.household_id;
    
    const actorId = req.user.id;
    const actorName = await getUserFullName(actorId);
    
    console.log('=== TOGGLE MEMBER STATUS ===');
    console.log('Actor ID:', actorId);
    console.log('Actor Name from DB:', actorName);
    console.log('Target member ID:', id);
    console.log('New status:', is_active ? 'active' : 'inactive');
    
    // Cannot deactivate yourself
    if (id === actorId && !is_active) {
      return res.status(400).json({ error: 'Cannot deactivate your own account' });
    }
    
    // Get member info
    const { data: member } = await supabase
      .from('users')
      .select('full_name, is_admin')
      .eq('id', id)
      .eq('household_id', householdId)
      .single();
    
    if (!member) {
      return res.status(404).json({ error: 'Member not found' });
    }
    
    console.log('Toggling status for:', member.full_name);
    
    // Cannot deactivate admin
    if (member.is_admin && !is_active) {
      return res.status(400).json({ error: 'Cannot deactivate admin user' });
    }
    
    // Update status
    const { data: user, error } = await supabase
      .from('users')
      .update({ is_active, updated_at: new Date() })
      .eq('id', id)
      .eq('household_id', householdId)
      .select('id, full_name, email, is_admin, is_active, role_id, created_at')
      .single();
    
    if (error) throw error;
    
    // Send notification to the member
    const displayName = getActorDisplayName(actorId, actorName, id);
    console.log(`Sending status notification to ${member.full_name}: ${displayName} ${is_active ? 'activated' : 'deactivated'} your account`);
    
    await supabase
      .from('notifications')
      .insert({
        user_id: id,
        title: is_active ? 'Account Activated' : 'Account Deactivated',
        message: is_active 
          ? `${displayName} activated your account. You can now log in.`
          : `${displayName} deactivated your account. Please contact your family admin.`,
        type: is_active ? 'success' : 'error',
        metadata: { status: is_active, updated_by: actorName, actor_id: actorId }
      });
    
    res.json({
      success: true,
      message: `Member ${is_active ? 'activated' : 'deactivated'} successfully`,
      member: user
    });
  } catch (error) {
    console.error('Toggle member status error:', error);
    res.status(500).json({ error: error.message });
  }
};

module.exports = {
  getFamilyMembers,
  addFamilyMember,
  updateFamilyMember,
  deleteFamilyMember,
  resetMemberPassword,
  toggleMemberStatus
};