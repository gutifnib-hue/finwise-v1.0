const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const supabase = require('../utils/supabaseClient');

// Register user - Each registration creates a NEW household
// First user in THAT household becomes Admin
const register = async (req, res) => {
  try {
    const { fullName, email, password, householdName } = req.body;

    console.log('=== REGISTRATION REQUEST ===');
    console.log('Request body:', { fullName, email, householdName, passwordLength: password?.length });

    // Validation
    if (!fullName || !email || !password || !householdName) {
      console.log('Missing required fields');
      return res.status(400).json({ 
        error: 'All fields are required: fullName, email, password, householdName' 
      });
    }

    // Check if user with this email already exists (across ANY household)
    const { data: existingUser, error: userCheckError } = await supabase
      .from('users')
      .select('email')
      .eq('email', email)
      .single();

    if (existingUser) {
      console.log('User already exists:', email);
      return res.status(400).json({ error: 'User with this email already exists' });
    }

    // Hash password
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    // STEP 1: Create NEW household for this user
    console.log('Creating NEW household for user:', householdName);
    const { data: newHousehold, error: householdError } = await supabase
      .from('households')
      .insert({ name: householdName })
      .select()
      .single();

    if (householdError) {
      console.error('Household creation error:', householdError);
      return res.status(500).json({ error: 'Failed to create household: ' + householdError.message });
    }
    
    const household = newHousehold;
    const householdId = household.id;
    console.log('Household created:', household);

    // STEP 2: Create default roles for this household
    console.log('Creating default roles for household...');
    
    // Create Admin role
    const { data: adminRole, error: adminRoleError } = await supabase
      .from('roles')
      .insert({
        name: 'Admin',
        description: 'Full access to all features',
        household_id: householdId,
        created_by: null  // Will be updated after user is created
      })
      .select()
      .single();

    if (adminRoleError) {
      console.error('Admin role creation error:', adminRoleError);
      // Clean up household
      await supabase.from('households').delete().eq('id', householdId);
      return res.status(500).json({ error: 'Failed to create admin role' });
    }

    // Create Member role
    const { data: memberRole, error: memberRoleError } = await supabase
      .from('roles')
      .insert({
        name: 'Member',
        description: 'Standard member access',
        household_id: householdId,
        created_by: null
      })
      .select()
      .single();

    if (memberRoleError) {
      console.error('Member role creation error:', memberRoleError);
    }

    // Create Viewer role
    const { data: viewerRole, error: viewerRoleError } = await supabase
      .from('roles')
      .insert({
        name: 'Viewer',
        description: 'Read-only access',
        household_id: householdId,
        created_by: null
      })
      .select()
      .single();

    if (viewerRoleError) {
      console.error('Viewer role creation error:', viewerRoleError);
    }

    // STEP 3: Get all permissions
    const { data: allPermissions, error: permError } = await supabase
      .from('permissions')
      .select('id, name');

    if (permError) {
      console.error('Error fetching permissions:', permError);
    }

    // STEP 4: Assign ALL permissions to Admin role
    if (adminRole && allPermissions && allPermissions.length > 0) {
      console.log(`Assigning ${allPermissions.length} permissions to Admin role`);
      
      for (const perm of allPermissions) {
        await supabase
          .from('role_permissions')
          .insert({ role_id: adminRole.id, permission_id: perm.id });
      }
    }

    // Assign basic permissions to Member role
    if (memberRole && allPermissions) {
      const memberPermissions = allPermissions.filter(p => 
        p.name.includes('viewOwn') || 
        p.name.includes('add') || 
        p.name === 'viewDashboard'
      );
      
      console.log(`Assigning ${memberPermissions.length} permissions to Member role`);
      
      for (const perm of memberPermissions) {
        await supabase
          .from('role_permissions')
          .insert({ role_id: memberRole.id, permission_id: perm.id });
      }
    }

    // Assign view-only permissions to Viewer role
    if (viewerRole && allPermissions) {
      const viewerPermissions = allPermissions.filter(p => 
        p.name.includes('view') || 
        p.name === 'viewDashboard'
      );
      
      console.log(`Assigning ${viewerPermissions.length} permissions to Viewer role`);
      
      for (const perm of viewerPermissions) {
        await supabase
          .from('role_permissions')
          .insert({ role_id: viewerRole.id, permission_id: perm.id });
      }
    }

    // STEP 5: Create user as ADMIN for this household
    console.log('Creating ADMIN user for household...');
    const { data: user, error: userError } = await supabase
      .from('users')
      .insert({
        full_name: fullName,
        email: email,
        password_hash: hashedPassword,
        household_id: householdId,
        is_admin: true,  // First user in household is ADMIN
        is_active: true,
        role_id: adminRole ? adminRole.id : null
      })
      .select()
      .single();

    if (userError) {
      console.error('User creation error:', userError);
      // Clean up: delete household and roles
      await supabase.from('households').delete().eq('id', householdId);
      return res.status(500).json({ error: 'Failed to create user: ' + userError.message });
    }

    // Update roles with created_by
    if (adminRole) {
      await supabase
        .from('roles')
        .update({ created_by: user.id })
        .eq('id', adminRole.id);
    }
    if (memberRole) {
      await supabase
        .from('roles')
        .update({ created_by: user.id })
        .eq('id', memberRole.id);
    }
    if (viewerRole) {
      await supabase
        .from('roles')
        .update({ created_by: user.id })
        .eq('id', viewerRole.id);
    }

    console.log('USER CREATED SUCCESSFULLY:');
    console.log('  ID:', user.id);
    console.log('  Email:', user.email);
    console.log('  Full Name:', user.full_name);
    console.log('  Is Admin:', user.is_admin);
    console.log('  Household ID:', householdId);
    console.log('  Household Name:', householdName);

    // Generate JWT token for auto-login (optional)
    const token = jwt.sign(
      { 
        id: user.id, 
        email: user.email, 
        household_id: user.household_id,
        is_admin: user.is_admin
      },
      process.env.JWT_SECRET || 'finwise-secret-key',
      { expiresIn: '7d' }
    );

    // Prepare response
    const userResponse = {
      id: user.id,
      email: user.email,
      full_name: user.full_name,
      household_id: user.household_id,
      household_name: householdName,
      is_admin: user.is_admin,
      is_active: user.is_active,
      created_at: user.created_at
    };

    console.log('=== REGISTRATION SUCCESS ===');
    console.log('New household created with admin user');

    res.status(201).json({
      success: true,
      message: 'Account and household created successfully!',
      token,  // Optional: auto-login after registration
      user: userResponse
    });
  } catch (error) {
    console.error('=== REGISTRATION ERROR ===');
    console.error(error);
    res.status(500).json({ error: 'Internal server error: ' + error.message });
  }
};

