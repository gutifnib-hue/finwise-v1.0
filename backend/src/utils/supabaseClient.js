const { createClient } = require('@supabase/supabase-js');

// Log for debugging
console.log('Loading Supabase configuration...');
console.log('SUPABASE_URL exists:', !!process.env.SUPABASE_URL);
console.log('SUPABASE_ANON_KEY exists:', !!process.env.SUPABASE_ANON_KEY);

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseKey) {
  console.error('ERROR: Missing Supabase credentials in .env file');
  console.error('Please make sure .env file exists with SUPABASE_URL and SUPABASE_ANON_KEY');
  // Don't throw error during development, just log and continue with empty client
  console.warn('Continuing with empty Supabase client - some features may not work');
}

const supabase = createClient(supabaseUrl || '', supabaseKey || '');

module.exports = supabase;