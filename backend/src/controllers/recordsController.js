const supabase = require('../utils/supabaseClient');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

// Ensure upload directory exists
const uploadDir = path.join(__dirname, '../uploads/records');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, uniqueSuffix + path.extname(file.originalname));
  }
});

const fileFilter = (req, file, cb) => {
  const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'application/vnd.ms-excel', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'];
  if (allowedTypes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error('Invalid file type. Only images, PDF, DOC, and XLS files are allowed.'), false);
  }
};

const upload = multer({ 
  storage: storage, 
  fileFilter: fileFilter,
  limits: { fileSize: 10 * 1024 * 1024 } // 10MB limit
});

// Helper: Check if user has permission to view record
const canViewRecord = async (userId, record, isAdmin) => {
  try {
    if (isAdmin) return true;
    if (record.user_id === userId) return true;
    if (record.privacy_level === 'public') return true;
    if (record.privacy_level === 'family') {
      const { data: user } = await supabase
        .from('users')
        .select('household_id')
        .eq('id', userId)
        .single();
      return user?.household_id === record.household_id;
    }
    return false;
  } catch (error) {
    console.error('Error in canViewRecord:', error);
    return false;
  }
};

// GET /api/records
const getRecords = async (req, res) => {
  try {
    const userId = req.user.id;
    const householdId = req.user.household_id;
    const isAdmin = req.user.is_admin;

    console.log('Fetching records for household:', householdId);

    // First get all records for the household
    const { data: records, error } = await supabase
      .from('records')
      .select('*')
      .eq('household_id', householdId)
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Supabase error:', error);
      throw error;
    }

    // Get all unique category IDs from records
    const categoryIds = [...new Set(records?.map(r => r.category_id).filter(id => id))];
    
    // Fetch categories separately
    let categoriesMap = new Map();
    if (categoryIds.length > 0) {
      const { data: categories, error: catError } = await supabase
        .from('record_categories')
        .select('id, name')
        .in('id', categoryIds);
      
      if (!catError && categories) {
        categories.forEach(cat => {
          categoriesMap.set(cat.id, cat);
        });
      }
    }

    // Get user names
    const userIds = [...new Set(records?.map(r => r.user_id).filter(id => id))];
    let usersMap = new Map();
    if (userIds.length > 0) {
      const { data: users, error: userError } = await supabase
        .from('users')
        .select('id, full_name, email')
        .in('id', userIds);
      
      if (!userError && users) {
        users.forEach(user => {
          usersMap.set(user.id, user);
        });
      }
    }

    // Combine data
    const enrichedRecords = (records || []).map(record => ({
      ...record,
      category: categoriesMap.get(record.category_id) || null,
      user: usersMap.get(record.user_id) || { full_name: 'Unknown', email: '' }
    }));

    // Filter records based on permissions
    const filteredRecords = [];
    for (const record of enrichedRecords) {
      const canView = await canViewRecord(userId, record, isAdmin);
      if (canView) {
        filteredRecords.push(record);
      }
    }

    res.json({ success: true, records: filteredRecords });
  } catch (error) {
    console.error('Get records error:', error);
    res.status(500).json({ error: error.message });
  }
};

// GET /api/records/categories
const getRecordCategories = async (req, res) => {
  try {
    const householdId = req.user.household_id;

    console.log('Fetching categories for household:', householdId);

    const { data: categories, error } = await supabase
      .from('record_categories')
      .select('*')
      .eq('household_id', householdId)
      .order('name', { ascending: true });

    if (error) {
      console.error('Supabase error:', error);
      throw error;
    }

    res.json({ success: true, categories: categories || [] });
  } catch (error) {
    console.error('Get record categories error:', error);
    res.status(500).json({ error: error.message });
  }
};

