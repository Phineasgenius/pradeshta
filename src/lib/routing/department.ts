import { createAdminClient } from '@/lib/supabase/admin';

/**
 * Route an issue to the correct department based on category and location.
 * Uses the route_to_department SQL function (ST_DWithin + nearest center).
 */
export async function routeToDepartment(
  category: string,
  lat: number,
  lng: number
): Promise<string | null> {
  const supabase = createAdminClient();

  const { data, error } = await supabase.rpc('route_to_department', {
    p_category: category,
    p_location: `SRID=4326;POINT(${lng} ${lat})`,
  });

  if (error) {
    console.error('Department routing error:', error);
    return null;
  }

  return data as string | null;
}
