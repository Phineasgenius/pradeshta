import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { getPortalAccess } from '@/lib/auth/portal';

export interface ActorContext {
  userId: string | null;
  role: 'citizen' | 'officer' | 'admin';
  name: string | null;
  departmentId: string | null;
  designation: string | null;
}

/** Who is acting: an approved officer/admin (session or signed portal cookie) or a citizen. */
export async function getActor(): Promise<ActorContext> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const { officerId, isAdmin } = await getPortalAccess();
  const admin = createAdminClient();

  const candidateIds = Array.from(new Set([officerId, user?.id].filter(Boolean) as string[]));
  for (const id of candidateIds) {
    const { data: p } = await admin
      .from('profiles')
      .select('role, name, department_id, designation, approval_status')
      .eq('id', id)
      .maybeSingle();
    if (p && ['officer', 'dept_admin', 'admin'].includes(p.role) && p.approval_status !== 'pending' && p.approval_status !== 'rejected') {
      return {
        userId: id,
        role: p.role === 'admin' ? 'admin' : 'officer',
        name: p.name,
        departmentId: p.department_id,
        designation: p.designation,
      };
    }
  }
  if (isAdmin) return { userId: user?.id ?? null, role: 'admin', name: 'Municipal Administrator', departmentId: null, designation: null };

  let name: string | null = null;
  if (user) {
    const { data: p } = await admin.from('profiles').select('name').eq('id', user.id).maybeSingle();
    name = p?.name ?? null;
  }
  return { userId: user?.id ?? null, role: 'citizen', name, departmentId: null, designation: null };
}
