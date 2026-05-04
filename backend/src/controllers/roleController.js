const supabase = require('../utils/supabaseClient');

// Get all roles for a household
// Get all roles for a household
const getRoles = async (req, res) => {
  try {
    const householdId = req.user.household_id;
    const isAdmin = req.user.is_admin;
    
    // Check if user has permission to view roles
    if (!isAdmin) {
      // Check if user has addFamilyMembers permission
      const userId = req.user.id;
      const { data: user } = await supabase
        .from('users')
        .select('role_id')
        .eq('id', userId)
        .single();
      
      if (user?.role_id) {
        const { data: permissions } = await supabase
          .from('role_permissions')
          .select('permissions(name)')
          .eq('role_id', user.role_id);
        
        const canAddMembers = permissions?.some(p => p.permissions?.name === 'addFamilyMembers');
        
        if (!canAddMembers) {
          return res.status(403).json({ error: 'Permission denied' });
        }
      } else {
        return res.status(403).json({ error: 'Permission denied' });
      }
    }
    
    const { data: roles, error } = await supabase
      .from('roles')
      .select(`
        *,
        role_permissions (
          permission_id,
          permissions:permission_id (id, name, module, description)
        )
      `)
      .eq('household_id', householdId)
      .order('created_at', { ascending: true });
    
    if (error) throw error;
    
    // Format the response
    const formattedRoles = roles.map(role => ({
      id: role.id,
      name: role.name,
      description: role.description,
      household_id: role.household_id,
      created_by: role.created_by,
      created_at: role.created_at,
      updated_at: role.updated_at,
      permissions: role.role_permissions?.map(rp => rp.permissions?.name).filter(Boolean) || []
    }));
    
    res.json({ success: true, roles: formattedRoles });
  } catch (error) {
    console.error('Get roles error:', error);
    res.status(500).json({ error: error.message });
  }
};

// Get single role by ID
const getRoleById = async (req, res) => {
  try {
    const { id } = req.params;
    const householdId = req.user.household_id;
    
    const { data: role, error } = await supabase
      .from('roles')
      .select(`
        *,
        role_permissions (
          permission_id,
          permissions:permission_id (id, name, module, description)
        )
      `)
      .eq('id', id)
      .eq('household_id', householdId)
      .single();
    
    if (error) throw error;
    if (!role) {
      return res.status(404).json({ error: 'Role not found' });
    }
    
    const formattedRole = {
      id: role.id,
      name: role.name,
      description: role.description,
      household_id: role.household_id,
      created_by: role.created_by,
      created_at: role.created_at,
      updated_at: role.updated_at,
      permissions: role.role_permissions?.map(rp => rp.permissions?.name).filter(Boolean) || []
    };
    
    res.json({ success: true, role: formattedRole });
  } catch (error) {
    console.error('Get role error:', error);
    res.status(500).json({ error: error.message });
  }
};

// Create new role
const createRole = async (req, res) => {
  try {
    const { name, description, permissions } = req.body;
    const householdId = req.user.household_id;
    const userId = req.user.id;
    
    if (!name || !name.trim()) {
      return res.status(400).json({ error: 'Role name is required' });
    }
    
    // Check if role with same name exists in household
    const { data: existingRole, error: checkError } = await supabase
      .from('roles')
      .select('id')
      .eq('name', name)
      .eq('household_id', householdId)
      .single();
    
    if (existingRole) {
      return res.status(400).json({ error: 'Role with this name already exists' });
    }
    
    // Create role
    const { data: role, error: roleError } = await supabase
      .from('roles')
      .insert({
        name: name.trim(),
        description: description || null,
        household_id: householdId,
        created_by: userId
      })
      .select()
      .single();
    
    if (roleError) throw roleError;
    
    // Assign permissions if provided
    if (permissions && permissions.length > 0) {
      // Get permission IDs from names
      const { data: permissionRecords, error: permError } = await supabase
        .from('permissions')
        .select('id, name')
        .in('name', permissions);
      
      if (!permError && permissionRecords) {
        const rolePermissions = permissionRecords.map(perm => ({
          role_id: role.id,
          permission_id: perm.id
        }));
        
        const { error: assignError } = await supabase
          .from('role_permissions')
          .insert(rolePermissions);
        
        if (assignError) console.error('Error assigning permissions:', assignError);
      }
    }
    
    // Get the complete role with permissions
    const { data: completeRole, error: fetchError } = await supabase
      .from('roles')
      .select(`
        *,
        role_permissions (
          permission_id,
          permissions:permission_id (id, name, module, description)
        )
      `)
      .eq('id', role.id)
      .single();
    
    const formattedRole = {
      id: completeRole.id,
      name: completeRole.name,
      description: completeRole.description,
      household_id: completeRole.household_id,
      created_by: completeRole.created_by,
      created_at: completeRole.created_at,
      updated_at: completeRole.updated_at,
      permissions: completeRole.role_permissions?.map(rp => rp.permissions?.name).filter(Boolean) || []
    };
    
    res.status(201).json({
      success: true,
      message: 'Role created successfully',
      role: formattedRole
    });
  } catch (error) {
    console.error('Create role error:', error);
    res.status(500).json({ error: error.message });
  }
};

