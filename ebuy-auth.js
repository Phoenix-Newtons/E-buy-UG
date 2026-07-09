const EBUY_AUTH_SUPABASE_URL = 'https://nzsbvtepxuqheebdwtei.supabase.co';
const EBUY_AUTH_SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im56c2J2dGVweHVxaGVlYmR3dGVpIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODExMjc2NzgsImV4cCI6MjA5NjcwMzY3OH0.WZ5_6yX_pmHpO4DU4rtQpKgFXCSZrhVSi6CzaEYTWus';

function getEBuySupabase() {
  if (window.mySupabase) return window.mySupabase;
  if (!window.supabase) return null;
  window.mySupabase = window.supabase.createClient(EBUY_AUTH_SUPABASE_URL, EBUY_AUTH_SUPABASE_ANON_KEY);
  return window.mySupabase;
}

async function logout() {
  if (!confirm('Logout from E-Buy Uganda?')) return;

  const client = getEBuySupabase();
  if (client) {
    await client.auth.signOut();
  }

  window.location.href = 'login.html';
}

window.EBuyAuth = {
  getClient: getEBuySupabase,
  logout
};
