const express = require('express');
const supabase = require('../utils/supabaseClient');
const { protect } = require('../middleware/authMiddleware');

const router = express.Router();

// All routes require authentication
router.use(protect);

// ============ INCOME GOALS ============

// GET /api/income-goals - Get all income goals for user's household
router.get('/income-goals', async (req, res) => {
  try {
    const userId = req.user.id;
    const householdId = req.user.household_id;
    const isAdmin = req.user.is_admin;

    let query = supabase
      .from('income_goals')
      .select('*')
      .eq('household_id', householdId);

    if (!isAdmin) {
      query = query.eq('user_id', userId);
    }

    const { data: goals, error } = await query.order('created_at', { ascending: false });

    if (error) throw error;

    res.json(goals || []);
  } catch (error) {
    console.error('Error fetching income goals:', error);
    res.status(500).json({ error: error.message });
  }
});

// POST /api/income-goals - Create a new income goal
router.post('/income-goals', async (req, res) => {
  try {
    const { name, target_amount, target_date, strategy, category_id, status } = req.body;
    const userId = req.user.id;
    const householdId = req.user.household_id;

    if (!name || !target_amount) {
      return res.status(400).json({ error: 'Name and target amount are required' });
    }

    const { data: goal, error } = await supabase
      .from('income_goals')
      .insert({
        name,
        target_amount: parseFloat(target_amount),
        target_date: target_date || null,
        strategy: strategy || null,
        category_id: category_id || null,
        status: status || 'active',
        current_amount: 0,
        progress: 0,
        user_id: userId,
        household_id: householdId
      })
      .select()
      .single();

    if (error) throw error;

    res.status(201).json(goal);
  } catch (error) {
    console.error('Error creating income goal:', error);
    res.status(500).json({ error: error.message });
  }
});

// PUT /api/income-goals/:id - Update an income goal
router.put('/income-goals/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { name, target_amount, target_date, strategy, category_id, status, current_amount } = req.body;
    const userId = req.user.id;
    const householdId = req.user.household_id;
    const isAdmin = req.user.is_admin;

    // First check if user has permission
    const { data: existing, error: checkError } = await supabase
      .from('income_goals')
      .select('user_id')
      .eq('id', id)
      .eq('household_id', householdId)
      .single();

    if (checkError || !existing) {
      return res.status(404).json({ error: 'Goal not found' });
    }

    if (!isAdmin && existing.user_id !== userId) {
      return res.status(403).json({ error: 'Permission denied' });
    }

    // Calculate progress if current_amount is provided
    let progress = null;
    if (current_amount !== undefined && target_amount) {
      progress = (parseFloat(current_amount) / parseFloat(target_amount)) * 100;
      progress = Math.min(progress, 100);
    }

    const updateData = {};
    if (name !== undefined) updateData.name = name;
    if (target_amount !== undefined) updateData.target_amount = parseFloat(target_amount);
    if (target_date !== undefined) updateData.target_date = target_date;
    if (strategy !== undefined) updateData.strategy = strategy;
    if (category_id !== undefined) updateData.category_id = category_id;
    if (status !== undefined) updateData.status = status;
    if (current_amount !== undefined) updateData.current_amount = parseFloat(current_amount);
    if (progress !== null) updateData.progress = progress;
    updateData.updated_at = new Date();

    const { data: goal, error } = await supabase
      .from('income_goals')
      .update(updateData)
      .eq('id', id)
      .select()
      .single();

    if (error) throw error;

    res.json(goal);
  } catch (error) {
    console.error('Error updating income goal:', error);
    res.status(500).json({ error: error.message });
  }
});

// DELETE /api/income-goals/:id - Delete an income goal
router.delete('/income-goals/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const householdId = req.user.household_id;
    const userId = req.user.id;
    const isAdmin = req.user.is_admin;

    const { data: existing, error: checkError } = await supabase
      .from('income_goals')
      .select('user_id')
      .eq('id', id)
      .eq('household_id', householdId)
      .single();

    if (checkError || !existing) {
      return res.status(404).json({ error: 'Goal not found' });
    }

    if (!isAdmin && existing.user_id !== userId) {
      return res.status(403).json({ error: 'Permission denied' });
    }

    const { error } = await supabase
      .from('income_goals')
      .delete()
      .eq('id', id);

    if (error) throw error;

    res.json({ message: 'Goal deleted successfully' });
  } catch (error) {
    console.error('Error deleting income goal:', error);
    res.status(500).json({ error: error.message });
  }
});

