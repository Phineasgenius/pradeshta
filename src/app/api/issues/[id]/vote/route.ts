import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { triggerSweep } from '@/lib/lazy/sweep';

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { value } = await request.json();

  if (value !== 1 && value !== -1) {
    return NextResponse.json({ error: 'Invalid vote value' }, { status: 400 });
  }

  const { error } = await supabase.from('votes').upsert(
    { issue_id: id, user_id: user.id, value },
    { onConflict: 'issue_id,user_id' }
  );

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  triggerSweep().catch(console.error);
  return NextResponse.json({ success: true });
}