// Login user - Works for any user in any household
const login = async (req, res) => {
  try {
    const { email, password } = req.body;

    console.log('=== LOGIN REQUEST ===');
    console.log('Email:', email);

    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required' });
    }

    // Get user with household info
    const { data: user, error: userError } = await supabase
      .from('users')
      .select(`
        *,
        household:households(*)
      `)
      .eq('email', email)
      .single();

    if (userError || !user) {
      console.log('User not found:', email);
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    console.log('User found in database:');
    console.log('  ID:', user.id);
    console.log('  Email:', user.email);
    console.log('  Is Admin:', user.is_admin);
    console.log('  Household:', user.household?.name);

    // Check password
    const isValidPassword = await bcrypt.compare(password, user.password_hash);
    if (!isValidPassword) {
      console.log('Invalid password for user:', email);
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    // Check if user is active
    if (!user.is_active) {
      return res.status(401).json({ error: 'Account is deactivated. Please contact your admin.' });
    }

    // Generate JWT
    const token = jwt.sign(
      { 
        id: user.id, 
        email: user.email, 
        household_id: user.household_id,
        is_admin: user.is_admin
      },
      process.env.JWT_SECRET || 'finwise-secret-key',
      { expiresIn: '7d' }
    );

    // Remove password from response
    delete user.password_hash;

    const userResponse = {
      id: user.id,
      email: user.email,
      full_name: user.full_name,
      household_id: user.household_id,
      household_name: user.household?.name,
      is_admin: user.is_admin,
      is_active: user.is_active,
      created_at: user.created_at
    };

    console.log('=== LOGIN SUCCESS ===');
    console.log('User:', email);
    console.log('Is Admin:', userResponse.is_admin);

    res.json({
      success: true,
      token,
      user: userResponse
    });
  } catch (error) {
    console.error('=== LOGIN ERROR ===');
    console.error(error);
    res.status(500).json({ error: 'Internal server error: ' + error.message });
  }
};

// Get user permissions
const getPermissions = async (req, res) => {
  try {
    const userId = req.user.id;
    const isAdmin = req.user.is_admin;

    console.log('Get permissions for user:', userId, 'Is Admin:', isAdmin);

    // If admin, return all permissions
    if (isAdmin) {
      const { data: allPermissions, error } = await supabase
        .from('permissions')
        .select('name');

      if (error) throw error;
      
      console.log('Admin granted all', allPermissions.length, 'permissions');
      return res.json({
        permissions: allPermissions.map(p => p.name)
      });
    }

    // Get user's role and permissions
    const { data: user, error: userError } = await supabase
      .from('users')
      .select('role_id')
      .eq('id', userId)
      .single();

    if (userError || !user?.role_id) {
      return res.json({ permissions: [] });
    }

    const { data: permissions, error: permError } = await supabase
      .from('role_permissions')
      .select(`
        permissions:permission_id(name)
      `)
      .eq('role_id', user.role_id);

    if (permError) throw permError;

    const userPermissions = permissions
      .map(p => p.permissions?.name)
      .filter(Boolean);

    res.json({ permissions: userPermissions });
  } catch (error) {
    console.error('Get permissions error:', error);
    res.status(500).json({ error: error.message });
  }
};

// Update user profile
const updateProfile = async (req, res) => {
  try {
    const userId = req.user.id;
    const { full_name } = req.body;

    if (!full_name || !full_name.trim()) {
      return res.status(400).json({ error: 'Full name is required' });
    }

    const { data: user, error } = await supabase
      .from('users')
      .update({ 
        full_name: full_name.trim(),
        updated_at: new Date()
      })
      .eq('id', userId)
      .select()
      .single();

    if (error) throw error;

    res.json({
      success: true,
      message: 'Profile updated successfully',
      user: {
        id: user.id,
        email: user.email,
        full_name: user.full_name,
        is_admin: user.is_admin
      }
    });
  } catch (error) {
    console.error('Update profile error:', error);
    res.status(500).json({ error: error.message });
  }
};

// Update password
const updatePassword = async (req, res) => {
  try {
    const userId = req.user.id;
    const { current_password, new_password } = req.body;

    if (!current_password || !new_password) {
      return res.status(400).json({ error: 'Current password and new password are required' });
    }

    if (new_password.length < 6) {
      return res.status(400).json({ error: 'New password must be at least 6 characters' });
    }

    // Get user with current password
    const { data: user, error: userError } = await supabase
      .from('users')
      .select('password_hash')
      .eq('id', userId)
      .single();

    if (userError) throw userError;

    // Verify current password
    const isValid = await bcrypt.compare(current_password, user.password_hash);
    if (!isValid) {
      return res.status(401).json({ error: 'Current password is incorrect' });
    }

    // Hash new password
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(new_password, salt);

    // Update password
    const { error: updateError } = await supabase
      .from('users')
      .update({ 
        password_hash: hashedPassword,
        updated_at: new Date()
      })
      .eq('id', userId);

    if (updateError) throw updateError;

    res.json({
      success: true,
      message: 'Password updated successfully'
    });
  } catch (error) {
    console.error('Update password error:', error);
    res.status(500).json({ error: error.message });
  }
};

module.exports = { register, login, getPermissions, updateProfile, updatePassword };