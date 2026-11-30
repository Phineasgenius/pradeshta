/** Points awarded for various actions. TODO: Move to app_config. */
export const POINTS = {
  REPORT_ISSUE: 10,
  UPVOTE_RECEIVED: 2,
  CONFIRMATION: 5,
  ISSUE_RESOLVED: 20,
  BADGE_EARNED: 50,
} as const;

/**
 * Award points to a user.
 * TODO: Implement with Supabase RPC to atomically update points and check badges.
 */
export async function awardPoints(
  _userId: string,
  _action: keyof typeof POINTS
): Promise<void> {
  // TODO: 1. Update profiles.points += POINTS[action]
  // TODO: 2. Check if any new badge threshold is met
  // TODO: 3. Insert into user_badges if earned
  console.log('TODO: Award points');
}