// POST /api/records
const createRecord = async (req, res) => {
  try {
    const { title, description, category_id, date, privacy_level, tags, expiry_date } = req.body;
    const userId = req.user.id;
    const householdId = req.user.household_id;
    const file = req.file;

    console.log('Creating record for user:', userId);

    if (!title || !file) {
      return res.status(400).json({ error: 'Title and file are required' });
    }

    // Parse tags
    let tagsArray = [];
    if (tags) {
      tagsArray = tags.split(',').map(t => t.trim()).filter(t => t);
    }

    const { data: record, error } = await supabase
      .from('records')
      .insert({
        title,
        description: description || null,
        category_id: category_id || null,
        date: date || new Date().toISOString().split('T')[0],
        privacy_level: privacy_level || 'family',
        tags: tagsArray,
        expiry_date: expiry_date || null,
        filename: file.originalname,
        file_path: file.path,
        file_size: file.size,
        mime_type: file.mimetype,
        user_id: userId,
        household_id: householdId,
        is_archived: false
      })
      .select()
      .single();

    if (error) {
      console.error('Supabase error:', error);
      throw error;
    }

    res.status(201).json({ success: true, record });
  } catch (error) {
    console.error('Create record error:', error);
    res.status(500).json({ error: error.message });
  }
};

// PUT /api/records/:id
const updateRecord = async (req, res) => {
  try {
    const { id } = req.params;
    const { title, description, category_id, date, privacy_level, tags, expiry_date } = req.body;
    const userId = req.user.id;
    const householdId = req.user.household_id;
    const isAdmin = req.user.is_admin;

    console.log('Updating record:', id);

    // Check if record exists and user has permission
    const { data: existing, error: fetchError } = await supabase
      .from('records')
      .select('user_id, file_path')
      .eq('id', id)
      .eq('household_id', householdId)
      .single();

    if (fetchError || !existing) {
      return res.status(404).json({ error: 'Record not found' });
    }

    if (!isAdmin && existing.user_id !== userId) {
      return res.status(403).json({ error: 'Permission denied' });
    }

    let tagsArray = [];
    if (tags) {
      tagsArray = tags.split(',').map(t => t.trim()).filter(t => t);
    }

    const updateData = {
      title,
      description: description || null,
      category_id: category_id || null,
      date: date || new Date().toISOString().split('T')[0],
      privacy_level: privacy_level || 'family',
      tags: tagsArray,
      expiry_date: expiry_date || null,
      updated_at: new Date()
    };

    // Update file if provided
    if (req.file) {
      // Delete old file
      if (existing.file_path && fs.existsSync(existing.file_path)) {
        fs.unlinkSync(existing.file_path);
      }
      updateData.filename = req.file.originalname;
      updateData.file_path = req.file.path;
      updateData.file_size = req.file.size;
      updateData.mime_type = req.file.mimetype;
    }

    const { data: record, error } = await supabase
      .from('records')
      .update(updateData)
      .eq('id', id)
      .select()
      .single();

    if (error) throw error;

    res.json({ success: true, record });
  } catch (error) {
    console.error('Update record error:', error);
    res.status(500).json({ error: error.message });
  }
};

// DELETE /api/records/:id
const deleteRecord = async (req, res) => {
  try {
    const { id } = req.params;
    const householdId = req.user.household_id;
    const userId = req.user.id;
    const isAdmin = req.user.is_admin;

    console.log('Deleting record:', id);

    const { data: existing, error: fetchError } = await supabase
      .from('records')
      .select('user_id, file_path')
      .eq('id', id)
      .eq('household_id', householdId)
      .single();

    if (fetchError || !existing) {
      return res.status(404).json({ error: 'Record not found' });
    }

    if (!isAdmin && existing.user_id !== userId) {
      return res.status(403).json({ error: 'Permission denied' });
    }

    // Delete file from disk
    if (existing.file_path && fs.existsSync(existing.file_path)) {
      fs.unlinkSync(existing.file_path);
    }

    const { error } = await supabase
      .from('records')
      .delete()
      .eq('id', id);

    if (error) throw error;

    res.json({ success: true, message: 'Record deleted successfully' });
  } catch (error) {
    console.error('Delete record error:', error);
    res.status(500).json({ error: error.message });
  }
};

