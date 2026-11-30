import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { refreshIssue } from '@/lib/lazy/sweep';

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

  const { fixed } = await request.json();

  if (typeof fixed !== 'boolean') {
    return NextResponse.json(
      { error: 'fixed must be boolean' },
      { status: 400 }
    );
  }

  const { error } = await supabase.from('confirmations').upsert(
    { issue_id: id, user_id: user.id, fixed },
    { onConflict: 'issue_id,user_id' }
  );

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  // Award points to citizen for participating in community verification
  const { awardPoints } = await import('@/lib/points');
  awardPoints(user.id, 'CONFIRMATION').catch(console.error);

  await refreshIssue(id);
  return NextResponse.json({ success: true });
}