// Update role
const updateRole = async (req, res) => {
  try {
    const { id } = req.params;
    const { name, description, permissions } = req.body;
    const householdId = req.user.household_id;
    
    // Check if role exists and belongs to household
    const { data: existingRole, error: checkError } = await supabase
      .from('roles')
      .select('id, name')
      .eq('id', id)
      .eq('household_id', householdId)
      .single();
    
    if (checkError || !existingRole) {
      return res.status(404).json({ error: 'Role not found' });
    }
    
    // Prevent editing default role name? Optional
    if (existingRole.name === 'Default Member' && name !== 'Default Member') {
      return res.status(400).json({ error: 'Cannot rename the default role' });
    }
    
    // Update role
    const { error: updateError } = await supabase
      .from('roles')
      .update({
        name: name?.trim(),
        description: description || null,
        updated_at: new Date()
      })
      .eq('id', id);
    
    if (updateError) throw updateError;
    
    // Update permissions if provided
    if (permissions !== undefined) {
      // Delete existing permissions
      const { error: deleteError } = await supabase
        .from('role_permissions')
        .delete()
        .eq('role_id', id);
      
      if (deleteError) throw deleteError;
      
      // Insert new permissions
      if (permissions.length > 0) {
        const { data: permissionRecords, error: permError } = await supabase
          .from('permissions')
          .select('id, name')
          .in('name', permissions);
        
        if (!permError && permissionRecords) {
          const rolePermissions = permissionRecords.map(perm => ({
            role_id: id,
            permission_id: perm.id
          }));
          
          const { error: assignError } = await supabase
            .from('role_permissions')
            .insert(rolePermissions);
          
          if (assignError) throw assignError;
        }
      }
    }
    
    // Get updated role with permissions
    const { data: updatedRole, error: fetchError } = await supabase
      .from('roles')
      .select(`
        *,
        role_permissions (
          permission_id,
          permissions:permission_id (id, name, module, description)
        )
      `)
      .eq('id', id)
      .single();
    
    const formattedRole = {
      id: updatedRole.id,
      name: updatedRole.name,
      description: updatedRole.description,
      household_id: updatedRole.household_id,
      created_by: updatedRole.created_by,
      created_at: updatedRole.created_at,
      updated_at: updatedRole.updated_at,
      permissions: updatedRole.role_permissions?.map(rp => rp.permissions?.name).filter(Boolean) || []
    };
    
    res.json({
      success: true,
      message: 'Role updated successfully',
      role: formattedRole
    });
  } catch (error) {
    console.error('Update role error:', error);
    res.status(500).json({ error: error.message });
  }
};

// Delete role
const deleteRole = async (req, res) => {
  try {
    const { id } = req.params;
    const householdId = req.user.household_id;
    
    // Check if role exists
    const { data: role, error: checkError } = await supabase
      .from('roles')
      .select('id, name')
      .eq('id', id)
      .eq('household_id', householdId)
      .single();
    
    if (checkError || !role) {
      return res.status(404).json({ error: 'Role not found' });
    }
    
    // Prevent deleting default role
    if (role.name === 'Default Member') {
      return res.status(400).json({ error: 'Cannot delete the default role' });
    }
    
    // Check if role is assigned to any user
    const { data: usersWithRole, error: userCheckError } = await supabase
      .from('users')
      .select('id')
      .eq('role_id', id)
      .limit(1);
    
    if (usersWithRole && usersWithRole.length > 0) {
      return res.status(400).json({ 
        error: 'Cannot delete role because it is assigned to one or more users. Please reassign those users first.' 
      });
    }
    
    // Delete role (cascade will delete role_permissions)
    const { error: deleteError } = await supabase
      .from('roles')
      .delete()
      .eq('id', id);
    
    if (deleteError) throw deleteError;
    
    res.json({
      success: true,
      message: 'Role deleted successfully'
    });
  } catch (error) {
    console.error('Delete role error:', error);
    res.status(500).json({ error: error.message });
  }
};

// Assign role to user
const assignRoleToUser = async (req, res) => {
  try {
    const { userId, roleId } = req.body;
    const householdId = req.user.household_id;
    
    // Check if user exists and belongs to household
    const { data: user, error: userError } = await supabase
      .from('users')
      .select('id, is_admin')
      .eq('id', userId)
      .eq('household_id', householdId)
      .single();
    
    if (userError || !user) {
      return res.status(404).json({ error: 'User not found' });
    }
    
    // Cannot assign role to admin
    if (user.is_admin) {
      return res.status(400).json({ error: 'Cannot assign role to admin user' });
    }
    
    // Check if role exists
    const { data: role, error: roleError } = await supabase
      .from('roles')
      .select('id')
      .eq('id', roleId)
      .eq('household_id', householdId)
      .single();
    
    if (roleError || !role) {
      return res.status(404).json({ error: 'Role not found' });
    }
    
    // Update user's role
    const { error: updateError } = await supabase
      .from('users')
      .update({ role_id: roleId, updated_at: new Date() })
      .eq('id', userId);
    
    if (updateError) throw updateError;
    
    res.json({
      success: true,
      message: 'Role assigned successfully'
    });
  } catch (error) {
    console.error('Assign role error:', error);
    res.status(500).json({ error: error.message });
  }
};

module.exports = {
  getRoles,
  getRoleById,
  createRole,
  updateRole,
  deleteRole,
  assignRoleToUser
};