// POST /api/income-goals/:id/apply - Apply a goal (create an income transaction)
router.post('/income-goals/:id/apply', async (req, res) => {
  try {
    const { id } = req.params;
    const { amount, date } = req.body;
    const userId = req.user.id;
    const householdId = req.user.household_id;

    const { data: goal, error: goalError } = await supabase
      .from('income_goals')
      .select('*')
      .eq('id', id)
      .eq('household_id', householdId)
      .single();

    if (goalError || !goal) {
      return res.status(404).json({ error: 'Goal not found' });
    }

    // Create an income transaction
    const { data: transaction, error: transError } = await supabase
      .from('incomes')
      .insert({
        source: goal.name,
        amount: amount || goal.target_amount,
        transaction_date: date || new Date().toISOString().split('T')[0],
        user_id: userId,
        household_id: householdId,
        category_id: goal.category_id,
        description: `Applied from goal: ${goal.name}`,
        status: 'approved',
        active: true
      })
      .select()
      .single();

    if (transError) throw transError;

    // Update goal's current amount
    const newCurrentAmount = (goal.current_amount || 0) + (amount || goal.target_amount);
    const newProgress = (newCurrentAmount / goal.target_amount) * 100;
    const newStatus = newProgress >= 100 ? 'completed' : goal.status;

    await supabase
      .from('income_goals')
      .update({
        current_amount: newCurrentAmount,
        progress: Math.min(newProgress, 100),
        status: newStatus,
        updated_at: new Date()
      })
      .eq('id', id);

    res.json({ success: true, transaction });
  } catch (error) {
    console.error('Error applying goal:', error);
    res.status(500).json({ error: error.message });
  }
});

// ============ EXPENSE OPTIMIZATION ============

// GET /api/transactions?type=expense - Get expense transactions (already exists)
// This endpoint likely already exists in your expense routes

// PUT /api/transactions/:id - Update a transaction (already exists)

// ============ SAVINGS SCENARIOS ============

// GET /api/savings-scenarios - Get saved scenarios
router.get('/savings-scenarios', async (req, res) => {
  try {
    const userId = req.user.id;
    const householdId = req.user.household_id;

    const { data: scenarios, error } = await supabase
      .from('savings_scenarios')
      .select('*')
      .eq('household_id', householdId)
      .order('created_at', { ascending: false });

    if (error) throw error;

    res.json(scenarios || []);
  } catch (error) {
    console.error('Error fetching savings scenarios:', error);
    res.status(500).json({ error: error.message });
  }
});

// POST /api/savings-scenarios - Save a scenario
router.post('/savings-scenarios', async (req, res) => {
  try {
    const { name, monthly_savings, current_savings, interest_rate, years, projection_data } = req.body;
    const userId = req.user.id;
    const householdId = req.user.household_id;

    const { data: scenario, error } = await supabase
      .from('savings_scenarios')
      .insert({
        name,
        monthly_savings,
        current_savings,
        interest_rate,
        years,
        projection_data,
        user_id: userId,
        household_id: householdId
      })
      .select()
      .single();

    if (error) throw error;

    res.status(201).json(scenario);
  } catch (error) {
    console.error('Error saving scenario:', error);
    res.status(500).json({ error: error.message });
  }
});

// DELETE /api/savings-scenarios/:id - Delete a scenario
router.delete('/savings-scenarios/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const householdId = req.user.household_id;
    const userId = req.user.id;

    const { data: existing, error: checkError } = await supabase
      .from('savings_scenarios')
      .select('user_id')
      .eq('id', id)
      .eq('household_id', householdId)
      .single();

    if (checkError || !existing) {
      return res.status(404).json({ error: 'Scenario not found' });
    }

    if (!req.user.is_admin && existing.user_id !== userId) {
      return res.status(403).json({ error: 'Permission denied' });
    }

    const { error } = await supabase
      .from('savings_scenarios')
      .delete()
      .eq('id', id);

    if (error) throw error;

    res.json({ message: 'Scenario deleted successfully' });
  } catch (error) {
    console.error('Error deleting scenario:', error);
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;