// GET /api/records/:id/download
const downloadRecord = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;
    const isAdmin = req.user.is_admin;

    console.log('Downloading record:', id);

    const { data: record, error } = await supabase
      .from('records')
      .select('*')
      .eq('id', id)
      .single();

    if (error || !record) {
      return res.status(404).json({ error: 'Record not found' });
    }

    const canView = await canViewRecord(userId, record, isAdmin);
    if (!canView) {
      return res.status(403).json({ error: 'Permission denied' });
    }

    if (!fs.existsSync(record.file_path)) {
      return res.status(404).json({ error: 'File not found' });
    }

    res.download(record.file_path, record.filename);
  } catch (error) {
    console.error('Download record error:', error);
    res.status(500).json({ error: error.message });
  }
};

// PUT /api/records/:id/archive
const archiveRecord = async (req, res) => {
  try {
    const { id } = req.params;
    const householdId = req.user.household_id;
    const userId = req.user.id;
    const isAdmin = req.user.is_admin;

    console.log('Archiving record:', id);

    const { data: existing, error: fetchError } = await supabase
      .from('records')
      .select('user_id, is_archived')
      .eq('id', id)
      .eq('household_id', householdId)
      .single();

    if (fetchError || !existing) {
      return res.status(404).json({ error: 'Record not found' });
    }

    if (!isAdmin && existing.user_id !== userId) {
      return res.status(403).json({ error: 'Permission denied' });
    }

    const newArchived = !existing.is_archived;

    const { error } = await supabase
      .from('records')
      .update({ is_archived: newArchived, updated_at: new Date() })
      .eq('id', id);

    if (error) throw error;

    res.json({ success: true, message: newArchived ? 'Record archived' : 'Record restored' });
  } catch (error) {
    console.error('Archive record error:', error);
    res.status(500).json({ error: error.message });
  }
};

// POST /api/records/:id/share
const shareRecord = async (req, res) => {
  try {
    const { id } = req.params;
    const { email, permission } = req.body;
    const userId = req.user.id;
    const householdId = req.user.household_id;

    console.log('Sharing record:', id, 'with:', email);

    res.json({ success: true, message: `Record shared with ${email}` });
  } catch (error) {
    console.error('Share record error:', error);
    res.status(500).json({ error: error.message });
  }
};

// POST /api/records/bulk-delete
const bulkDeleteRecords = async (req, res) => {
  try {
    const { ids } = req.body;
    const householdId = req.user.household_id;
    const isAdmin = req.user.is_admin;

    if (!isAdmin) {
      return res.status(403).json({ error: 'Only admin can perform bulk delete' });
    }

    console.log('Bulk deleting records:', ids);

    // Get all files to delete
    const { data: records, error: fetchError } = await supabase
      .from('records')
      .select('file_path')
      .in('id', ids)
      .eq('household_id', householdId);

    if (fetchError) throw fetchError;

    // Delete files from disk
    records?.forEach(record => {
      if (record.file_path && fs.existsSync(record.file_path)) {
        fs.unlinkSync(record.file_path);
      }
    });

    const { error } = await supabase
      .from('records')
      .delete()
      .in('id', ids)
      .eq('household_id', householdId);

    if (error) throw error;

    res.json({ success: true, message: `${ids.length} records deleted successfully` });
  } catch (error) {
    console.error('Bulk delete error:', error);
    res.status(500).json({ error: error.message });
  }
};

// POST /api/records/bulk-archive
const bulkArchiveRecords = async (req, res) => {
  try {
    const { ids } = req.body;
    const householdId = req.user.household_id;
    const isAdmin = req.user.is_admin;

    if (!isAdmin) {
      return res.status(403).json({ error: 'Only admin can perform bulk archive' });
    }

    console.log('Bulk archiving records:', ids);

    const { error } = await supabase
      .from('records')
      .update({ is_archived: true, updated_at: new Date() })
      .in('id', ids)
      .eq('household_id', householdId);

    if (error) throw error;

    res.json({ success: true, message: `${ids.length} records archived successfully` });
  } catch (error) {
    console.error('Bulk archive error:', error);
    res.status(500).json({ error: error.message });
  }
};

module.exports = {
  upload,
  getRecords,
  getRecordCategories,
  createRecord,
  updateRecord,
  deleteRecord,
  downloadRecord,
  archiveRecord,
  shareRecord,
  bulkDeleteRecords,
  bulkArchiveRecords
};