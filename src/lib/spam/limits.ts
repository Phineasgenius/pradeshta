import { createAdminClient } from '@/lib/supabase/admin';

/**
 * Check if a user has exceeded spam limits.
 * Uses the check_spam SQL function (ST_DWithin based).
 */
export async function isSpam(
  userId: string,
  lat: number,
  lng: number
): Promise<boolean> {
  const supabase = createAdminClient();

  const { data: config } = await supabase
    .from('app_config')
    .select('key, value')
    .in('key', ['spam_max', 'spam_radius_m', 'spam_window_hours']);

  const configMap = Object.fromEntries(
    (config || []).map((c) => [c.key, parseInt(c.value)])
  );

  const { data, error } = await supabase.rpc('check_spam', {
    p_user_id: userId,
    p_location: `SRID=4326;POINT(${lng} ${lat})`,
    p_radius_m: configMap.spam_radius_m || 50,
    p_window_hours: configMap.spam_window_hours || 24,
    p_max: configMap.spam_max || 3,
  });

  if (error) {
    console.error('Spam check error:', error);
    return false; // fail open
  }

  return data as boolean;
}
