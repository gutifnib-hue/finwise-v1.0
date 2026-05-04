const supabase = require('../utils/supabaseClient');

// Get all categories for household
const getCategories = async (req, res) => {
  try {
    const householdId = req.user.household_id;
    
    const { data: categories, error } = await supabase
      .from('categories')
      .select('*')
      .eq('household_id', householdId)
      .order('type', { ascending: true })
      .order('name', { ascending: true });
    
    if (error) throw error;
    
    const incomeCategories = categories.filter(c => c.type === 'income');
    const expenseCategories = categories.filter(c => c.type === 'expense');
    
    res.json({
      success: true,
      income: incomeCategories,
      expense: expenseCategories
    });
  } catch (error) {
    console.error('Get categories error:', error);
    res.status(500).json({ error: error.message });
  }
};

// Create category
const createCategory = async (req, res) => {
  try {
    const { name, type } = req.body;
    const householdId = req.user.household_id;
    
    if (!name || !name.trim()) {
      return res.status(400).json({ error: 'Category name is required' });
    }
    
    if (!type || !['income', 'expense'].includes(type)) {
      return res.status(400).json({ error: 'Valid category type is required' });
    }
    
    // Check if category already exists
    const { data: existing, error: checkError } = await supabase
      .from('categories')
      .select('id')
      .eq('name', name.trim())
      .eq('type', type)
      .eq('household_id', householdId)
      .single();
    
    if (existing) {
      return res.status(400).json({ error: 'Category already exists' });
    }
    
    const { data: category, error } = await supabase
      .from('categories')
      .insert({
        name: name.trim(),
        type,
        household_id: householdId
      })
      .select()
      .single();
    
    if (error) throw error;
    
    res.status(201).json({
      success: true,
      message: 'Category created successfully',
      category
    });
  } catch (error) {
    console.error('Create category error:', error);
    res.status(500).json({ error: error.message });
  }
};

// Update category
const updateCategory = async (req, res) => {
  try {
    const { id } = req.params;
    const { name } = req.body;
    const householdId = req.user.household_id;
    
    if (!name || !name.trim()) {
      return res.status(400).json({ error: 'Category name is required' });
    }
    
    const { data: category, error } = await supabase
      .from('categories')
      .update({ name: name.trim() })
      .eq('id', id)
      .eq('household_id', householdId)
      .select()
      .single();
    
    if (error) throw error;
    if (!category) {
      return res.status(404).json({ error: 'Category not found' });
    }
    
    res.json({
      success: true,
      message: 'Category updated successfully',
      category
    });
  } catch (error) {
    console.error('Update category error:', error);
    res.status(500).json({ error: error.message });
  }
};

// Delete category
const deleteCategory = async (req, res) => {
  try {
    const { id } = req.params;
    const householdId = req.user.household_id;
    
    const { error } = await supabase
      .from('categories')
      .delete()
      .eq('id', id)
      .eq('household_id', householdId);
    
    if (error) throw error;
    
    res.json({
      success: true,
      message: 'Category deleted successfully'
    });
  } catch (error) {
    console.error('Delete category error:', error);
    res.status(500).json({ error: error.message });
  }
};

module.exports = {
  getCategories,
  createCategory,
  updateCategory,
  deleteCategory
};