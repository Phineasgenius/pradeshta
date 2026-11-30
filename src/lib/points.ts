import { createAdminClient } from '@/lib/supabase/admin';

/** Points awarded for various actions. */
export const POINTS = {
  REPORT_ISSUE: 10,
  UPVOTE_RECEIVED: 2,
  CONFIRMATION: 5,
  ISSUE_RESOLVED: 20,
  BADGE_EARNED: 50,
} as const;

/**
 * Award points to a user and automatically unlock eligible badges.
 */
export async function awardPoints(
  userId: string,
  action: keyof typeof POINTS
): Promise<void> {
  if (!userId) return;

  try {
    const supabase = createAdminClient();
    const pointsToAdd = POINTS[action] || 0;

    const { data: profile, error } = await supabase
      .from('profiles')
      .select('points')
      .eq('id', userId)
      .single();

    if (error || !profile) {
      console.warn('Could not fetch user profile to award points:', error);
      return;
    }

    const newPoints = (profile.points || 0) + pointsToAdd;

    await supabase
      .from('profiles')
      .update({ points: newPoints, updated_at: new Date().toISOString() })
      .eq('id', userId);

    // Query badges that require points <= newPoints
    const { data: eligibleBadges } = await supabase
      .from('badges')
      .select('id, points_required')
      .lte('points_required', newPoints);

    if (eligibleBadges && eligibleBadges.length > 0) {
      for (const badge of eligibleBadges) {
        await supabase
          .from('user_badges')
          .upsert(
            { user_id: userId, badge_id: badge.id },
            { onConflict: 'user_id,badge_id' }
          );
      }
    }
  } catch (err) {
    console.error('Error awarding points:', err);
  }
}
