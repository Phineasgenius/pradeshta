import { createClient } from '@/lib/supabase/server';
import { ProfileView } from '@/components/profile/profile-view';
import type { Badge as BadgeType, Profile, UserBadge } from '@/types';

export default async function ProfilePage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  let profile: Profile | null = null;
  let allBadges: BadgeType[] = [];
  let earnedBadgeIds: string[] = [];

  if (user) {
    const { data: profileData } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', user.id)
      .single();
    profile = profileData as Profile;

    const { data: allBadgesData } = await supabase
      .from('badges')
      .select('*')
      .order('points_required', { ascending: true });
    allBadges = (allBadgesData || []) as BadgeType[];

    const { data: userBadgesData } = await supabase
      .from('user_badges')
      .select('*')
      .eq('user_id', user.id);

    earnedBadgeIds = (userBadgesData || []).map((ub: UserBadge) => ub.badge_id);
  }

  return (
    <ProfileView
      user={user}
      profile={profile}
      allBadges={allBadges}
      earnedBadgeIds={earnedBadgeIds}
    />
  );
}
