const supabase = require('../utils/supabaseClient');

// Get user notifications
const getNotifications = async (req, res) => {
  try {
    const userId = req.user.id;
    
    const { data: notifications, error } = await supabase
      .from('notifications')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });
    
    if (error) throw error;
    
    res.json({ success: true, notifications });
  } catch (error) {
    console.error('Get notifications error:', error);
    res.status(500).json({ error: error.message });
  }
};

// Mark notification as read
const markAsRead = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;
    
    const { error } = await supabase
      .from('notifications')
      .update({ is_read: true })
      .eq('id', id)
      .eq('user_id', userId);
    
    if (error) throw error;
    
    res.json({ success: true, message: 'Notification marked as read' });
  } catch (error) {
    console.error('Mark as read error:', error);
    res.status(500).json({ error: error.message });
  }
};

// Mark all notifications as read
const markAllAsRead = async (req, res) => {
  try {
    const userId = req.user.id;
    
    const { error } = await supabase
      .from('notifications')
      .update({ is_read: true })
      .eq('user_id', userId)
      .eq('is_read', false);
    
    if (error) throw error;
    
    res.json({ success: true, message: 'All notifications marked as read' });
  } catch (error) {
    console.error('Mark all as read error:', error);
    res.status(500).json({ error: error.message });
  }
};

// Delete notification
const deleteNotification = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;
    
    const { error } = await supabase
      .from('notifications')
      .delete()
      .eq('id', id)
      .eq('user_id', userId);
    
    if (error) throw error;
    
    res.json({ success: true, message: 'Notification deleted' });
  } catch (error) {
    console.error('Delete notification error:', error);
    res.status(500).json({ error: error.message });
  }
};

// Get unread count
const getUnreadCount = async (req, res) => {
  try {
    const userId = req.user.id;
    
    const { count, error } = await supabase
      .from('notifications')
      .select('*', { count: 'exact', head: true })
      .eq('user_id', userId)
      .eq('is_read', false);
    
    if (error) throw error;
    
    res.json({ success: true, count });
  } catch (error) {
    console.error('Get unread count error:', error);
    res.status(500).json({ error: error.message });
  }
};
// Get notification preferences
const getNotificationPreferences = async (req, res) => {
  try {
    const userId = req.user.id;
    
    // Check if user has preferences
    let { data: prefs, error } = await supabase
      .from('notification_preferences')
      .select('*')
      .eq('user_id', userId)
      .single();
    
    if (error && error.code === 'PGRST116') {
      // Create default preferences
      const defaultPrefs = {
        user_id: userId,
        email_notifications: true,
        push_notifications: true,
        transaction_alerts: true,
        approval_alerts: true,
        reminder_alerts: true,
        marketing_emails: false
      };
      
      const { data: newPrefs, error: insertError } = await supabase
        .from('notification_preferences')
        .insert(defaultPrefs)
        .select()
        .single();
      
      if (insertError) throw insertError;
      return res.json({ success: true, preferences: newPrefs });
    }
    
    if (error) throw error;
    
    res.json({ success: true, preferences: prefs });
  } catch (error) {
    console.error('Get notification preferences error:', error);
    res.status(500).json({ error: error.message });
  }
};

// Update notification preferences
const updateNotificationPreferences = async (req, res) => {
  try {
    const userId = req.user.id;
    const { preferences } = req.body;
    
    const { data, error } = await supabase
      .from('notification_preferences')
      .update({
        ...preferences,
        updated_at: new Date()
      })
      .eq('user_id', userId)
      .select()
      .single();
    
    if (error) throw error;
    
    res.json({ success: true, message: 'Preferences updated', preferences: data });
  } catch (error) {
    console.error('Update notification preferences error:', error);
    res.status(500).json({ error: error.message });
  }
};
module.exports = {
  getNotifications,
  markAsRead,
  markAllAsRead,
  deleteNotification,
  getUnreadCount,
  getNotificationPreferences,
  updateNotificationPreferences
};