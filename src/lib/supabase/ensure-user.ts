import type { SupabaseClient, User } from '@supabase/supabase-js';

/**
 * Returns the signed-in user. If nobody is signed in, silently creates a guest
 * (anonymous) session so reporting needs no login step.
 * Returns null if guest sign-in is disabled in Supabase (Auth > Sign In / Providers).
 */
export async function ensureUser(supabase: SupabaseClient): Promise<User | null> {
  const { data } = await supabase.auth.getUser();
  if (data.user) return data.user;

  const { data: anon, error } = await supabase.auth.signInAnonymously();
  if (error) {
    console.error('Guest sign-in failed:', error.message);
    return null;
  }
  return anon.user;
}
